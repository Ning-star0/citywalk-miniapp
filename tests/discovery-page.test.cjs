const {test,afterEach}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createRequire}=require('node:module');
const repo=require('../miniprogram/services/catalog'),fixture=require('./fixtures/catalog.json');
const dataset=repo.snapshot(),copy=v=>JSON.parse(JSON.stringify(v));
afterEach(()=>{repo.replace(dataset);delete global.wx;});
test('首页按操作定位，拒绝后可按点位名搜索，首页/列表及Tab计数一致',()=>{
 repo.replace(fixture);let calls=0;const app={globalData:{}};
 const wx={getLocation:o=>{calls++;o.fail({errMsg:'deny'});o.complete();}};global.wx=wx;
 function page(name){
  const file=path.join(__dirname,'../miniprogram/pages',name,name+'.js');let def;
  if (['home','routes','mine'].includes(name)) {
  def = require('../miniprogram/components/main-' + name + '/controller')(wx, () => app);
 } else {
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:createRequire(file),Page:d=>{def=d;},wx,getApp:()=>app});
 }
  const p={data:copy(def.data),setData(v){Object.assign(this.data,v);}};
  for(const[k,v]of Object.entries(def))if(typeof v==='function')p[k]=v.bind(p);
  return p;
 }
 const home=page('home');home.onLoad();home.onShow();home.onShow();assert.equal(calls,0);
 assert.ok(home.data.sections.every(s=>!s.title.includes('附近')));
 home.locate();assert.equal(calls,1);assert.equal(home.data.locating,false);assert.match(home.data.locationMessage,/仍可/);
 home.search({detail:{value:'甲秀楼'}});home.onUnload();home.refresh();
 const expected=repo.list({includeDrafts:true,keyword:'甲秀楼'}).map(r=>r.id);
 assert.ok(expected.length>0);assert.deepEqual(Array.from(home.data.results,r=>r.id),expected);assert.equal(home.data.areas[0].count,expected.length);
 const routes=page('routes');routes.onShow();routes.search({detail:{value:'甲秀楼'}});routes.onUnload();routes.refresh();
 assert.deepEqual(Array.from(routes.data.results,r=>r.id),expected);assert.equal(routes.data.areas[0].count,expected.length);
});
