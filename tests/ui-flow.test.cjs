const {test,beforeEach,afterEach}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');
const repo=require('../miniprogram/services/catalog'),fixture=require('./fixtures/catalog.json');
const favorites=require('../miniprogram/services/favorites'),http=require('../miniprogram/services/http');
const photos=require('../miniprogram/features/photos'),checkins=require('../miniprogram/features/checkins');
const KEY=require('../miniprogram/contracts/constants').STORAGE,{AREA_ORDER}=require('../miniprogram/contracts/areas');
const copy=v=>JSON.parse(JSON.stringify(v)),initial=repo.snapshot();
let values,app,links,writes;
beforeEach(()=>{
 repo.replace(fixture);values=new Map();app={globalData:{}};links=[];writes=0;
 global.wx={getStorageSync:k=>values.has(k)?copy(values.get(k)):'',setStorageSync:(k,v)=>{writes++;values.set(k,copy(v));},switchTab:o=>links.push(o.url),navigateTo:o=>links.push(o.url),showToast(){}};
});
afterEach(()=>{repo.replace(initial);delete global.wx;});
function page(name){
 const file=path.join(__dirname,'../miniprogram/pages',name,name+'.js');let def;
 if (['home','routes','mine'].includes(name)) {
  def = require('../miniprogram/components/main-' + name + '/controller')(wx, () => app);
 } else {
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Page:d=>{def=d;},wx,getApp:()=>app},{filename:file});
 }
 const instance={data:copy(def.data),triggerEvent(name,{id}){if(name==='tabselect') links.push('/pages/'+id+'/'+id);},setData(p,done){require('./view-patch.cjs')(this.data,p);if(done)done();}};
 for(const[k,v]of Object.entries(def))if(typeof v==='function')instance[k]=v.bind(instance);
 return instance;
}
const selected=value=>({currentTarget:{dataset:{value}}});
const favorite=id=>({detail:{id}});
const inArea=home=>home.data.areaCards.filter(row=>row.within[home.data.activeTabId]);
test('首页固定六片区含空入口，未登记片区仍有Tab，精选不混入草案',()=>{
 const next=copy(fixture);next.routes[0].profile={area:'测试新片区',themes:['夜景'],audiences:[]};assert.equal(repo.replace(next).ok,true);
 const home=page('home');home.onShow();
 assert.deepEqual(copy(home.data.areaEntries.map(x=>x.key)),AREA_ORDER);
 assert.ok(home.data.areaEntries.some(x=>x.count===0));assert.ok(home.data.areas.some(x=>x.key==='测试新片区'));
 assert.equal(home.data.weekend.length,0);
 home.areaSelect(selected('测试新片区'));assert.equal(home.data.area,'测试新片区');assert.equal(inArea(home).length,1);
});
test('点击探索片区清除旧关键词，渲染片区路线后滚到路线灵感',()=>{
 assert.equal(repo.replace(initial).ok,true);
 const home=page('home');home.onShow();home.setData({keyword:'旧搜索'});
 const area=home.data.areaEntries.find(entry=>entry.count>0);
 let calls=0;const setData=home.setData;
 home.setData=(patch,done)=>{
  setData.call(home,patch,done);
  if(patch.jumpTarget==='route-inspiration'){
   calls++;assert.equal(home.data.area,area.key);assert.equal(home.data.keyword,'');assert.ok(inArea(home).length>0);
  }
 };
 home.exploreArea(selected(area.key));home.exploreArea(selected(area.key));assert.equal(calls,2);
 home.exploreArea(selected('未知片区'));assert.equal(calls,2);
});
test('精选只取已核验路线并按总耗时排序，不足两条不凑数',()=>{
 const next=copy(fixture),source={title:'虚构测试来源，非真实核验',url:'https://example.com/test',checkedAt:'2026-12-02'};
 next.points.forEach(p=>{p.status='verified';p.coordinates={system:'gcj02',latitude:26.5,longitude:106.7};p.sources=[source];});
 next.routes.forEach(r=>{r.status='verified';r.sources=[source];});assert.equal(repo.replace(next).ok,true);
 const home=page('home');home.onShow();assert.deepEqual(copy(home.data.weekend.map(r=>r.totalMinutes)),[70,85]);
 next.routes[1].status='draft';repo.replace(next);home.onShow();assert.equal(home.data.weekend.length,1);assert.equal(home.data.weekend[0].id,'gyr_001');
});
test('主题入口清除旧筛选，路线库保留主题/商圈/地铁/关键词的交集与重置',()=>{
 const home=page('home'),routes=page('routes');routes.setData({keyword:'旧词',area:'黔灵山',district:'旧分组',businessDistrict:'旧商圈',metroStation:'旧站',maxMinutes:1});
 home.themeSelect(selected('夜景'));assert.equal(links.pop(),'/pages/routes/routes');routes.onShow();
 assert.equal(routes.data.theme,'夜景');assert.equal(routes.data.keyword,'');assert.equal(routes.data.area,'全部');assert.equal(routes.data.businessDistrict,'全部');assert.equal(routes.data.maxMinutes,0);
 app.globalData.pendingFilter={reset:true,theme:'全部',businessDistrict:fixture.routes[0].district,metroStation:fixture.routes[0].metroStation,keyword:fixture.routes[0].name,maxMinutes:120};routes.onShow();
 assert.equal(routes.data.results.length,1);assert.equal(routes.data.results[0].id,fixture.routes[0].id);assert.equal(app.globalData.pendingFilter,undefined);
 routes.reset();assert.equal(routes.data.businessDistrict,'全部');assert.equal(routes.data.results.length,fixture.routes.length);
 assert.deepEqual(copy(routes.data.durations.map(x=>x.value)),[0,120,240,480]);
});
test('首页进路线库传当前片区和关键词，清除原有隐藏条件',()=>{
 const home=page('home'),routes=page('routes');home.onShow();home.setData({area:'花果园',keyword:'公园'});home.routes();
 routes.setData({theme:'夜景',businessDistrict:'旧商圈'});routes.onShow();
 assert.equal(routes.data.area,'花果园');assert.equal(routes.data.keyword,'公园');assert.equal(routes.data.theme,'全部');assert.equal(routes.data.businessDistrict,'全部');
});
test('列表星标持久化后跨页刷新，下架收藏可见且只在主动移除后删除',()=>{
 const routes=page('routes');routes.onShow();routes.favorite(favorite('gyr_001'));assert.equal(routes.data.results.find(r=>r.id==='gyr_001').saved,true);
 const home=page('home');home.onShow();home.search({detail:{value:fixture.routes[0].name}});home.onUnload();home.refresh();assert.equal(home.data.results.find(r=>r.id==='gyr_001').saved,true);
 const next=copy(fixture);next.routes=next.routes.filter(r=>r.id!=='gyr_001');repo.replace(next);
 const mine=page('mine');mine.onShow();assert.equal(mine.data.routes[0].unavailable,true);assert.deepEqual(favorites.list(),['gyr_001']);
 mine.favorite(favorite('gyr_001'));assert.equal(mine.data.routes.length,0);assert.deepEqual(favorites.list(),[]);
});
test('收藏读异常和坏缓存阻止覆盖；写失败时页面星标和旧记录不变',()=>{
 const routes=page('routes');routes.onShow();values.set(KEY.favorites,['gyr_002']);routes.refresh();
 const write=wx.setStorageSync;wx.setStorageSync=()=>{throw Error('quota');};routes.favorite(favorite('gyr_001'));
 assert.equal(routes.data.results.find(r=>r.id==='gyr_001').saved,false);assert.deepEqual(values.get(KEY.favorites),['gyr_002']);assert.match(routes.data.favoriteMessage,/保存失败/);
 wx.setStorageSync=write;values.set(KEY.favorites,['gyr_002','bad']);const before=writes;
 assert.throws(()=>favorites.toggle('gyr_001'),/异常/);assert.equal(writes,before);assert.deepEqual(values.get(KEY.favorites),['gyr_002','bad']);
 wx.getStorageSync=()=>{throw Error('denied');};assert.throws(()=>favorites.toggle('gyr_001'),/读取失败/);assert.equal(writes,before);
});
test('已知路线使用授权实景封面，加载失败隐藏图片且收藏不触发打开',()=>{
 const file=path.join(__dirname,'../miniprogram/components/route-card/route-card.js');let def;
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Component:d=>{def=d;}});
 const events=[],instance={data:{route:fixture.routes[0]},setData(p){require('./view-patch.cjs')(this.data,p);},triggerEvent:(name,data)=>events.push({name,data})};
 def.observers.route.call(instance,fixture.routes[0]);assert.equal(instance.data.cover,'/assets/photos/taiping.jpg');
 def.observers.route.call(instance,{...fixture.routes[0],profile:{cover:'https://example.com/cover.jpg',difficulty:'easy'}});assert.equal(instance.data.cover,'https://example.com/cover.jpg');assert.equal(instance.data.difficulty,'轻松');
 def.methods.coverError.call(instance);assert.equal(instance.data.coverFailed,true);def.methods.favorite.call(instance);assert.equal(events.length,1);assert.equal(events[0].name,'favorite');assert.equal(events[0].data.id,'gyr_001');
 const {coverOf}=require('../miniprogram/services/route-presentation');assert.equal(coverOf({profile:{cover:'http://example.com/a.png'}}),'');assert.equal(coverOf({profile:{cover:'/assets/../a.png'}}),'');
});
test('域名拦截区别于超时和普通断网，不返回底层凭证',async()=>{
 for(const [errMsg,code]of [['request:fail url not in domain list','DOMAIN_NOT_ALLOWED'],['request:fail timeout','TIMEOUT'],['request:fail offline','NETWORK_ERROR']]){
  wx.request=o=>o.fail({errMsg});assert.equal((await http.request({url:'https://example.com/test'})).code,code);
 }
 values.set(KEY.photoToken,'a'.repeat(43));wx.chooseMedia=o=>o.success({tempFiles:[{tempFilePath:'/tmp/test.jpg',size:1}]});
 wx.uploadFile=o=>o.fail({errMsg:'uploadFile:fail url not in domain list'});const upload=await photos.upload({routeId:'gyr_001',pointId:'gyp_001'});assert.equal(upload.code,'DOMAIN_NOT_ALLOWED');assert.equal(checkins.list().length,0);
 wx.downloadFile=o=>o.fail({errMsg:'downloadFile:fail url not in domain list'});const download=await photos.download('photo_'+'1'.repeat(32));assert.equal(download.code,'DOMAIN_NOT_ALLOWED');assert.ok(!JSON.stringify(download).includes('a'.repeat(43)));
});

