const {test,beforeEach,afterEach}=require('node:test');
const assert=require('node:assert/strict');
const repo=require('../miniprogram/services/catalog');
const maps=require('../miniprogram/services/map');
const dataset=repo.snapshot();

// 覆盖落图门槛：verified+坐标可落图，draft与缺坐标一律不落图。
const fixture={
  schemaVersion:1,datasetVersion:'2026-12-07.map-test',city:'贵阳',updatedAt:'2026-12-07',
  points:[
    {id:'gyp_001',status:'verified',name:'已核验有点位',category:'文化地标',address:'测试地址一',
      description:'测试描述一',notice:'测试提示一',photoTags:[],
      coordinates:{system:'gcj02',latitude:26.5713,longitude:106.7197},
      sources:[{title:'测试来源',url:'https://example.com/a',checkedAt:'2026-12-07'}]},
    {id:'gyp_002',status:'verified',name:'已核验有点位二',category:'街区',address:'测试地址二',
      description:'测试描述二',notice:'测试提示二',photoTags:[],
      coordinates:{system:'gcj02',latitude:26.5820,longitude:106.7152},
      sources:[{title:'测试来源',url:'https://example.com/b',checkedAt:'2026-12-07'}]},
    {id:'gyp_003',status:'draft',name:'草案有点位',category:'街区',address:'测试地址三',
      description:'测试描述三',notice:'测试提示三',photoTags:[],
      coordinates:{system:'gcj02',latitude:26.5600,longitude:106.7000},sources:[]},
    {id:'gyp_004',status:'draft',name:'草案无坐标',category:'街区',address:'测试地址四',
      description:'测试描述四',notice:'测试提示四',photoTags:[],coordinates:null,sources:[]}
  ],
  routes:[
    {id:'gyr_001',status:'draft',name:'地图测试路线',district:'测试商圈',metroStation:'测试站',
      summary:'测试摘要',distanceKm:2.4,distanceKind:'estimate',tags:['测试'],notice:'测试路线提示',sources:[],profile:null,
      stops:[
        {order:1,pointId:'gyp_001',stayMinutes:20,walkMinutesFromPrevious:0},
        {order:2,pointId:'gyp_003',stayMinutes:30,walkMinutesFromPrevious:35},
        {order:3,pointId:'gyp_004',stayMinutes:25,walkMinutesFromPrevious:25},
        {order:4,pointId:'gyp_002',stayMinutes:15,walkMinutesFromPrevious:15}
      ],
      walkingMinutes:75,stayingMinutes:90,totalMinutes:165}
  ]
};

beforeEach(()=>{assert.equal(repo.replace(fixture).ok,true);});
afterEach(()=>{assert.equal(repo.replace(dataset).ok,true);});

test('routeView只落图已核验点位，draft与缺坐标不落图',()=>{
  const result=maps.routeView('gyr_001');
  assert.equal(result.ok,true);
  assert.deepEqual(result.data.markers.map(m=>m.pointId),['gyp_001','gyp_002']);
  assert.equal(result.data.markers.length,2);
});

test('marker.id是视图内数字ID且与pointId不同',()=>{
  const result=maps.routeView('gyr_001');
  result.data.markers.forEach((marker,index)=>{
    assert.equal(marker.id,index);
    assert.equal(typeof marker.id,'number');
    assert.match(marker.pointId,/^gyp_\d+$/);
    assert.notEqual(marker.id,marker.pointId);
  });
});

test('routeView不伪造步行路线',()=>{
  const result=maps.routeView('gyr_001');
  assert.deepEqual(result.data.polyline,[]);
  assert.equal(result.data.routePlanningImplemented,false);
});

test('全部点位缺坐标时center为null，不编造位置',()=>{
  const noCoord=JSON.parse(JSON.stringify(fixture));
  noCoord.points.forEach(p=>{p.status='draft';p.coordinates=null;p.sources=[];});
  assert.equal(repo.replace(noCoord).ok,true);
  const result=maps.routeView('gyr_001');
  assert.equal(result.ok,true);
  assert.equal(result.data.center,null);
  assert.deepEqual(result.data.markers,[]);
});

