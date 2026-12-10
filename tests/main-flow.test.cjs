const {test,beforeEach,afterEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');
const repo=require('../miniprogram/services/catalog');
const fixture=require('./fixtures/catalog.json');
const dataset=repo.snapshot();
const checkins=require('../miniprogram/features/checkins');
const history=require('../miniprogram/services/history');
const KEY=require('../miniprogram/contracts/constants').STORAGE;
const copy=v=>JSON.parse(JSON.stringify(v));
let values,wx,app,navigations,locationCalls;
beforeEach(()=>{
 values=new Map();app={globalData:{}};navigations=[];locationCalls=0;
 wx={getStorageSync:k=>values.has(k)?copy(values.get(k)):'',setStorageSync:(k,v)=>values.set(k,copy(v)),
 navigateTo:o=>{navigations.push(o.url);o.complete?.({errMsg:"navigateTo:ok"});},switchTab:o=>navigations.push(o.url),showToast(){},
 getLocation:o=>{locationCalls++;o.fail({errMsg:'deny'});o.complete();}};
 global.wx=wx;
 assert.equal(repo.replace(fixture).ok,true);
});
afterEach(()=>{repo.replace(dataset);delete global.wx;});
function page(name){
 const file=path.join(__dirname,'../miniprogram/pages',name,name+'.js');let def;
 if (['home','routes','mine'].includes(name)) {
  def = require('../miniprogram/components/main-' + name + '/controller')(wx, () => app);
 } else {
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Page:d=>{def=d;},wx,getApp:()=>app},{filename:file});
 }
 const instance={data:copy(def.data),triggerEvent(name,{id}){if(name==='tabselect') navigations.push('/pages/'+id+'/'+id);},setData(p){require('./view-patch.cjs')(this.data,p);}};
 for(const[k,v]of Object.entries(def))if(typeof v==='function')instance[k]=v.bind(instance);
 return instance;
}
const event=id=>({currentTarget:{dataset:{id}}});

test('数据主流程：首页→筛选→详情→地图→收藏→打卡→我的记录，重新打开仍保留',()=>{
 // 直接用当前真实目录；不写死B数据的路线数量、名称、ID和核验比例。
 assert.equal(repo.replace(dataset).ok,true);
 const selected=repo.list({includeDrafts:true})[0];assert.ok(selected);
 const home=page('home');home.onLoad();home.onShow();
 home.routes();assert.equal(navigations.pop(),'/pages/routes/routes');
 const routes=page('routes');routes.onShow();
 routes.search({detail:{value:selected.name}});
 assert.ok(routes.data.results.some(r=>r.id===selected.id));
 routes.open({detail:{id:selected.id}});assert.ok(navigations.pop().endsWith('id='+selected.id));
 const detail=page('detail');detail.onLoad({id:selected.id});
 assert.equal(detail.data.route.id,selected.id);
 detail.map();assert.equal(navigations.pop(),'/pages/map/map?id='+selected.id);
 const map=page('map');map.onLoad({id:selected.id});assert.equal(map.data.view.routeId,selected.id);
 detail.favorite();assert.equal(detail.data.saved,true);
 detail.checkin();assert.equal(navigations.pop(),'/pages/checkins/checkins?id='+selected.id);
 const tasks=page('checkins');tasks.onLoad({id:selected.id});
 const pointId=tasks.data.tasks[0].pointId;tasks.record(event(pointId));
 assert.equal(tasks.data.progress.completed,1);assert.equal(tasks.data.progress.total,selected.stops.length);
 const mine=page('mine');mine.onShow();
 assert.ok(mine.data.routes.some(r=>r.id===selected.id));
 assert.ok(mine.data.checkins.some(r=>r.pointId===pointId&&r.routeId===selected.id));
 assert.equal(mine.data.history[0].routeId,selected.id);
 const reopened=page('checkins');reopened.onLoad({id:selected.id});assert.equal(reopened.data.progress.completed,1);
 reopened.record(event(pointId));assert.equal(reopened.data.progress.completed,0);
 assert.equal(checkins.list().length,0);
});

