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

test('openPoint拒绝draft点位，且未实现时不返回成功',async()=>{
  for(const id of ['gyp_003','gyp_004','gyp_999']){
    const result=await maps.openPoint(id);
    assert.equal(result.ok,false);
    assert.equal(result.code,'INVALID_POINT');
  }
  const verified=await maps.openPoint('gyp_001');
  assert.equal(verified.ok,false);
  assert.equal(verified.code,'NOT_IMPLEMENTED');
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

test('路线不存在时页面不访问view.center，WXML有空状态分支',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const wxml=fs.readFileSync(path.join(__dirname,'../miniprogram/pages/map/map.wxml'),'utf8');
  // view为null时直接取view.center会抛错，条件里必须先判view。
  assert.ok(!/wx:if="\{\{view\.center/.test(wxml),'wx:if必须先判view再取center');
  assert.ok(/wx:elif="\{\{!view\}\}"/.test(wxml),'缺少路线不存在的空状态分支');
});

test('路线有点位但全部不可落图时，页面说明点位数量而非只显示占位',()=>{
  const fs=require('node:fs'),path=require('node:path');
  const wxml=fs.readFileSync(path.join(__dirname,'../miniprogram/pages/map/map.wxml'),'utf8');
  assert.ok(/wx:elif="\{\{stops\.length\}\}"/.test(wxml),'缺少有点位但不可落图的说明分支');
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