test('routeView对不存在的路线返回INVALID_ROUTE',()=>{
  const result=maps.routeView('gyr_999');
  assert.equal(result.ok,false);
  assert.equal(result.code,'INVALID_ROUTE');
});

test('allPointsView跨路线去重且只含已核验点位',()=>{
  const result=maps.allPointsView();
  assert.equal(result.ok,true);
  assert.deepEqual(result.data.markers.map(m=>m.pointId),['gyp_001','gyp_002']);
  assert.equal(new Set(result.data.markers.map(m=>m.pointId)).size,result.data.markers.length);
  assert.equal(result.data.routeId,null);
});

test('pointDetail返回业务数据，draft点位不给坐标',()=>{
  const verified=maps.pointDetail('gyp_001');
  assert.equal(verified.ok,true);
  assert.equal(verified.data.pointId,'gyp_001');
  assert.deepEqual(verified.data.coordinates,{latitude:26.5713,longitude:106.7197});
  const draft=maps.pointDetail('gyp_003');
  assert.equal(draft.ok,true);
  assert.equal(draft.data.status,'draft');
  assert.equal(draft.data.coordinates,null);
});

test('pointDetail对不存在的点位返回INVALID_POINT',()=>{
  const result=maps.pointDetail('gyp_999');
  assert.equal(result.ok,false);
  assert.equal(result.code,'INVALID_POINT');
});

test('openPoint拒绝draft点位，非微信环境不伪报打开成功',async()=>{
  for(const id of ['gyp_003','gyp_004','gyp_999']){
    const result=await maps.openPoint(id);
    assert.equal(result.ok,false);
    assert.equal(result.code,'INVALID_POINT');
  }
  const verified=await maps.openPoint('gyp_001');
  assert.equal(verified.ok,false);
  assert.equal(verified.code,'NOT_SUPPORTED');
});

test('顺序示意线不写入polyline，且明确标注非步行路线',()=>{
  const result=maps.routeView('gyr_001');
  assert.deepEqual(result.data.polyline,[]);
  assert.equal(result.data.routePlanningImplemented,false);
  const hint=result.data.orderHint;
  assert.equal(hint.kind,'sequence-only');
  assert.equal(hint.isWalkingRoute,false);
  assert.equal(hint.points.length,result.data.markers.length);
  hint.points.forEach((p,index)=>{
    assert.equal(p.latitude,result.data.markers[index].latitude);
    assert.equal(p.longitude,result.data.markers[index].longitude);
  });
});

test('可落图点位不足两个时不给顺序示意线',()=>{
  const single=JSON.parse(JSON.stringify(fixture));
  single.routes[0].stops=[
    {order:1,pointId:'gyp_001',stayMinutes:20,walkMinutesFromPrevious:0},
    {order:2,pointId:'gyp_004',stayMinutes:30,walkMinutesFromPrevious:35}
  ];
  single.routes[0].walkingMinutes=35;single.routes[0].stayingMinutes=50;single.routes[0].totalMinutes=85;
  assert.equal(repo.replace(single).ok,true);
  const result=maps.routeView('gyr_001');
  assert.equal(result.data.markers.length,1);
  assert.equal(result.data.orderHint,null);
});

test('全量点视图不给顺序示意线，跨路线无先后关系',()=>{
  assert.equal(maps.allPointsView().data.orderHint,null);
});

test('routesByMetro默认只列已核验路线，不存在的站返回空列表',()=>{
  // fixture路线均为draft，默认口径下应返回空列表而非报错。
  const draftOnly=maps.routesByMetro('测试站');
  assert.equal(draftOnly.ok,true);
  assert.deepEqual(draftOnly.data.routes,[]);
  assert.equal(draftOnly.data.includeDrafts,false);
  // 不存在的站同样返回空列表，不编造结果。
  const missing=maps.routesByMetro('不存在的站');
  assert.equal(missing.ok,true);
  assert.deepEqual(missing.data.routes,[]);
});

