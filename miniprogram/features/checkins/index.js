// 本机打卡记录。照片上传另行接入，不把本地记录冒充服务器上传。
const repo=require('../../services/catalog'),store=require('../../services/local-list');
const KEY=require('../../contracts/constants').STORAGE.checkins;
const keyOf=(routeId,pointId)=>'checkin:'+routeId+':'+(pointId||'route');
const valid=r=>r&&/^gyr_[0-9]{3,6}$/.test(r.routeId)&&
 (r.pointId===null||/^gyp_[0-9]{3,6}$/.test(r.pointId))&&r.id===keyOf(r.routeId,r.pointId)&&
 typeof r.createdAt==='string'&&Number.isFinite(Date.parse(r.createdAt));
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
module.exports={implemented:true,list,toggle,progress};