test('输入首个关键词、清空和选择片区各只提交一帧，保留最新输入',()=>{
 const h=page('home');h.onLoad();h.onShow();
 const apply=h.setData,states=[];
 h.setData=(patch,done)=>{apply.call(h,patch,done);states.push(h.data.mode);};
 h.search({detail:{value:fixture.routes[0].name}});
 assert.equal(h.data.results[0].id,fixture.routes[0].id);
 h.search({detail:{value:'尚未执行的检索'}});
 h.clearKeyword();
 h.areaSelect(selected(AREA_ORDER[0]));
 assert.deepEqual(states,['search','search','browse','browse']);
 assert.equal(h.data.keyword,'');
 assert.equal(h.data.area,AREA_ORDER[0]);
 h.onUnload();
});

test('从主题入口进入时一次提交筛选和结果，清空筛选后隐藏的标签不参与查询',()=>{
 const routes=page('routes');routes.onShow();
 routes.setData({filtersOpen:true});
 const patches=[],apply=routes.setData;
 routes.setData=patch=>{patches.push(patch);apply.call(routes,patch);};
 app.globalData.pendingFilter={reset:true,keyword:fixture.routes[0].name,theme:'夜景'};
 routes.onShow();
 assert.equal(patches.length,1);
 assert.ok(Array.isArray(patches[0].results));
 assert.equal(patches[0].theme,'夜景');
 assert.equal(routes.data.filtersOpen,false);
 routes.reset();
 assert.equal(routes.data.activeFilters.length,0);
 assert.equal(routes.data.results.length,fixture.routes.length);
});