test('routesByMetro显式includeDrafts才带上草案路线',()=>{
  const result=maps.routesByMetro('测试站',{includeDrafts:true});
  assert.equal(result.ok,true);
  assert.equal(result.data.routes.length,1);
  assert.equal(result.data.routes[0].routeId,'gyr_001');
  assert.equal(result.data.routes[0].status,'draft');
  assert.equal(result.data.includeDrafts,true);
});

test('routesByMetro拒绝空站名与全部，不当作有效反查',()=>{
  for(const station of ['','   ','全部',null,undefined]){
    const result=maps.routesByMetro(station);
    assert.equal(result.ok,false);
    assert.equal(result.code,'INVALID_DATA');
  }
});

test('routesByMetro不生成站点坐标，地铁站不是地图点位',()=>{
  const result=maps.routesByMetro('测试站',{includeDrafts:true});
  result.data.routes.forEach(route=>{
    assert.equal('latitude' in route,false);
    assert.equal('longitude' in route,false);
    assert.equal('coordinates' in route,false);
  });
});

test('地图页WXML事件均有对应处理函数',()=>{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
  const {createRequire}=require('node:module');
  const base=path.join(__dirname,'../miniprogram/pages/map');
  const file=path.join(base,'map.js');
  let definition;
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{Page:value=>{definition=value;},require:createRequire(file),wx:{}},{filename:file});
  const wxml=fs.readFileSync(path.join(base,'map.wxml'),'utf8');
  const handlers=[...wxml.matchAll(/(?:bind|catch)(?::)?[a-z]+="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(handlers.length>0);
  handlers.forEach(name=>assert.equal(typeof definition[name],'function','缺少事件 '+name));
});


// E集成回归：保留C原有用例，覆盖复审中确认的页面结果。
function mapPage() {
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
  const {createRequire}=require('node:module');
  const file=path.join(__dirname,'../miniprogram/pages/map/map.js');let definition;
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Page:value=>{definition=value;},wx:{getLocation(){throw Error('标记展示不应请求定位');}}},{filename:file});
  const instance={data:JSON.parse(JSON.stringify(definition.data)),setData(value){require('./view-patch.cjs')(this.data,value);}};
  for(const[key,value]of Object.entries(definition))if(typeof value==='function')instance[key]=value.bind(instance);
  return instance;
}

test('路线标记保留原站序与真实起终点，视图数字ID仍连续',()=>{
  const view=maps.routeView('gyr_001').data;
  assert.deepEqual(view.markers.map(m=>m.order),[1,4]);
  assert.deepEqual(view.markers.map(m=>m.id),[0,1]);
  assert.equal(view.markers[0].isStart,true);assert.equal(view.markers[0].isEnd,false);
  assert.equal(view.markers[1].isEnd,true);assert.match(view.markers[1].callout.content,/4.*终点/);
  assert.equal(view.totalCount,4);assert.equal(view.mappedCount,2);assert.equal(view.unmappedCount,2);
  assert.equal(view.includePoints.length,2);
});

test('起终点缺坐标时不把可落图的中间站改称起终点',()=>{
  const next=JSON.parse(JSON.stringify(fixture));
  for(const p of [next.points[0],next.points[1]]){p.status='draft';p.coordinates=null;p.sources=[];}
  next.points[2].status='verified';next.points[2].sources=[{title:'虚构测试来源',url:'https://example.com/test',checkedAt:'2026-12-07'}];
  assert.equal(repo.replace(next).ok,true);
  const view=maps.routeView('gyr_001').data;assert.equal(view.markers.length,1);
  assert.equal(view.markers[0].order,2);assert.equal(view.markers[0].isStart,false);assert.equal(view.markers[0].isEnd,false);
  const page=mapPage();page.onLoad({id:'gyr_001'});
  assert.equal(page.data.start.mapped,false);assert.equal(page.data.end.mapped,false);
});

