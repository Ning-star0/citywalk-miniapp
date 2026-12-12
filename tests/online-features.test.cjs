const {test,beforeEach,afterEach}=require('node:test');
const assert=require('node:assert/strict');
const repo=require('../miniprogram/services/catalog'),fixture=require('./fixtures/catalog.json');
const update=require('../miniprogram/features/update'),checkins=require('../miniprogram/features/checkins');
const photos=require('../miniprogram/features/photos'),cards=require('../miniprogram/features/share-card');
const KEY=require('../miniprogram/contracts/constants').STORAGE;
const copy=x=>JSON.parse(JSON.stringify(x)),initial=repo.snapshot();
const pid='photo_'+'1'.repeat(32),pid2='photo_'+'2'.repeat(32),credential='a'.repeat(43);
let values,calls;
beforeEach(()=>{
 repo.replace(fixture);values=new Map();calls=[];
 global.wx={getStorageSync:k=>values.has(k)?copy(values.get(k)):'',setStorageSync:(k,v)=>values.set(k,copy(v)),
  chooseMedia:o=>o.success({tempFiles:[{tempFilePath:'/tmp/selected.jpg',size:1234}]}),
  request:o=>{calls.push(o);o.success({statusCode:201,data:{ok:true,code:'OK',data:{token:credential}}});},
  uploadFile:o=>{calls.push(o);o.success({statusCode:201,data:JSON.stringify({ok:true,code:'OK',data:{photoId:pid}})});},
  downloadFile:o=>{calls.push(o);o.success({statusCode:200,tempFilePath:'/tmp/private.jpg'});}};
});
afterEach(()=>{repo.replace(initial);delete global.wx;});
const target={routeId:'gyr_001',pointId:'gyp_001'};