test('打卡页首次渲染直接展开指定站点，未命中路由才展示空状态',()=>{
 const p=page('checkins'),frames=[],apply=p.setData;
 p.setData=patch=>{apply.call(p,patch);frames.push(p.data.expandedId);};
 assert.equal(p.data.ready,false);
 const point=fixture.routes[0].stops[1].pointId;
 p.onLoad({id:fixture.routes[0].id,point});
 assert.deepEqual(frames,[point]);
 assert.equal(p.data.ready,true);
 p.expand({currentTarget:{dataset:{id:point}}});
 assert.equal(p.data.expandedId,'');
});

test('探索片区保留卡片，选区不读缓存，收藏同步到隐藏分区',()=>{
 repo.replace(initial);
 const home=page('home');home.onLoad();home.onShow();
 const {areaCards,sections}=home.data;
 const read=wx.getStorageSync;
 let reads=0;
 wx.getStorageSync=k=>{reads++;return read(k);};
 for(const area of home.data.areaEntries){
  home.exploreArea(selected(area.key));
  assert.equal(inArea(home).length,area.count);
  assert.equal(home.data.areaCards,areaCards);
  assert.equal(home.data.sections,sections);
 }
 assert.equal(reads,0);
 const id=inArea(home)[0].id;
 home.areaSelect(selected('全部'));
 home.favorite(favorite(id));
 assert.equal(home.data.areaCards.find(row=>row.id===id).saved,true);
 home.exploreArea(selected(home.data.areaEntries.at(-1).key));
 assert.equal(inArea(home).find(row=>row.id===id).saved,true);
 home.favorite(favorite(id));
 assert.equal(home.data.areaCards.find(row=>row.id===id).saved,false);
});

