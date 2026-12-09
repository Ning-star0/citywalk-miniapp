const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {mainPage} = require('../miniprogram/services/main-tabs');

test('主导航保持发现、路线、我的顺序，触摸只提交实际落下的页签', () => {
  const p = mainPage('mine'), changes = [];
  p.setData = patch => { changes.push(patch.current); Object.assign(p.data, patch); };
  assert.equal(p.data.initialIndex, 2);
  assert.deepEqual(p.data.tabs.map(t => t.id), ['home', 'routes', 'mine']);
  const change = (current, source) => p.onSwiperChange({detail: {current, source}});
  change(2, 'touch'); change(1, 'touch'); change(0, 'touch');
  p.showMainTab('mine');
  change(0, ''); change(2, ''); change(-1, 'touch'); change(3, 'touch');
  assert.deepEqual(changes, [1, 0, 2]);
  assert.equal(p.data.current, 2);
});

test('短线按当前页面实际位移移动，支持中途反向、回弹、跨两页与首尾边界', () => {
  const ctx = {module:{exports:{}}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../miniprogram/services/tab-indicator.wxs'),'utf8'),ctx);
  const {track,finish} = ctx.module.exports;
  let width = 390, progress = 0, output;
  const owner = {selectComponent(s) {
    if (s === '.main-tabs__first') return {getBoundingClientRect:()=>({left:-width*progress,width})};
    if (s === '.main-tabs__indicator') return {setStyle:style => {output=style.transform;}};
  }};
  for (width of [320,390,768]) {
    for (progress of [2,1.75,1.25,1.5,2,2.1,2,1.25,0.5,0,-0.1]) {
      track({},owner);
      assert.equal(output,'translateX('+(Math.max(0,Math.min(2,progress))*100)+'%)');
    }
  }
  progress=1; finish({detail:{current:1}},owner);assert.equal(output,'translateX(100%)');
});

test('三种入口都加载同一个跟随手势的指示线及非循环分页模板', () => {
  const pages=path.join(__dirname,'../miniprogram/pages');
  const common=fs.readFileSync(path.join(pages,'home/main-tabs.wxml'),'utf8');
  assert.match(common,/circular="{{false}}"/);assert.doesNotMatch(common,/disable-touch="{{true}}"/);
  assert.match(common,/bindtransition="{{indicator.track}}"/);assert.match(common,/bindchange="onSwiperChange"/);
  for(const name of ['home','mine','routes']){
    const text=fs.readFileSync(path.join(pages,name,name+'.wxml'),'utf8');
    assert.match(text,/module="indicator".*tab-indicator.wxs/);assert.match(text,/main-tabs.wxml/);
  }
});
