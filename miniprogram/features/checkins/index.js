// 打卡保存在本机；photoIds仅引用受设备凭证保护的服务器照片。
const repo=require('../../services/catalog'),store=require('../../services/local-list');
const KEYS=require('../../contracts/constants').STORAGE,KEY=KEYS.checkins;
const photoId=id=>typeof id==='string'&&/^photo_[0-9a-f]{32}$/.test(id);
const keyOf=(routeId,pointId)=>'checkin:'+routeId+':'+(pointId||'route');
const valid=r=>r&&/^gyr_[0-9]{3,6}$/.test(r.routeId)&&
 (r.pointId===null||/^gyp_[0-9]{3,6}$/.test(r.pointId))&&r.id===keyOf(r.routeId,r.pointId)&&
 typeof r.createdAt==='string'&&Number.isFinite(Date.parse(r.createdAt))&&
 (r.photoIds===undefined||(Array.isArray(r.photoIds)&&r.photoIds.length<=3&&r.photoIds.every(photoId)&&new Set(r.photoIds).size===r.photoIds.length));
function garbage(){return store.read(KEYS.photoGarbage,photoId,'待清理照片');}
function queue(ids){
 if(ids.length)store.write(KEYS.photoGarbage,[...new Set([...garbage(),...ids])],'照片删除任务');
}
function list(){
 const records=store.read(KEY,valid,'打卡记录');
 if(new Set(records.map(r=>r.id)).size!==records.length)throw store.error('打卡记录重复，已保留原记录');
 return records;
}
function toggle({routeId,pointId=null}={}){
 const route=repo.detail(routeId);
 if(!route)return {ok:false,code:'INVALID_ROUTE',message:'路线不存在或已下架'};
 if(pointId!==null&&!route.stops.some(s=>s.pointId===pointId))return {ok:false,code:'INVALID_POINT',message:'点位不属于这条路线'};
 try{
  const records=list(),id=keyOf(routeId,pointId),previous=records.find(r=>r.id===id);
  const record={id,routeId,pointId,createdAt:new Date().toISOString()};
  const next=previous?records.filter(r=>r.id!==id):[record,...records];
  if(previous)queue(previous.photoIds||[]);
  store.write(KEY,next,'打卡记录');
  return {ok:true,code:'OK',message:previous?'已取消打卡':'已记录打卡',data:{checked:!previous,record:previous||record}};
 }catch(e){return {ok:false,code:'STORAGE_ERROR',message:e.message};}
}
function progress(routeId){
 const route=repo.detail(routeId);
 if(!route)return {ok:false,code:'INVALID_ROUTE',message:'路线不存在或已下架'};
 try{
  const ids=new Set(list().filter(r=>r.routeId===routeId&&r.pointId!==null).map(r=>r.pointId));
  const completed=route.stops.filter(s=>ids.has(s.pointId)).length;
  return {ok:true,code:'OK',message:'',data:{completed,total:route.stops.length,pointIds:[...ids]}};
 }catch(e){return {ok:false,code:'STORAGE_ERROR',message:e.message};}
}
function attachPhoto({routeId,pointId,photoId:pid}={}){
 const route=repo.detail(routeId);
 if(!route)return {ok:false,code:'INVALID_ROUTE',message:'路线不存在或已下架'};
 if(!route.stops.some(s=>s.pointId===pointId)||!photoId(pid))return {ok:false,code:'INVALID_POINT',message:'照片或点位编号无效'};
 try{
  const records=list(),id=keyOf(routeId,pointId),previous=records.find(r=>r.id===id);
  const record=previous||{id,routeId,pointId,createdAt:new Date().toISOString()};
  const ids=record.photoIds||[];
  if(ids.length>=3&&!ids.includes(pid))return {ok:false,code:'PHOTO_LIMIT',message:'每个点位最多保存3张照片'};
  record.photoIds=[...new Set([...ids,pid])];
  store.write(KEY,previous?records:[record,...records],'打卡照片记录');
  return {ok:true,code:'OK',message:'照片已上传并记录打卡',data:{record}};
 }catch(e){return {ok:false,code:'STORAGE_ERROR',message:e.message};}
}
function removePhoto({routeId,pointId,photoId:pid}={}){
 try{
  const records=list(),record=records.find(r=>r.id===keyOf(routeId,pointId));
  if(!record||!(record.photoIds||[]).includes(pid))return {ok:false,code:'NOT_FOUND',message:'照片记录不存在'};
  queue([pid]);
  record.photoIds=record.photoIds.filter(id=>id!==pid);
  store.write(KEY,records,'打卡照片记录');
  return {ok:true,code:'OK',message:'照片已从记录移除'};
 }catch(e){return {ok:false,code:'STORAGE_ERROR',message:e.message};}
}
module.exports={implemented:true,list,toggle,progress,attachPhoto,removePhoto,garbage,photoId};
