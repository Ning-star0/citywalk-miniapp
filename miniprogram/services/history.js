const repo=require('./catalog'),store=require('./local-list');
const KEY=require('../contracts/constants').STORAGE.history;
const valid=r=>r&&/^gyr_[0-9]{3,6}$/.test(r.routeId)&&typeof r.viewedAt==='string'&&Number.isFinite(Date.parse(r.viewedAt));
function list(){return store.read(KEY,valid,'浏览历史');}
function record(routeId){
 if(!repo.detail(routeId))return {ok:false,code:'INVALID_ROUTE',message:'路线不存在或已下架'};
 try{
  const next=[{routeId,viewedAt:new Date().toISOString()},...list().filter(r=>r.routeId!==routeId)].slice(0,50);
  store.write(KEY,next,'浏览历史');return {ok:true,code:'OK',message:''};
 }catch(e){return {ok:false,code:'STORAGE_ERROR',message:e.message};}
}
module.exports={list,record};