test('列表选点与标记点击同步选中点和地图中心，解除初始全范围边界',()=>{
  const page=mapPage();page.onLoad({id:'gyr_001'});
  assert.equal(page.data.view.includePoints.length,2);
  page.onStopTap({currentTarget:{dataset:{id:'gyp_002'}}});
  assert.equal(page.data.selected.pointId,'gyp_002');
  assert.deepEqual(JSON.parse(JSON.stringify(page.data.view.center)),fixture.points[1].coordinates&&{latitude:fixture.points[1].coordinates.latitude,longitude:fixture.points[1].coordinates.longitude});
  assert.equal(page.data.view.includePoints.length,0);assert.equal(page.data.scale,16);
  page.onMarkerTap({detail:{markerId:0}});assert.equal(page.data.selected.pointId,'gyp_001');
  assert.equal(page.data.view.center.latitude,fixture.points[0].coordinates.latitude);
});

test('未落图点保持地图位置，未知marker与非法业务ID明确返回状态',()=>{
  const page=mapPage();page.onLoad({id:'gyr_001'});const before=JSON.parse(JSON.stringify(page.data.view.center));
  page.onStopTap({currentTarget:{dataset:{id:'gyp_003'}}});assert.equal(page.data.selected.pointId,'gyp_003');assert.match(page.data.message,/暂缺/);
  assert.deepEqual(JSON.parse(JSON.stringify(page.data.view.center)),before);
  page.onMarkerTap({detail:{markerId:999}});assert.equal(page.data.selected,null);assert.match(page.data.message,/未找到/);
  page.select('gyp_999');assert.equal(page.data.selected,null);assert.match(page.data.message,/不存在/);
});

test('地图路线切换清理选中态，支持全城与空坐标，不依赖定位权限',()=>{
  const page=mapPage();page.onLoad({});assert.equal(page.data.view.routeId,null);
  page.changeRoute({detail:{value:'1'}});assert.equal(page.data.view.routeId,'gyr_001');
  page.onStopTap({currentTarget:{dataset:{id:'gyp_001'}}});assert.ok(page.data.selected);
  page.changeRoute({detail:{value:'0'}});assert.equal(page.data.view.routeId,null);assert.equal(page.data.selected,null);assert.equal(page.data.start,null);
  page.changeRoute({detail:{value:'invalid'}});assert.equal(page.data.view.routeId,null);
  const empty=JSON.parse(JSON.stringify(fixture));empty.points.forEach(p=>{p.status='draft';p.coordinates=null;p.sources=[];});assert.equal(repo.replace(empty).ok,true);
  page.loadRoute('gyr_001');assert.equal(page.data.view.center,null);assert.equal(page.data.stops.length,4);
  page.loadRoute('missing');assert.equal(page.data.view,null);assert.equal(page.data.stops.length,0);assert.equal(page.data.start,null);
});


test('旧现场任务措辞只在展示时改为线上复核，原数据和开放公告提示保留',()=>{
 const {noticeOf}=require('../miniprogram/services/route-presentation');
 const text='非现场实测，待现场复核；开放情况以现场公告为准。';
 assert.equal(noticeOf(text),'非现场实测，待线上资料复核；开放情况以现场公告为准。');
 assert.equal(text,'非现场实测，待现场复核；开放情况以现场公告为准。');
 assert.match(noticeOf('待现场走查回填坐标'),/待线上资料复核/);
});