test('片区锚点相对容器计算，距离决定时长，滚动受内容边界限制',()=>{
 const {verticalTarget}=require('../miniprogram/services/scroll-anchor');
 const viewport={top:44,height:600};
 const near=verticalTarget({scrollTop:500},viewport,{top:76});
 assert.equal(near.top,520);
 const far=verticalTarget({scrollTop:40,scrollHeight:1650},viewport,{top:1456});
 assert.equal(far.top,1050);
 assert.equal(far.animated,true);
 assert.ok(far.duration>near.duration && far.duration<=540);
 assert.equal(verticalTarget({scrollTop:10},viewport,{top:21}).top,0);
});

test('只执行最后一次探索，触摸、切页、搜索、卸载均能取消待执行定位',()=>{
 repo.replace(initial);
 const home=page('home');home.onLoad();home.onShow();
 const pending=[],vertical=[],horizontal=[];
 const q={in(panel){assert.equal(panel,home);return q;},select(){return q;},node(){},scrollOffset(){},boundingClientRect(){},exec(cb){pending.push(cb);}};
 wx.createSelectorQuery=()=>q;
 const measure=()=>pending.shift()([
  {node:{scrollTo:t=>vertical.push(t)}},{scrollTop:60},{top:40,height:570},{top:450},
  {node:{scrollTo:t=>horizontal.push(t)}},{scrollLeft:10},{left:20,right:340},{left:310,right:390}
 ]);
 const explore=i=>home.exploreArea(selected(home.data.areaEntries[i].key));
 explore(0);explore(5);measure();assert.equal(vertical.length,0);
 measure();assert.equal(vertical[0].top,458);assert.equal(horizontal[0].left,76);
 explore(5);measure();assert.equal(vertical.length,2);
 explore(0);home.interruptJump();measure();
 explore(0);home.onDeactivate();measure();
 explore(0);home.search({detail:{value:'甲秀楼'}});measure();
 home.clearKeyword();home.directoryReadyAt=0;
 explore(0);home.onUnload();measure();
 assert.equal(vertical.length,2);assert.equal(horizontal.length,2);
});

test('花溪切回老城时，标签栏在前一次动画尚未结束时就改向，已完整可见则保持静止',()=>{
 const {revealActiveTab}=require('../miniprogram/services/scroll-anchor');
 const panel={data:{activeTabId:'tab-6'}}, lefts=[];
 const q={in(){return q;},select(){return q;},node(){},scrollOffset(){},boundingClientRect(){},exec(cb){this.cb=cb;}};
 wx.createSelectorQuery=()=>q;
 const measure=(left,label)=>q.cb([{node:{scrollTo:t=>lefts.push(t.left)}},{scrollLeft:left},{left:17,right:373},label]);
 revealActiveTab(panel,wx);
 measure(0,{left:520,right:647});
 panel.data.activeTabId='tab-1';
 revealActiveTab(panel,wx);
 measure(12,{left:52,right:178});
 assert.deepEqual(lefts,[290,0]);
 revealActiveTab(panel,wx);
 measure(0,{left:64,right:190});
 assert.equal(lefts.length,2);
 panel.data.activeTabId='tab-6';
 revealActiveTab(panel,wx);
 panel.data.activeTabId='tab-1';
 measure(0,{left:520,right:647});
 assert.equal(lefts.length,2);
});
