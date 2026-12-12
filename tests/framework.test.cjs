const {test,beforeEach,afterEach}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');
const repo=require('../miniprogram/services/catalog');
const {validate}=require('../miniprogram/contracts/validate-catalog');
const maps=require('../miniprogram/services/map');
const dataset=repo.snapshot();
const original=require('./fixtures/catalog.json');
const copy=v=>JSON.parse(JSON.stringify(v));
beforeEach(()=>{assert.equal(repo.replace(copy(original)).ok,true);});
afterEach(()=>{assert.equal(repo.replace(dataset).ok,true);delete global.wx;});

test('页面修改返回值不会污染共享索引',()=>{
 const list=repo.list({includeDrafts:true});list[0].name='页面篡改';
 const route=repo.detail('gyr_001');route.stops[0].point.name='被改写';
 const snapshot=repo.snapshot();snapshot.routes.length=0;
 assert.notEqual(repo.detail('gyr_001').name,'页面篡改');
 assert.notEqual(repo.detail('gyr_001').stops[0].point.name,'被改写');
 assert.equal(repo.metadata().routeCount,2);
});
test('合法替换同时更新检索、详情和筛选项',()=>{
 const next=copy(original);
 next.routes[0].name='新版路线';next.routes[0].district='新版片区';
 assert.equal(repo.replace(next).ok,true);
 assert.equal(repo.list({includeDrafts:true,keyword:'新版路线'}).length,1);
 assert.equal(repo.detail('gyr_001').district,'新版片区');
 assert.ok(repo.facets({includeDrafts:true}).districts.includes('新版片区'));
});
test('错误版本、错误引用、重复ID和错误总耗时不能破坏现有数据',()=>{
 const changes=[
  d=>{d.schemaVersion=99;},d=>{d.routes[0].stops[1].pointId='gyp_999';},
  d=>{d.points[1].id=d.points[0].id;},d=>{d.routes[0].totalMinutes=0;},
  d=>{d.updatedAt='2026-02-30';},d=>{d.routes[0].distanceKm=-1;},
  d=>{d.points[0].coordinates={system:'gcj02',latitude:91,longitude:106};}
 ];
 for(const change of changes){const next=copy(original);change(next);assert.equal(repo.replace(next).ok,false);assert.deepEqual(repo.snapshot(),original);}
});
test('运行时校验拒绝伪verified，不把结构校验当作事实核验',()=>{
 const next=copy(original);next.points[0].status='verified';
 assert.equal(validate(next).ok,false);
 assert.equal(validate(original).ok,true);
});
test('草案地图不伪造坐标和步行线路',async()=>{
 const result=maps.routeView('gyr_001');
 assert.equal(result.ok,true);assert.equal(result.data.center,null);
 assert.deepEqual(result.data.markers,[]);assert.deepEqual(result.data.polyline,[]);
 assert.equal((await maps.openPoint('gyp_001')).code,'INVALID_POINT');
 assert.equal(maps.routeView('bad').code,'INVALID_ROUTE');
});
test('缺少微信地图接口时不伪报地点打开成功',async()=>{
 const next=copy(original),point=next.points[0];
 point.status='verified';point.coordinates={system:'gcj02',latitude:26.5,longitude:106.7};
 point.sources=[{title:'单元测试虚构来源，不是真实核验',url:'https://example.com/test',checkedAt:'2026-12-02'}];
 assert.equal(repo.replace(next).ok,true);
 const map=maps.routeView('gyr_001');
 assert.equal(map.data.markers[0].pointId,'gyp_001');
 assert.ok(fs.existsSync(path.join(__dirname,'../miniprogram'+map.data.markers[0].iconPath)));
 assert.equal((await maps.openPoint('gyp_001')).code,'NOT_SUPPORTED');
});
test('更新无法读取缓存时不写数据、不假报成功',async()=>{
 const update=require('../miniprogram/features/update');
 global.wx={setStorageSync(){throw Error('stub不应写入');},request(){throw Error('stub不应请求');}};
 assert.equal((await update.refresh()).code,'STORAGE_ERROR');
 assert.deepEqual(repo.snapshot(),original);
});

