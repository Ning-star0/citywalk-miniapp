const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const repo=require('../miniprogram/services/catalog'),agent=require('../miniprogram/services/guide-agent');
const {cards,markFavorite}=require('../miniprogram/services/route-presentation');
const {pushOnce}=require('../miniprogram/services/navigation');

test('相同资料版本的替换也刷新点位关键词索引，拒绝无效替换，副本互相隔离',()=>{
 const seed=repo.snapshot(),g=repo.generation(),next=repo.snapshot();
 try{
  const id=next.routes[0].stops[0].pointId;next.points.find(x=>x.id===id).name='索引回归测试站';
  assert.ok(repo.replace(next).ok);assert.equal(repo.generation(),g+1);
  assert.ok(repo.list({keyword:'索引回归测试站',includeDrafts:true}).some(r=>r.id===next.routes[0].id));
  assert.equal(agent.fallback('索引回归测试站怎么走').keyword,'索引回归测试站');
  repo.point(id).name='破坏副本';assert.equal(repo.point(id).name,'索引回归测试站');
  repo.facets({includeDrafts:true}).themes.length=0;assert.ok(repo.facets({includeDrafts:true}).themes.length>1);
  assert.equal(repo.replace({}).ok,false);assert.equal(repo.generation(),g+1);
 }finally{repo.replace(seed);}
 assert.equal(agent.fallback('索引回归测试站怎么走').keyword,'');
});
test('同路线出现在多个区块时只下发命中的星标字段',()=>{
 const [r]=cards(repo.list({includeDrafts:true}));assert.ok(r.stopCount>0);assert.ok(!('stops' in r));
 let calls=[];const p={data:{weekend:[r],sections:[{list:[r]}],results:[r]},setData:x=>calls.push(x)};
 markFavorite(p,r.id,true);assert.deepEqual(calls,[{'weekend[0].saved':true,'sections[0].list[0].saved':true,'results[0].saved':true}]);
});
test('打开页面期间连续点按只跳转一次，失败和成功都允许重试',()=>{
 const owner={},calls=[],wx={navigateTo:o=>calls.push(o)};
 pushOnce(owner,wx,'/a');pushOnce(owner,wx,'/a');pushOnce(owner,wx,'/b');assert.equal(calls.length,1);
 calls[0].complete({errMsg:'navigateTo:fail'});pushOnce(owner,wx,'/b');calls[0].complete();pushOnce(owner,wx,'/a');
 assert.equal(calls.length,2);calls[1].complete();pushOnce(owner,wx,'/a');assert.equal(calls.length,3);
});
test('精灵只在同意后读取本机记录，继续回答不再调用规划服务',async()=>{
 const reads=[];global.wx={getStorageSync:k=>{reads.push(k);}};
 let requests=0;const r=await agent.answer('查看我的收藏',{personal:false},async()=>{requests++;return null;});
 assert.equal(r.needsConsent,true);assert.equal(requests,1);assert.deepEqual(reads,[]);
 const done=r.resume();assert.match(done.text,/本机收藏/);assert.ok(reads.length>0);assert.equal(requests,1);
});
test('请求状态返回前关闭精灵不会继续申请凭证或发送提问',async()=>{
 let open=true,status;const calls=[];global.wx={request:o=>{status=o;calls.push(o.method);},getStorageSync(){throw Error('unexpected storage read')}};
 const result=agent.answer('推荐夜景',{current:()=>open});
 open=false;status.success({statusCode:200,data:{ok:true,code:'OK',data:{available:true}}});
 assert.equal(await result,null);assert.deepEqual(calls,['GET']);
});
test('精灵下拉手势支持回弹、触摸取消、多指取消和越过阈值关闭',()=>{
 const m={exports:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../miniprogram/components/city-guide/drag.wxs'),'utf8'),{module:m});
 const d=m.exports,state={},style={},calls=[],owner={getState:()=>state,selectComponent:()=>({setStyle:o=>Object.assign(style,o)}),callMethod:name=>calls.push(name)};
 const touch=(y,n=1)=>({touches:Array(n).fill({clientY:y}),changedTouches:[{clientY:y}]});
 d.start(touch(100),owner);d.move(touch(40),owner);assert.equal(style.transform,'translateY(0px)');
 d.move(touch(145),owner);d.end(touch(145),owner);assert.equal(style.transform,'translateY(0)');assert.deepEqual(calls,[]);
 d.start(touch(100),owner);d.move(touch(220,2),owner);d.end(touch(220),owner);assert.deepEqual(calls,[]);
 d.start(touch(100),owner);d.cancel(touch(199),owner);d.end(touch(199),owner);assert.deepEqual(calls,[]);
 d.start(touch(100),owner);d.move(touch(195),owner);d.end(touch(195),owner);assert.deepEqual(calls,['dismissGesture']);
});
