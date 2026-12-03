// 真实业务数据的集成检查：不写死路线数量、ID、名称、耗时或核验比例。
const {test}=require('node:test');
const assert=require('node:assert/strict');
const json=require('../data/generated/catalog.json');
const seed=require('../miniprogram/data/catalog');
const repo=require('../miniprogram/services/catalog');
const {validate}=require('../miniprogram/contracts/validate-catalog');

test('真实JSON/JS目录可被客户端接入，详情引用和草案过滤保持一致',()=>{
 assert.deepEqual(seed,json);
 const checked=validate(seed);
 assert.equal(checked.ok,true,checked.message);
 assert.deepEqual(repo.snapshot(),json);
 assert.deepEqual(repo.list({includeDrafts:true}).map(r=>r.id),json.routes.map(r=>r.id));
 assert.deepEqual(repo.list().map(r=>r.id),json.routes.filter(r=>r.status==='verified').map(r=>r.id));
 const points=new Map(json.points.map(p=>[p.id,p]));
 for(const route of json.routes){
  const detail=repo.detail(route.id);
  assert.ok(detail,'缺少业务路线 '+route.id);
  for(const stop of detail.stops)assert.deepEqual(stop.point,points.get(stop.pointId));
 }
});
