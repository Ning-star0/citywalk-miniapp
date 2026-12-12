const {test}=require('node:test'),assert=require('node:assert/strict');
const agent=require('../miniprogram/services/guide-agent'),repo=require('../miniprogram/services/catalog');
const fav=require('../miniprogram/services/favorites'),checks=require('../miniprogram/features/checkins/index.js'),walk=require('../miniprogram/services/walk-position');
function phone(){const storage=new Map(),reads=[];global.wx={getStorageSync:k=>{reads.push(k);return storage.get(k)},setStorageSync:(k,v)=>storage.set(k,v)};return {storage,reads};}
const ask=(q,ctx={})=>agent.answer(q,ctx,async()=>null);
test('没有授权时推荐不读旅行记录，询问收藏会说明开关',async()=>{
 const {reads}=phone();let r=await ask('推荐夜景路线');assert.equal(r.routes.length,2);assert.match(r.mode,/本机查询/);
 assert.match((await ask('查看我的收藏')).text,/打开下方/);assert.deepEqual(reads,[]);
});
test('根据授权收藏推荐，区分参考偏好和限定收藏',async()=>{
 phone();fav.toggle('gyr_001');const r=await ask('根据我的收藏推荐',{personal:true});assert.ok(r.routes.some(x=>x.id!=='gyr_001'));assert.ok(r.routes.some(x=>x.reason.includes('收藏')));
 const favs=await ask('从我的收藏里面推荐',{personal:true});assert.deepEqual(favs.routes.map(x=>x.id),['gyr_001']);
});
test('打卡站名、已存目标、未打卡及路线顺序来自实际索引',async()=>{
 phone();const r=repo.detail('gyr_001'),ctx={personal:true,routeId:r.id};
 assert.ok(checks.toggle({routeId:r.id,pointId:r.stops[0].pointId}).ok);
 assert.ok((await ask('我打卡了哪几站',ctx)).text.includes(r.stops[0].point.name));
 assert.equal((await ask('继续上次的路线',ctx)).action.point,r.stops[1].pointId);
 walk.save(r.id,r.stops,2);assert.equal((await ask('继续上次的路线',ctx)).action.point,r.stops[2].pointId);
 walk.save(r.id,r.stops,r.stops.length);assert.match((await ask('继续上次的路线',ctx)).text,/结束/);
 const detail=await ask('沿途站点地址',ctx);assert.ok(detail.text.includes(r.stops.at(-1).point.address));assert.match(detail.text,/纯步行约/);
 assert.ok(!(await ask('推荐没打卡的路线',ctx)).routes.some(x=>x.id===r.id));
});
test('多轮按上一轮选择，时间预算和地图时效有边界',async()=>{
 phone();const first=await ask('夜景');const ctx={lastIds:first.routes.map(x=>x.id),previous:'夜景'};
 const second=await ask('第二条呢',ctx);assert.equal(second.routes[0].id,ctx.lastIds[1]);assert.match(second.text,/起点/);
 assert.equal((await ask('推荐半小时的路线')).routes.length,0);assert.match((await ask('哪里封路')).text,/没有实时/);assert.match((await ask('你是什么模型')).text,/微旅精灵/);
 assert.equal(await agent.answer('夜景',{current:()=>false},async()=>null),null);
});
test('真实前端请求仅发送问题、上一问和临时会话，拒绝显示服务端文本',async()=>{
 const {storage}=phone();const K=require('../miniprogram/contracts/constants').STORAGE;
 storage.set(K.photoToken,'x'.repeat(45));storage.set(K.favorites,['gyr_001']);
 const requests=[];wx.request=o=>{requests.push(o);const status=o.method==='GET';o.success({statusCode:200,data:{ok:true,code:'OK',data:status?{available:true}:{...agent.fallback('夜景'),externalText:'upstream-secret'}}});};
 const ctx={routeId:'gyr_001',personal:true,session:'walk-session-test',previous:'你好'};
 const r=await agent.answer('夜景',ctx);assert.equal(requests.length,2);assert.equal(r.mode,'在线推荐');assert.deepEqual(requests[1].data,{session:ctx.session,previous:'你好',question:'夜景'});assert.ok(!JSON.stringify(r).includes('upstream-secret'));
});
test('无密钥时不发问题且不创建凭证',async()=>{
 const {reads}=phone();const calls=[];wx.request=o=>{calls.push(o);o.success({statusCode:200,data:{ok:true,code:'OK',data:{available:false}}});};
 const r=await agent.answer('夜景',{session:'walk-session-test'});assert.match(r.mode,/本机/);assert.deepEqual(calls.map(c=>c.method),['GET']);assert.deepEqual(reads,[]);
});
