// E实现业务；C维护接口。stub不写缓存、不伪造成功。
function list(){return [];}
function toggle({routeId,pointId=null}={}) {
  // TEAM-TODO E02：校验ID、持久化、重复操作、取消、时间记录与写入失败处理。
  return {ok:false,code:'NOT_IMPLEMENTED',message:'打卡模块待实现'};
}
module.exports={implemented:false,list,toggle};
