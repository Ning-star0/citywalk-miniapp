// C维护地图接口；实际导航由A协调认领。当前仅生成DTO，不采集用户位置。
const catalog=require('./catalog');
const {validCoordinates}=require('../contracts/validate-catalog');
function routeView(id) {
  const route=catalog.detail(id);
  if(!route)return {ok:false,code:'INVALID_ROUTE',message:'路线不存在'};
  const stops=route.stops.filter(s=>s.point.status==='verified'&&validCoordinates(s.point.coordinates));
  const markers=stops.map((s,index)=>({id:index,pointId:s.point.id,latitude:s.point.coordinates.latitude,longitude:s.point.coordinates.longitude,title:s.point.name,iconPath:'/assets/map-marker.png',width:26,height:34}));
  return {ok:true,code:'OK',data:{routeId:id,name:route.name,markers,center:markers.length?{latitude:markers[0].latitude,longitude:markers[0].longitude}:null,polyline:[],routePlanningImplemented:false}};
}
function openPoint(id) {
  const point=catalog.pointById[id];
  if(!point||point.status!=='verified'||!validCoordinates(point.coordinates))return Promise.resolve({ok:false,code:'INVALID_POINT',message:'点位或坐标尚未核验，暂不导航'});
  // TEAM-TODO MAP-IMPL：接入wx.openLocation，只在成功回调后返回ok:true。
  return Promise.resolve({ok:false,code:'NOT_IMPLEMENTED',message:'地图导航待实现'});
}
module.exports={routeView,openPoint};
