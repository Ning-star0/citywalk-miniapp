// C只负责地图实现，公共接口由E审核。当前仅生成DTO，不采集用户位置。
const catalog=require('./catalog');
const {validCoordinates}=require('../contracts/validate-catalog');

// 落图门槛：只有已核验且坐标合法的点位才生成marker。draft与缺坐标点位一律不落图，
// 由页面给占位说明，避免让用户误以为草案点位可前往。
const mappable=point=>!!point&&point.status==='verified'&&validCoordinates(point.coordinates);
// marker.id是本次视图内的数字ID，pointId才是业务ID；两者不得混用。
const toMarker=(point,index)=>({id:index,pointId:point.id,latitude:point.coordinates.latitude,
  longitude:point.coordinates.longitude,title:point.name,iconPath:'/assets/map-marker.png',width:26,height:34});
const centerOf=markers=>markers.length?{latitude:markers[0].latitude,longitude:markers[0].longitude}:null;
// 顺序示意线：仅表达点位先后顺序，不是步行路径。单独放在orderHint，
// 不写入polyline——polyline在契约里专指真实步行规划线路。
const orderHintOf=markers=>markers.length>1?{kind:'sequence-only',isWalkingRoute:false,
  points:markers.map(m=>({latitude:m.latitude,longitude:m.longitude}))}:null;

function routeView(id) {
  const route=catalog.detail(id);
  if(!route)return {ok:false,code:'INVALID_ROUTE',message:'路线不存在'};
  const stops=route.stops.filter(s=>mappable(s.point));
  const markers=stops.map((s,index)=>toMarker(s.point,index));
  return {ok:true,code:'OK',data:{routeId:id,name:route.name,markers,center:centerOf(markers),polyline:[],routePlanningImplemented:false,orderHint:orderHintOf(markers)}};
}

// 全量点视图：跨路线去重后落图，供地图页在无routeId时展示全城已核验点位。
function allPointsView() {
  const seen=new Set(),markers=[];
  catalog.snapshot().points.forEach(point=>{
    if(!mappable(point)||seen.has(point.id))return;
    seen.add(point.id);markers.push(toMarker(point,markers.length));
  });
  return {ok:true,code:'OK',data:{routeId:null,name:'全城已核验点位',markers,center:centerOf(markers),polyline:[],routePlanningImplemented:false,orderHint:null}};
}

// marker详情：按pointId取业务数据，供标记点击与列表联动共用同一份来源。
function pointDetail(pointId) {
  const point=catalog.pointById[pointId];
  if(!point)return {ok:false,code:'INVALID_POINT',message:'点位不存在或已下架'};
  return {ok:true,code:'OK',data:{pointId:point.id,name:point.name,category:point.category,address:point.address,
    description:point.description,notice:point.notice,status:point.status,
    coordinates:mappable(point)?{latitude:point.coordinates.latitude,longitude:point.coordinates.longitude}:null}};
}

// 地铁站反查：复用catalog.list({metroStation})，不另写筛选逻辑。
// 站名只是接驳描述的文本，契约禁止把出口当作坐标，因此这里只返回路线，不生成站点marker。
// 默认只列已核验路线；includeDrafts为true时才带上草案，由调用方显式声明。
function routesByMetro(station, {includeDrafts=false}={}) {
  const name=String(station||'').trim();
  if(!name||name==='全部')return {ok:false,code:'INVALID_DATA',message:'请选择要反查的地铁站'};
  const routes=catalog.list({metroStation:name,includeDrafts}).map(r=>({routeId:r.id,name:r.name,status:r.status,
    metroStation:r.metroStation,totalMinutes:r.totalMinutes,distanceKm:r.distanceKm}));
  return {ok:true,code:'OK',data:{station:name,routes,includeDrafts}};
}

function openPoint(id) {
  const point=catalog.pointById[id];
  if(!mappable(point))return Promise.resolve({ok:false,code:'INVALID_POINT',message:'点位或坐标尚未核验，暂不导航'});
  // TEAM-TODO MAP-IMPL：接入wx.openLocation，只在成功回调后返回ok:true。
  return Promise.resolve({ok:false,code:'NOT_IMPLEMENTED',message:'地图导航待实现'});
}
module.exports={routeView,allPointsView,pointDetail,routesByMetro,openPoint};
