const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {withMotion}=require('../miniprogram/services/motion');
test('首次进入轻量过渡，返回保留画面，生命周期仍正常执行',()=>{
 let calls=0;const d=withMotion({data:{value:4},onShow(v){calls++;this.setData({value:v});return 'shown';}});
 const p={...d,data:{...d.data},setData(v){Object.assign(this.data,v);}};
 assert.equal(p.onShow(5),'shown');assert.equal(p.data.value,5);const first=p.data.motionClass;
 p.onShow(6);assert.equal(first,'motion-page-enter');assert.equal(p.data.motionClass,'');assert.equal(calls,2);
});
function component(){let d,n=0;const timers=new Map(),events=[],navigations=[];
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../miniprogram/components/city-guide/city-guide.js'),'utf8'),{
 Component:v=>{d=v;},require:()=>({answer:()=>({text:'test'})}),setTimeout:fn=>{timers.set(++n,fn);return n;},clearTimeout:id=>timers.delete(id),wx:{navigateTo:o=>navigations.push(o)}});
 const p={data:{...d.data},setData(v){Object.assign(this.data,v);},triggerEvent(name,v){events.push(v.open);}};
 Object.entries(d.methods).forEach(([k,v])=>{p[k]=v.bind(p);});return {p,d,timers,events,navigations,tick(){for(const [k,fn]of [...timers]){timers.delete(k);fn();}}};}
test('助手退场保留遮罩和地图交互锁到动画结束，重复关闭只执行一次跳转',()=>{
 const c=component();c.p.open();c.p.openRoute({currentTarget:{dataset:{id:'gyr_002'}}});c.p.close();
 assert.equal(c.p.data.visible,true);assert.equal(c.p.data.closing,true);assert.deepEqual(c.events,[true]);assert.equal(c.navigations.length,0);
 c.tick();assert.equal(c.p.data.visible,false);assert.deepEqual(c.events,[true,false]);assert.equal(c.navigations.length,1);
});
test('关闭中重新打开、页面隐藏和组件销毁均取消过期回调',()=>{
 const c=component();c.p.open();c.p.close();c.p.open();c.tick();assert.equal(c.p.data.visible,true);
 c.p.openRoute({currentTarget:{dataset:{id:'gyr_002'}}});c.d.pageLifetimes.hide.call(c.p);c.tick();assert.equal(c.p.data.visible,false);assert.equal(c.navigations.length,0);
 c.p.open();c.p.close();c.d.lifetimes.detached.call(c.p);assert.equal(c.timers.size,0);
});

test('底栏切换复用已渲染内容，收藏、资料更新或新筛选才触发刷新',()=>{
 const {tabPanel,invalidatePanels}=require('../miniprogram/services/main-tabs');
 const previous=global.getApp;
 const app={globalData:{}};
 global.getApp=()=>app;
 try{
  let refreshes=0;
  const def=tabPanel({data:{},onShow(){refreshes++;delete app.globalData.pendingFilter;}},'pendingFilter');
  const panel={...def.methods};def.lifetimes.attached.call(panel);
  def.observers.active.call(panel,false);def.observers.active.call(panel,true);
  assert.equal(refreshes,1);
  invalidatePanels();def.observers.active.call(panel,true);assert.equal(refreshes,2);
  app.globalData.pendingFilter={theme:'夜景'};panel.activate(true);assert.equal(refreshes,3);
  panel.activate(true);assert.equal(refreshes,3);
 }finally{if(previous)global.getApp=previous;else delete global.getApp;}
});

test('仅更新浏览记录时，返回不重新绘制路线列表，足迹仍会刷新',()=>{
 const {tabPanel,invalidatePanels}=require('../miniprogram/services/main-tabs');
 const previous=global.getApp;
 global.getApp=()=>({globalData:{}});
 try{
  const panels=['pendingFilter','pendingMineTab'].map(key=>{
   const def=tabPanel({data:{},onShow(){this.calls++;}},key);
   const p={...def.methods,calls:0};
   def.lifetimes.attached.call(p);
   return p;
  });
  invalidatePanels('journal');
  panels.forEach(p=>p.activate(true));
  assert.deepEqual(panels.map(p=>p.calls),[1,2]);
  invalidatePanels();
  panels.forEach(p=>p.activate(true));
  assert.deepEqual(panels.map(p=>p.calls),[2,3]);
 }finally{if(previous)global.getApp=previous;else delete global.getApp;}
});

test('自动登录校验成功后直接跳转，不短暂显示登录或账号管理按钮',async()=>{
 const file=path.join(__dirname,'../miniprogram/pages/login/login.js');
 let def,resolve,request;
 const account={current:()=>({}),verify:()=>new Promise(r=>{resolve=r;})};
 vm.runInNewContext(fs.readFileSync(file,'utf8'),{
  Page:v=>{def=v;},require:()=>account,wx:{reLaunch:o=>{request=o;}}
 });
 const p={...def,data:{...def.data},setData(patch){Object.assign(this.data,patch);}};
 const result=p.onLoad({});
 assert.equal(p.data.checking,true);
 assert.equal(p.data.ready,false);
 resolve({ok:true});await result;
 assert.equal(request.url,'/pages/home/home');
 assert.equal(p.data.ready,false);
 request.fail();
 assert.equal(p.data.ready,true);
 assert.equal(p.data.signed,true);
 assert.equal(p.data.checking,false);
});