test('底图失败保留列表资料，重试或换路线清理失败状态与示意线',()=>{
 const page=mapPage();page.onLoad({id:'gyr_001'});
 assert.equal(page.data.orderLine.length,0); // 页面不再显示示意线，保留真实底图与微信地图规划。
 page.onMapError();assert.equal(page.data.mapFailed,true);assert.equal(page.data.stops.length,4);
 page.onStopTap({currentTarget:{dataset:{id:'gyp_002'}}});assert.equal(page.data.selected.pointId,'gyp_002');assert.equal(page.data.mapFailed,true);
 page.retryMap();assert.equal(page.data.mapFailed,false);assert.equal(page.data.selected.pointId,'gyp_002');
 page.overview();assert.equal(page.data.selected,null);assert.equal(page.data.mapIncludePoints.length,2);
 page.onMapError();page.changeRoute({detail:{value:'0'}});assert.equal(page.data.mapFailed,false);assert.equal(page.data.orderLine.length,0);
 page.loadRoute('missing');assert.equal(page.data.mapFailed,false);assert.equal(page.data.orderLine.length,0);
});


test('地铁入口使用当前草案显示配置且可打开路线，非法输入不残留结果',()=>{
 const config=require('../miniprogram/config');
 const page=mapPage();page.onLoad({});
 page.onMetroTap({currentTarget:{dataset:{station:'测试站'}}});
 assert.equal(page.data.station,'测试站');
 assert.equal(page.data.metroRoutes.length,config.includeDrafts?1:0);
 if(config.includeDrafts){
  assert.equal(page.data.metroRoutes[0].status,'draft');
  page.openMetroRoute({currentTarget:{dataset:{id:page.data.metroRoutes[0].routeId}}});
  assert.equal(page.data.view.routeId,'gyr_001');
 }
 page.onMetroTap({currentTarget:{dataset:{station:'不存在的站'}}});assert.equal(page.data.metroRoutes.length,0);
 page.onMetroTap({currentTarget:{dataset:{station:'全部'}}});assert.equal(page.data.station,'');assert.equal(page.data.metroRoutes,null);assert.match(page.data.message,/请选择/);
});


test('地图视野为边缘标记留白，不添加标记或路线，也不阻碍选点聚焦',()=>{
 const {viewportPoints}=require('../miniprogram/services/map-viewport');
 const points=[{latitude:26.568275,longitude:106.70607},{latitude:26.571358,longitude:106.719721}];
 const before=JSON.stringify(points),bounds=viewportPoints(points);
 assert.ok(bounds[0].latitude<points[0].latitude&&bounds[0].longitude<points[0].longitude);
 assert.ok(bounds[1].latitude>points[1].latitude&&bounds[1].longitude>points[1].longitude);
 assert.equal(JSON.stringify(points),before);
 assert.deepEqual(viewportPoints([]),[]);assert.deepEqual(viewportPoints([points[0]]),[points[0]]);
 const page=mapPage();page.onLoad({id:'gyr_001'});
 assert.ok(page.data.mapIncludePoints[0].latitude<page.data.view.includePoints[0].latitude);
 assert.equal(page.data.view.markers.length,2);assert.equal(page.data.view.polyline.length,0);
 page.select('gyp_002');assert.equal(page.data.mapIncludePoints.length,0);assert.equal(page.data.scale,16);
});


test('老城烟火路线随包数据落全七站，地图不绘制虚构步行路线',()=>{
 assert.equal(repo.replace(dataset).ok,true);
 const view=maps.routeView('gyr_001').data;
 assert.deepEqual(view.markers.map(m=>m.order),[1,2,3,4,5,6,7]);
 assert.deepEqual(view.markers.map(m=>m.pointId),[1,3,4,5,2,6,7].map(n=>'gyp_00'+n));
 const page=mapPage();page.onLoad({id:'gyr_001'});page.nextLeg();
 assert.equal(page.data.leg.pointId,'gyp_003');
 assert.equal(view.markers[0].isStart,true);assert.equal(view.markers[6].isEnd,true);
 assert.equal(view.polyline.length,0);
});

