// C提供地图基础，E负责集成；仅展示有合法坐标的线上核对点，不采集用户位置。
const catalog = require('./catalog');
const { validCoordinates } = require('../contracts/validate-catalog');
const mappable = point => !!point && point.status === 'verified' && validCoordinates(point.coordinates);
const centerOf = markers => markers.length ? { latitude: markers[0].latitude, longitude: markers[0].longitude } : null;
const positions = markers => markers.map(({ latitude, longitude }) => ({ latitude, longitude }));
const orderHintOf = markers => markers.length > 1 ? { kind: 'sequence-only', isWalkingRoute: false, points: positions(markers) } : null;
function toMarker(point, index, stop, total) {
  const marker = { id: index, pointId: point.id, latitude: point.coordinates.latitude,
    longitude: point.coordinates.longitude, title: point.name, iconPath: '/assets/map-marker.png', width: 26, height: 34 };
  if (stop) {
    marker.order = stop.order;
    marker.isStart = stop.order === 1;
    marker.isEnd = stop.order === total;
    const role = marker.isStart ? '起点' : marker.isEnd ? '终点' : '';
    marker.title = stop.order + ' · ' + (role ? role + ' · ' : '') + point.name;
    marker.callout = { content: stop.order + (role ? ' · ' + role : ''), color: '#ffffff', bgColor: '#176c5a',
      fontSize: 11, borderRadius: 5, padding: 5, display: 'ALWAYS' };
  }
  return marker;
}
function routeView(id) {
  const route = catalog.detail(id);
  if (!route) return { ok: false, code: 'INVALID_ROUTE', message: '路线不存在' };
  const markers = route.stops.filter(s => mappable(s.point)).map((s, index) => toMarker(s.point, index, s, route.stops.length));
  for (const marker of markers) {
    const close = markers.find(other => other.order < marker.order &&
      Math.abs(other.latitude - marker.latitude) < .0004 && Math.abs(other.longitude - marker.longitude) < .0004);
    if (close) {
      close.callout.anchorX = -14;
      marker.callout.anchorX = 14;
      marker.callout.anchorY = -18;
    }
  }
  return { ok: true, code: 'OK', data: { routeId: id, name: route.name, markers, center: centerOf(markers),
    includePoints: positions(markers), totalCount: route.stops.length, mappedCount: markers.length,
    unmappedCount: route.stops.length - markers.length, orderHint: orderHintOf(markers), polyline: [], routePlanningImplemented: false } };
}
function allPointsView() {
  const points = catalog.snapshot().points, markers = points.filter(mappable).map((point, index) => toMarker(point, index));
  return { ok: true, code: 'OK', data: { routeId: null, name: '全城线上资料点位', markers, center: centerOf(markers),
    includePoints: positions(markers), totalCount: points.length, mappedCount: markers.length,
    unmappedCount: points.length - markers.length, orderHint: null, polyline: [], routePlanningImplemented: false } };
}
function pointDetail(pointId) {
  const point = catalog.pointById[pointId];
  if (!point) return { ok: false, code: 'INVALID_POINT', message: '点位不存在或已下架' };
  return { ok: true, code: 'OK', data: { pointId: point.id, name: point.name, category: point.category, address: point.address,
    description: point.description, notice: point.notice, status: point.status,
    coordinates: mappable(point) ? { latitude: point.coordinates.latitude, longitude: point.coordinates.longitude } : null } };
}
function routesByMetro(station, {includeDrafts=false}={}) {
  const name=String(station||'').trim();
  if(!name||name==='全部')return {ok:false,code:'INVALID_DATA',message:'请选择要反查的地铁站'};
  const routes=catalog.list({metroStation:name,includeDrafts}).map(r=>({routeId:r.id,name:r.name,status:r.status,
    metroStation:r.metroStation,totalMinutes:r.totalMinutes,distanceKm:r.distanceKm}));
  return {ok:true,code:'OK',data:{station:name,routes,includeDrafts}};
}

function openPoint(id) {
 const point = catalog.pointById[id];
 if (!mappable(point)) return Promise.resolve({ok:false,code:'INVALID_POINT',message:'点位或坐标尚未核对，暂不能打开导航'});
 if (typeof wx === 'undefined' || typeof wx.openLocation !== 'function') return Promise.resolve({ok:false,code:'NOT_SUPPORTED',message:'请在微信中打开地点与路线规划'});
 return new Promise(resolve=>{
  try {
   wx.openLocation({latitude:point.coordinates.latitude,longitude:point.coordinates.longitude,name:point.name,address:point.address,scale:18,
    success:()=>resolve({ok:true,code:'OK',message:'已打开微信地图，可选择路线与步行方式',data:{pointId:point.id,opened:true}}),
    fail:()=>resolve({ok:false,code:'MAP_OPEN_FAILED',message:'地图未能打开，请稍后重试'})});
  } catch (_) { resolve({ok:false,code:'MAP_OPEN_FAILED',message:'当前环境无法打开微信地图'}); }
 });
}
// A walking leg is an itinerary step. The native map computes directions from
// the phone's current position after the user opens the destination.
function walkingLeg(stops, index) {
  const stop = stops[index];
  if (!stop) return null;
  const previous = stops[index - 1];
  return {
    order: stop.order,
    pointId: stop.pointId,
    destination: stop.point.name,
    origin: previous ? previous.order + ' · ' + previous.point.name : '当前位置',
    available: mappable(stop.point),
    last: index === stops.length - 1
  };
}
module.exports = { routeView, allPointsView, pointDetail, routesByMetro, openPoint, walkingLeg };
