// Deterministic serialized view updates for the same bundled catalogue and actions.
// This measures controller payload size, not network traffic, frame rate or physical-device latency.
const path=require('node:path'),root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const state=new Map(),app={globalData:{}},rows=[];
global.wx={getStorageSync:k=>state.get(k)||'',setStorageSync:(k,v)=>state.set(k,v),showToast(){}};
function apply(obj,patch){for(const [key,v] of Object.entries(patch)){
 const parts=key.replace(/\[(\d+)\]/g,'.$1').split('.');let parent=obj;
 for(const k of parts.slice(0,-1))parent=parent[k];parent[parts.at(-1)]=v;
}}
function load(name){let d;if(name==='map'){global.Page=def=>{d=def};require(path.join(root,'miniprogram/pages/map/map'));}
 else d=require(path.join(root,'miniprogram/components/main-'+name+'/controller'))(wx,()=>app);
 return {...d,data:structuredClone(d.data),setData(p,cb){rows.push(Buffer.byteLength(JSON.stringify(p)));apply(this.data,p);if(cb)cb();}};}
function measure(fn){rows.length=0;fn();return {updates:rows.length,bytes:rows.reduce((s,n)=>s+n,0)};}
const h=load('home'),r=load('routes'),m=load('map');const metrics={};
metrics.home=measure(()=>{h.onLoad();h.onShow();});
metrics.routes=measure(()=>r.onShow());
metrics.theme=measure(()=>r.filter({currentTarget:{dataset:{key:'theme',value:'夜景'}}}));
metrics.favorite=measure(()=>r.favorite({detail:{id:r.data.results[0].id}}));
m.onLoad({id:'gyr_001'});metrics.mapStop=measure(()=>m.select(m.data.stops[1].pointId));
metrics.mapNext=measure(()=>m.nextLeg());console.log(JSON.stringify(metrics,null,2));