test('打卡隔离路线、只统计有效点位，失败或坏缓存不会覆盖已有记录',()=>{
 assert.equal(checkins.toggle({routeId:'bad'}).code,'INVALID_ROUTE');
 assert.equal(checkins.toggle({routeId:'gyr_001',pointId:'gyp_003'}).code,'INVALID_POINT');
 assert.equal(values.has(KEY.checkins),false);
 assert.equal(checkins.toggle({routeId:'gyr_001',pointId:'gyp_001'}).ok,true);
 const saved=copy(values.get(KEY.checkins)),stamp=saved[0].createdAt;
 assert.equal(checkins.list()[0].createdAt,stamp);
 const exposed=checkins.list();exposed[0].pointId='changed';assert.equal(checkins.list()[0].pointId,'gyp_001');
 wx.setStorageSync=()=>{throw Error('quota');};
 assert.equal(checkins.toggle({routeId:'gyr_001',pointId:'gyp_002'}).code,'STORAGE_ERROR');
 assert.deepEqual(values.get(KEY.checkins),saved);
 assert.equal(checkins.progress('gyr_001').data.completed,1);
 values.set(KEY.checkins,'corrupt');
 assert.equal(checkins.toggle({routeId:'gyr_001',pointId:'gyp_001'}).code,'STORAGE_ERROR');
 assert.equal(values.get(KEY.checkins),'corrupt');
 const tasks=page('checkins');tasks.onLoad({id:'gyr_001'});
 assert.equal(tasks.data.progress,null);assert.match(tasks.data.message,/异常/);
});

test('浏览历史去重、保存失败不影响详情，下架记录保留，分享路径指向同一路线',()=>{
 assert.equal(history.record('bad').ok,false);assert.equal(values.has(KEY.history),false);
 const detail=page('detail');detail.onLoad({id:'gyr_001'});detail.onLoad({id:'gyr_001'});
 assert.equal(history.list().length,1);assert.equal(detail.onShareAppMessage().path,'/pages/detail/detail?id=gyr_001');
 const saved=copy(values.get(KEY.history));
 wx.setStorageSync=()=>{throw Error('quota');};
 detail.onLoad({id:'gyr_002'});assert.ok(detail.data.route);assert.match(detail.data.message,/未保存/);
 assert.deepEqual(values.get(KEY.history),saved);
 const next=copy(fixture);next.routes=next.routes.filter(r=>r.id!=='gyr_001');assert.equal(repo.replace(next).ok,true);
 const mine=page('mine');mine.onShow();assert.equal(mine.data.history[0].name,'已下架路线');
 assert.equal(history.list()[0].routeId,'gyr_001');
});

test('单站名可查询包含多线路/多站/出口描述的路线，保留旧整段查询兼容',()=>{
 const next=copy(fixture);next.routes[0].metroStation='地铁1/2号线喷水池站';next.routes[1].metroStation='地铁1号线河滨公园站A口 / 2号线阳明祠站';
 assert.equal(repo.replace(next).ok,true);
 assert.equal(repo.list({includeDrafts:true,metroStation:'喷水池站'}).length,1);
 assert.equal(repo.list({includeDrafts:true,metroStation:'河滨公园站'}).length,1);
 assert.equal(repo.list({includeDrafts:true,metroStation:'阳明祠站'}).length,1);
 assert.ok(repo.facets({includeDrafts:true}).metros.includes('阳明祠站'));
 assert.equal(repo.list({includeDrafts:true,metroStation:next.routes[0].metroStation}).length,1);
});

test('从打卡记录返回对应点位，放弃删除照片或取消打卡时仍保留原记录',async()=>{
 const routeId='gyr_001',pointId='gyp_002',photoId='photo_'+'a'.repeat(32);
 assert.equal(checkins.attachPhoto({routeId,pointId,photoId}).ok,true);
 const mine=page('mine'); mine.onShow();
 mine.openRecord({currentTarget:{dataset:{id:routeId,point:pointId}}});
 assert.equal(navigations.pop(),'/pages/checkins/checkins?id=gyr_001&point=gyp_002');
 const tasks=page('checkins'); tasks.onLoad({id:routeId,point:pointId});
 assert.equal(tasks.data.expandedId,pointId);
 let confirms=0;
 wx.showModal=({success})=>{confirms++;success({confirm:false});};
 await tasks.record(event(pointId));
 await tasks.removePhoto({currentTarget:{dataset:{id:pointId,photo:photoId}}});
 assert.equal(confirms,2); assert.equal(tasks.data.busy,false);
 assert.deepEqual(checkins.list()[0].photoIds,[photoId]); assert.deepEqual(checkins.garbage(),[]);
});