test('在线更新先校验并持久化，再替换索引；重启离线恢复、ETag复用',async()=>{
 const next=copy(fixture);next.datasetVersion='release-alpha';next.routes[0].name='线上更新路线';
 wx.request=o=>{calls.push(o);o.success({statusCode:200,data:JSON.stringify(next),header:{ETag:'"catalog-a"'}});};
 assert.equal((await update.refresh()).ok,true);
 assert.equal(repo.detail('gyr_001').name,'线上更新路线');
 assert.deepEqual(values.get(KEY.catalog).catalog,next);
 repo.replace(fixture);assert.equal(update.restore().ok,true);
 assert.equal(repo.metadata().datasetVersion,'release-alpha');
 wx.request=o=>{calls.push(o);o.success({statusCode:304});};
 assert.equal((await update.refresh()).code,'NOT_MODIFIED');
 assert.equal(calls.at(-1).header['If-None-Match'],'"catalog-a"');
});
test('坏响应、旧日期、断网、缓存写入失败均保留数据和旧缓存',async()=>{
 const old={catalog:copy(fixture),etag:'old'};values.set(KEY.catalog,old);
 const cases=[{statusCode:500},{statusCode:200,data:'bad JSON'},
  {statusCode:200,data:{...fixture,schemaVersion:99}},
  {statusCode:200,data:{...fixture,updatedAt:'2000-01-01'}}];
 for(const response of cases){wx.request=o=>o.success(response);assert.equal((await update.refresh()).ok,false);assert.deepEqual(repo.snapshot(),fixture);assert.deepEqual(values.get(KEY.catalog),old);}
 wx.request=o=>o.fail({});assert.equal((await update.refresh()).code,'NETWORK_ERROR');
 wx.request=o=>o.success({statusCode:200,data:fixture});wx.setStorageSync=()=>{throw Error('quota');};
 assert.equal((await update.refresh()).code,'STORAGE_ERROR');assert.deepEqual(repo.snapshot(),fixture);assert.deepEqual(values.get(KEY.catalog),old);
 values.set(KEY.catalog,{catalog:'corrupt'});assert.equal(update.restore().ok,false);assert.deepEqual(repo.snapshot(),fixture);
});
test('并发更新不会让较晚的旧响应覆盖数据',async()=>{
 let complete;wx.request=o=>{complete=o.success;};
 const first=update.refresh();assert.equal((await update.refresh()).code,'BUSY');
 complete({statusCode:200,data:fixture});assert.equal((await first).ok,true);
});
test('上传回包后再记录照片；凭证只放授权头，预览下载沿用同一凭证',async()=>{
 const result=await photos.upload(target);assert.equal(result.ok,true);
 assert.deepEqual(checkins.list()[0].photoIds,[pid]);assert.equal(checkins.progress('gyr_001').data.completed,1);
 const upload=calls.find(c=>c.name==='file');assert.equal(upload.formData.pointId,target.pointId);
 assert.equal(upload.header.Authorization,'Bearer '+credential);assert.ok(!upload.url.includes(credential));
 assert.equal(values.get(KEY.photoToken),credential);
 assert.equal((await photos.download(pid)).ok,true);
 assert.equal(calls.at(-1).header.Authorization,'Bearer '+credential);
});
test('选择取消、超大文件、上传失败、非201响应不产生打卡',async()=>{
 wx.chooseMedia=o=>o.fail({errMsg:'chooseMedia:fail cancel'});
 assert.equal((await photos.upload(target)).code,'CANCELLED');assert.equal(calls.length,0);
 wx.chooseMedia=o=>o.success({tempFiles:[{tempFilePath:'/tmp/large',size:6*1024*1024}]});
 assert.equal((await photos.upload(target)).code,'FILE_TOO_LARGE');assert.equal(calls.length,0);
 wx.chooseMedia=o=>o.success({tempFiles:[{tempFilePath:'/tmp/ok',size:1}]});
 wx.uploadFile=o=>o.fail({});assert.equal((await photos.upload(target)).ok,false);
 wx.uploadFile=o=>o.success({statusCode:500,data:JSON.stringify({ok:true,code:'OK',data:{photoId:pid}})});
 assert.equal((await photos.upload(target)).ok,false);assert.deepEqual(checkins.list(),[]);
});
test('本机记录保存失败会删除刚上传的照片，旧时间和记录保持不变',async()=>{
 values.set(KEY.photoToken,credential);checkins.toggle(target);
 const before=copy(checkins.list());
 const write=wx.setStorageSync;wx.setStorageSync=(k,v)=>{if(k===KEY.checkins)throw Error('quota');write(k,v);};
 wx.request=o=>{calls.push(o);o.success({statusCode:200,data:{ok:true,code:'OK'}});};
 const result=await photos.upload(target);assert.equal(result.code,'STORAGE_ERROR');
 assert.deepEqual(checkins.list(),before);assert.ok(calls.some(c=>c.method==='DELETE'&&c.url.endsWith(pid)));
});
test('删除/取消打卡排队清理；断网保留任务；缓存写入失败时不误删仍在用的照片',async()=>{
 values.set(KEY.photoToken,credential);checkins.attachPhoto({...target,photoId:pid});
 const stamp=checkins.list()[0].createdAt;
 checkins.attachPhoto({...target,photoId:pid2});assert.equal(checkins.list()[0].createdAt,stamp);
 const write=wx.setStorageSync;wx.setStorageSync=(k,v)=>{if(k===KEY.checkins)throw Error('quota');write(k,v);};
 assert.equal(checkins.toggle(target).ok,false);
 wx.request=o=>{calls.push(o);o.fail({});};
 await photos.drainGarbage();assert.equal(calls.length,0);assert.equal(checkins.list()[0].photoIds.length,2);
 wx.setStorageSync=write;assert.equal(checkins.toggle(target).ok,true);
 assert.equal((await photos.drainGarbage()).code,'CLEANUP_PENDING');assert.equal(values.get(KEY.photoGarbage).length,2);
 wx.request=o=>{calls.push(o);o.success({statusCode:200,data:{ok:true,code:'OK'}});};
 assert.equal((await photos.drainGarbage()).ok,true);assert.deepEqual(values.get(KEY.photoGarbage),[]);
 assert.equal(checkins.list().length,0);
});
test('照片上限与照片删除保留打卡，兼容没有photoIds的旧记录',()=>{
 checkins.toggle(target);assert.equal(checkins.list()[0].photoIds,undefined);
 for(const digit of ['1','2','3'])assert.equal(checkins.attachPhoto({...target,photoId:'photo_'+digit.repeat(32)}).ok,true);
 assert.equal(checkins.attachPhoto({...target,photoId:'photo_'+'4'.repeat(32)}).code,'PHOTO_LIMIT');
 assert.equal(checkins.removePhoto({...target,photoId:pid}).ok,true);
 assert.equal(checkins.progress('gyr_001').data.completed,1);assert.equal(checkins.list()[0].photoIds.length,2);
});
test('卡片仅使用实际打卡和真实进度，PNG回包后才成功，保存取消不假报成功',async()=>{
 assert.equal(cards.model('gyr_001').code,'NO_CHECKINS');checkins.toggle(target);
 const texts=[];let exportOptions;
 wx.createCanvasContext=()=>({setFillStyle(){},fillRect(){},setFontSize(){},fillText:t=>texts.push(t),measureText:t=>({width:t.length*12}),draw:(reserve,done)=>done()});
 wx.canvasToTempFilePath=o=>{exportOptions=o;o.success({tempFilePath:'/tmp/poster.png'});};
 const generated=await cards.generate('gyr_001',{});assert.equal(generated.ok,true);assert.equal(exportOptions.fileType,'png');
 assert.ok(texts.some(t=>t.includes('1 / 2')));assert.ok(texts.some(t=>t.includes('草案')));
 wx.saveImageToPhotosAlbum=o=>o.fail({errMsg:'saveImageToPhotosAlbum:fail cancel'});
 assert.equal((await cards.save(generated.data.filePath)).code,'CANCELLED');
 wx.canvasToTempFilePath=o=>o.fail({});assert.equal((await cards.generate('gyr_001',{})).ok,false);
});
test('带照片的卡片经授权下载后按实际尺寸裁切，照片读取失败仍能生成文字卡',async()=>{
 values.set(KEY.photoToken,credential);checkins.attachPhoto({...target,photoId:pid});
 const drawn=[];
 wx.getImageInfo=o=>o.success({width:1600,height:900});
 wx.createCanvasContext=()=>({setFillStyle(){},fillRect(){},setFontSize(){},fillText(){},measureText:t=>({width:t.length*12}),drawImage:(...args)=>drawn.push(args),draw:(_,done)=>done()});
 wx.canvasToTempFilePath=o=>o.success({tempFilePath:'/tmp/poster-with-photo.png'});
 assert.equal((await cards.generate('gyr_001',{})).ok,true);
 assert.equal(drawn.length,1);assert.equal(drawn[0][0],'/tmp/private.jpg');
 assert.ok(drawn[0].slice(1).every(Number.isFinite));
 wx.downloadFile=o=>o.fail({});
 const fallback=await cards.generate('gyr_001',{});assert.equal(fallback.ok,true);assert.match(fallback.message,/照片暂不可读取/);
});


test('新版随包日期较新时，旧目录缓存不覆盖新路线也不清理设备照片凭证',()=>{
 const seed=copy(fixture);seed.datasetVersion='integration-seed';seed.updatedAt='2026-12-07';assert.equal(repo.replace(seed).ok,true);
 const old=copy(fixture);old.updatedAt='2026-12-06';values.set(KEY.catalog,{catalog:old,etag:'old-etag'});values.set(KEY.photoToken,credential);
 assert.equal(update.restore().code,'SEED');assert.equal(repo.metadata().datasetVersion,'integration-seed');
 assert.equal(values.get(KEY.photoToken),credential);assert.deepEqual(values.get(KEY.catalog).catalog,old);
});