test('逐站进度保留真实序次，待核对站不可导航，换路线后重新出发',()=>{
 const p=mapPage();p.onLoad({id:'gyr_001'});
 assert.equal(p.data.leg.origin,'当前位置');assert.equal(p.data.leg.order,1);assert.equal(p.data.leg.available,true);
 p.nextLeg();assert.equal(p.data.leg.order,2);assert.equal(p.data.leg.available,false);assert.match(p.data.leg.origin,/^1 · /);
 p.nextLeg();p.nextLeg();assert.equal(p.data.leg.last,true);
 p.nextLeg();assert.equal(p.data.leg,null);assert.equal(p.data.tripFinished,true);
 p.restartWalk();assert.equal(p.data.tripFinished,false);assert.equal(p.data.leg.order,1);
 p.loadRoute('');assert.equal(p.data.leg,null);assert.equal(p.data.legIndex,0);
});

test('步行目标可以恢复、退回，路线重排后从首站开始',()=>{
 const position=require('../miniprogram/services/walk-position');
 const memory=new Map();
 const previous=global.wx;
 global.wx={getStorageSync:k=>memory.get(k),setStorageSync:(k,v)=>memory.set(k,v)};
 try {
  const stops=[{pointId:'gyp_001'},{pointId:'gyp_003'}];
  assert.equal(position.restore('gyr_001',stops),0);
  assert.equal(position.save('gyr_001',stops,1),true);
  assert.equal(position.restore('gyr_001',stops),1);
  assert.equal(position.restore('gyr_002',stops),0);
  assert.equal(position.restore('gyr_001',stops.slice().reverse()),0);
  position.save('gyr_001',stops,2);assert.equal(position.restore('gyr_001',stops),2);
  position.save('gyr_001',stops,0);assert.equal(position.restore('gyr_001',stops),0);
 } finally {global.wx=previous;}
});

test('从详情直达站点只提交一次地图视野，精灵打开时保留视野并拦截底图误触',()=>{
  const page=mapPage(), cameras=[];
  const apply=page.setData;
  page.setData=patch=>{
    apply.call(page,patch);
    if(patch.view || patch['view.center']) cameras.push(page.data.view.center);
  };
  page.onLoad({id:'gyr_001',point:'gyp_002'});
  assert.equal(cameras.length,1);
  assert.equal(cameras[0].latitude,fixture.points[1].coordinates.latitude);
  assert.equal(page.data.mapIncludePoints.length,0);
  page.guideVisibility({detail:{open:true}});
  page.onMarkerTap({detail:{markerId:0}});
  assert.equal(page.data.selected.pointId,'gyp_002');
  page.guideVisibility({detail:{open:false}});
  assert.equal(cameras.length,1);
  page.overview();
  assert.equal(page.data.selected,null);
  assert.equal(page.data.previewStop.pointId,'gyp_002');
  assert.equal(page.data.mapIncludePoints.length,2);
});

test('全览根据实际视口恢复中心和缩放，适配窄屏和短屏，不改变点位',()=>{
 const {viewportPoints,overviewFrame}=require('../miniprogram/services/map-viewport');
 const points=[{latitude:26.579,longitude:106.710},{latitude:26.585,longitude:106.721}];
 const bounds=viewportPoints(points),fallback=points[0];
 const wide=overviewFrame(bounds,fallback,{windowWidth:390,windowHeight:753});
 const narrow=overviewFrame(bounds,fallback,{windowWidth:320,windowHeight:640});
 const short=overviewFrame(bounds,fallback,{windowWidth:390,windowHeight:480});
 assert.ok(wide.scale>narrow.scale && wide.scale>short.scale);
 assert.ok(wide.center.latitude>points[0].latitude && wide.center.latitude<points[1].latitude);
 assert.equal(wide.center.longitude,(bounds[0].longitude+bounds[1].longitude)/2);
 assert.deepEqual(overviewFrame([],fallback),{center:fallback,scale:14});
});
