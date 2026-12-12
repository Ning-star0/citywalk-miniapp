const {test, beforeEach, afterEach} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createRequire} = require('node:module');
const apply = require('./view-patch.cjs');
const repo = require('../miniprogram/services/catalog');
const route = repo.list({includeDrafts:true})[0];
const pointId = route.stops[0].pointId;
const tap = id => ({currentTarget:{dataset:{id}}});
const previousWx = global.wx;
let wx;
beforeEach(() => {
  const memory = new Map();
  wx = global.wx = {
    getStorageSync:key => memory.get(key) || '',
    setStorageSync:(key, value) => memory.set(key, value),
    showToast(){}
  };
});
afterEach(() => {
  if (previousWx) global.wx = previousWx;
  else delete global.wx;
});
function page(name, mocks = {}) {
  const filename = path.join(__dirname, '../miniprogram/pages', name, name + '.js');
  const load = createRequire(filename);
  let definition;
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    require:key => mocks[key] || load(key), wx, Page:def => { definition = def; }
  }, {filename});
  return {
    ...definition, data:structuredClone(definition.data), frames:[],
    setData(patch, done) {
      this.frames.push(patch);
      apply(this.data, patch);
      done?.();
    }
  };
}

test('详情连按只打开一个页面，返回后之前的完成事件不会解锁新的操作', () => {
  const requests = [];
  wx.navigateTo = request => requests.push(request);
  const p = page('detail');
  p.onLoad({id:route.id}); p.onShow();
  assert.equal(p.frames.length, 1);
  p.map(); p.checkin();
  assert.equal(requests.length, 1);
  p.onHide(); requests[0].complete(); p.map();
  assert.equal(requests.length, 1);
  p.frames = [];
  p.onShow();
  assert.equal(p.frames.length, 0);
  p.checkin(); requests[0].complete(); p.map();
  assert.equal(requests.length, 2);
  requests[1].fail(); p.map();
  assert.equal(requests.length, 3);
});

test('只提交变化的打卡项和进度，查看图片后返回不重建列表', () => {
  const p = page('checkins');
  p.onLoad({id:route.id}); p.onShow();
  const firstTasks = p.data.tasks;
  p.frames = [];
  p.record(tap(pointId));
  assert.equal(p.frames.length, 1);
  assert.equal(p.frames[0]['tasks[0].completed'], true);
  assert.equal(p.frames[0].progress.completed, 1);
  assert.ok(!('tasks' in p.frames[0]) && !('cover' in p.frames[0]));
  p.onHide(); p.frames = []; p.onShow();
  assert.equal(p.data.tasks, firstTasks);
  assert.equal(p.frames.length, 0);
});

test('旧照片清理和卸载后的上传回调不覆盖较新的操作', async () => {
  let finishUpload, finishCleanup;
  const photos = {
    upload:() => new Promise(resolve => { finishUpload = resolve; }),
    drainGarbage:() => new Promise(resolve => { finishCleanup = resolve; })
  };
  const p = page('checkins', {'../../features/photos/index.js':photos});
  p.onLoad({id:route.id});
  const cleanup = p.cleanup();
  const action = p.upload(tap(pointId));
  p.frames = [];
  finishCleanup({ok:false, message:'旧清理失败'});
  await cleanup;
  assert.equal(p.frames.length, 0);
  p.onUnload();
  finishUpload({ok:false, message:'页面已卸载'});
  await action;
  assert.equal(p.frames.length, 0);
});

test('地图单次首绘，连选站点只滚到最后一次，离开后不再执行滚动', () => {
  const p = page('map'), callbacks = [], scrolls = [];
  wx.pageScrollTo = args => scrolls.push(args);
  p.onLoad({id:route.id});
  assert.equal(p.frames.length, 1);
  const set = p.setData.bind(p);
  p.setData = (patch, done) => {set(patch); if (done) callbacks.push(done);};
  p.onStopTap(tap(pointId)); p.onStopTap(tap(route.stops[1].pointId));
  callbacks.shift()(); callbacks.shift()();
  assert.equal(scrolls.length, 1);
  p.onStopTap(tap(pointId)); p.onHide();
  callbacks.shift()();
  assert.equal(scrolls.length, 1);
});

test('登录校验期间点先逛逛，跳转失败后过期校验不会再次跳转', async () => {
  let resolveVerify;
  const attempts = [];
  wx.reLaunch = request => attempts.push(request);
  const account = {
    current:() => ({}), rememberGuest(){},
    verify:() => new Promise(resolve => {resolveVerify = resolve;})
  };
  const p = page('login', {'../../services/account':account});
  const verifying = p.onLoad({});
  p.browse(); p.browse();
  assert.equal(attempts.length, 1);
  attempts[0].fail();
  resolveVerify({ok:true});
  await verifying;
  assert.equal(p.data.ready, true);
  assert.equal(p.data.checking, false);
  assert.equal(attempts.length, 1);
});