function page(name){
 const file=path.join(__dirname,'../miniprogram/pages',name,name+'.js');
 const values=new Map();
 const app={globalData:{}},wx={getStorageSync:k=>values.has(k)?copy(values.get(k)):'',setStorageSync:(k,v)=>values.set(k,copy(v)),navigateTo(){},switchTab(){},showToast(){}};
 global.wx=wx;let def;
 if (['home','routes','mine'].includes(name)) {
  def = require('../miniprogram/components/main-' + name + '/controller')(wx, () => app);
 } else {
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Page:d=>{def=d;},wx,getApp:()=>app},{filename:file});
 }
 const instance={data:copy(def.data),triggerEvent(){},setData(patch){Object.assign(this.data,patch);}};
 for(const [key,value]of Object.entries(def))if(typeof value==='function')instance[key]=value.bind(instance);
 return {instance,app,wx};
}
test('片区与商圈独立筛选，六类主题及排序不改写原目录',()=>{
 const next=copy(original);
 next.routes[0].profile={area:'测试片区',businessDistrict:'测试商圈',difficulty:'hard',
   audiences:[],themes:['夜景'],startPointId:'gyp_001'};
 assert.equal(repo.replace(next).ok,true);
 assert.equal(repo.list({includeDrafts:true,area:'测试片区',businessDistrict:'测试商圈',theme:'夜景'}).length,1);
 assert.equal(repo.list({includeDrafts:true,area:'测试商圈'}).length,0);
 assert.ok(repo.facets({includeDrafts:true}).areas.includes('测试片区'));
 assert.ok(repo.facets({includeDrafts:true}).businessDistricts.includes('测试商圈'));
 assert.equal(repo.list({includeDrafts:true,sortBy:'duration'})[0].id,'gyr_002');
 assert.equal(repo.list({includeDrafts:true,sortBy:'difficulty'})[0].id,'gyr_001');
 assert.equal(repo.list({includeDrafts:true,sortBy:'constructor'})[0].id,'gyr_001');
 assert.equal(repo.snapshot().routes[0].id,'gyr_001');
});
test('非法扩展字段不能覆盖原数据，旧版本无扩展仍可读',()=>{
 const legacy=copy(original);legacy.points.forEach(p=>delete p.photoTags);legacy.routes.forEach(r=>delete r.profile);
 assert.equal(validate(legacy).ok,true);
 for(const change of [
  d=>{d.points[0].photoTags='不是数组';},
  d=>{d.routes[0].profile={audiences:[],themes:['夜景','夜景']};},
  d=>{d.routes[0].profile={audiences:[],themes:['不存在的主题']};},
  d=>{d.routes[0].profile={audiences:[],themes:[],startPointId:'gyp_999'};}
 ]){const next=copy(original);change(next);assert.equal(repo.replace(next).ok,false);assert.deepEqual(repo.snapshot(),original);}
});
test('详情进入独立打卡页，任务操作更新本机进度',()=>{
 const detail=page('detail');detail.instance.onLoad({id:'gyr_001'});
 let target;detail.wx.navigateTo=options=>{target=options.url;};detail.instance.checkin();
 assert.equal(target,'/pages/checkins/checkins?id=gyr_001');
 const checkins=page('checkins').instance;checkins.onLoad({id:'gyr_001'});
 assert.equal(checkins.data.tasks.length,2);
 checkins.record({currentTarget:{dataset:{id:'gyp_001'}}});
 assert.equal(checkins.data.progress.completed,1);
 assert.match(checkins.data.message,/已记录/);
 checkins.onLoad({id:'missing'});assert.equal(checkins.data.route,null);assert.equal(checkins.data.tasks.length,0);
});
test('首页片区能传到列表，筛选状态支持重置',()=>{
 const home=page('home');home.instance.onShow();
 home.instance.district({currentTarget:{dataset:{value:'待核验商圈A'}}});
 const routes=page('routes');routes.app.globalData=home.app.globalData;routes.instance.onShow();
 assert.equal(routes.instance.data.results.length,1);
 assert.equal(routes.app.globalData.pendingFilter,undefined);
 routes.instance.filter({currentTarget:{dataset:{key:'theme',value:'不存在'}}});
 assert.equal(routes.instance.data.results.length,0);
 routes.instance.reset();assert.equal(routes.instance.data.results.length,2);
});
test('我的页面展示更新失败提示，并恢复按钮状态',async()=>{
 const mine=page('mine').instance;mine.onShow();await mine.update();
 assert.equal(mine.data.busy,false);
 assert.match(mine.data.message,/无法发起网络请求/);
 assert.equal(mine.data.routes.length,0);
});
test('路线卡片保留open事件，页面依赖均已声明',()=>{
 const root=path.join(__dirname,'../miniprogram');
 const cardFile=path.join(root,'components/route-card/route-card.js');
 let component;vm.runInNewContext(fs.readFileSync(cardFile,'utf8'),{Component:d=>{component=d;},require:createRequire(cardFile)},{filename:cardFile});
 let event;component.methods.open.call({data:{route:{id:'gyr_001'}},triggerEvent:(name,data)=>{event={name,data};}});
 assert.equal(event.name,'open');assert.equal(event.data.id,'gyr_001');
 for(const name of ['home','routes','mine']){
  const config=JSON.parse(fs.readFileSync(path.join(root,'components','main-'+name,name+'.json'),'utf8'));
  assert.equal(config.usingComponents['route-card'],'/components/route-card/route-card');
 }
});
test('A为组长，C只地图，D只设计，E负责架构，任务与角色卡一致',()=>{
 const team=require('../.github/team.json'),tasks=require('../.github/tasks.json');
 assert.equal(team.roles.E.github,'Ning-star0');assert.notEqual(team.roles.A.github,'Ning-star0');
 assert.match(team.roles.C.name,/地图/);assert.doesNotMatch(team.roles.C.name,/架构/);
 assert.match(team.roles.D.name,/不编码/);assert.match(team.roles.E.name,/架构/);
 assert.equal(tasks.length,18);assert.equal(new Set(tasks.map(t=>t.code)).size,18);
 for(const role of ['A','B','C','D','E','F']){
  assert.equal(tasks.filter(t=>t.role===role).length,3);
  assert.ok(fs.existsSync(path.join(__dirname,'../docs/modules',role+'.md')));
 }
});
