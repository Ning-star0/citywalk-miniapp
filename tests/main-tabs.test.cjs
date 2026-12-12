const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {mainPage} = require('../miniprogram/services/main-tabs');

function page(tab) {
  const p = mainPage(tab);
  p.selectComponent = () => null;
  p.setData = patch => Object.assign(p.data,patch);
  return p;
}

function gesture(width=390,index=0,origin=index) {
  const ctx = {module:{exports:{}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../miniprogram/services/tab-indicator.wxs'),'utf8'),ctx);
  const state={}, styles={}, actions=[];
  let reads=0;
  const owner={
    getState:()=>state,
    selectComponent:sel=>({
      getBoundingClientRect:()=>{reads++;return {width,left:-origin*width};},
      setStyle:style=>{styles[sel]=style;}
    }),
    callMethod(name,payload){assert.equal(name,'commitSwipe');actions.push({...payload});}
  };
  const event=(type,x,y=0,time=0,count=1)=>ctx.module.exports[type]({
    timeStamp:time,currentTarget:{dataset:{current:index,serial:3}},
    touches:Array.from({length:count},()=>({clientX:x,clientY:y}))
  },owner);
  function check(pos,dragging=true) {
    for(const [selector,sign] of [['.main-tabs__track',-1],['.main-tabs__indicator',1]]) {
      const style=styles[selector];
      const progress=Number(style.transform.match(/translate3d\(([-.0-9]+)%/)[1])/100;
      assert.ok(Math.abs(progress*sign-pos)<1e-6,selector+' '+progress+' vs '+pos);
      assert.equal(style.transition,dragging?'none':'');
    }
  }
  event('start',width/2);
  return {event,check,actions,reads:()=>reads,sync:(to)=>ctx.module.exports.sync([4,to],[3,index],owner)};
}

test('三种入口一致，旧手势、无效目标和来自其他页的结束事件不能覆盖点击',()=>{
  const p=page('mine');
  assert.equal(p.data.current,2);
  assert.deepEqual(p.data.tabs.map(t=>t.id),['home','routes','mine']);
  p.commitSwipe({from:2,to:0,serial:0});
  p.commitSwipe({from:2,to:3,serial:0});
  p.commitSwipe({from:1,to:0,serial:0});
  assert.equal(p.data.serial,0);
  p.commitSwipe({from:2,to:1,serial:0});
  p.showMainTab('home');
  p.commitSwipe({from:0,to:1,serial:0});
  assert.equal(p.data.current,0);
  p.showMainTab('mine');
  assert.equal(p.data.across,true);
  p.commitSwipe({from:2,to:0,serial:3});
  assert.equal(p.data.current,0);
  p.showMainTab('routes');
  assert.equal(p.data.across,false);
});

test('底线跟随实际位移，反向滑动不重复读取布局，松手只提交一次',()=>{
  for(const width of [320,390,768]){
    const g=gesture(width,1);
    for(const dx of [-.45,-.3,.1,.4]) {
      g.event('move',width*(.5+dx));
      g.check(1-dx);
    }
    assert.equal(g.reads(),1);
    g.event('end',0,0,510);g.event('end');
    g.check(0,false);
    assert.deepEqual(g.actions,[{from:1,to:0,serial:3}]);
  }
});

test('首尾没有额外位移，轻拖回到原位，快速短滑可以翻页',()=>{
  for (const [index,x,ms,stop] of [[0,290,80,0],[2,45,80,2],[0,163,400,0],[0,155,70,1]]) {
    const g=gesture(390,index);
    g.event('move',x);
    if((index===0 && x>195)||index===2) g.check(index);
    g.event('end',x,0,ms);g.check(stop,false);
    assert.equal(g.actions.length,Number(stop!==index));
  }
});

test('垂直滚动、取消、多指与中途点击均不产生多余翻页',()=>{
  const vertical=gesture();
  vertical.event('move',190,42);vertical.event('move',5,44);vertical.event('end');
  assert.equal(vertical.reads(),0);
  for (const reason of ['cancel','multi','tap']) {
    const g=gesture();g.event('move',50);
    if (reason==='tap') g.sync(2);
    else if (reason==='multi') g.event('move',40,0,25,2);
    else g.event('cancel');
    g.event('move',10);g.event('end');
    g.check(reason==='tap'?2:0,false);
    assert.deepEqual(g.actions,[]);
  }
});

test('点路线后在过渡中接着左滑，以可见位置为准，不多走到我的',()=>{
  const g=gesture(400,1,.35);
  g.event('move',80);g.check(.65);
  g.event('end',80,0,310);g.check(1,false);
  assert.deepEqual(g.actions,[]);
  const reverse=gesture(400,1,.65);
  reverse.event('move',315);reverse.event('end',315,0,220);
  reverse.check(0,false);
  assert.equal(reverse.actions[0].to,0);
});

test('三页保持挂载，底栏与内容共享过渡曲线，支持减少动效',()=>{
  const pages=path.join(__dirname,'../miniprogram/pages');
  const common=fs.readFileSync(path.join(pages,'home/main-tabs.wxml'),'utf8');
  const css=fs.readFileSync(path.join(pages,'home/main-tabs.wxss'),'utf8');
  assert.doesNotMatch(common,/<swiper|onSwiperChange/);
  assert.match(common,/bindtouchcancel="{{indicator.cancel}}"/);
  assert.match(common,/change:prop="{{indicator.sync}}"/);
  assert.match(css,/\.main-tabs__track,\.main-tabs__indicator\{[^}]*transition:transform/);
  assert.match(css,/prefers-reduced-motion/);
  for(const name of ['home','mine','routes']){
    assert.ok(common.includes('<main-'+name+' '));
    const text=fs.readFileSync(path.join(pages,name,name+'.wxml'),'utf8');
    assert.match(text,/module="indicator".*tab-indicator.wxs/);assert.match(text,/main-tabs.wxml/);
  }
});
