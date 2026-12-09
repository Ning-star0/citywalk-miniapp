// Save only the target stop. Photos and check-ins have their own lifecycle.
const key = routeId => 'citywalk.walk.position.' + routeId;

function restore(routeId, stops) {
  if (!routeId || !stops.length) return 0;
  try {
    const saved = wx.getStorageSync(key(routeId));
    if (!saved || saved.sequence !== stops.map(stop => stop.pointId).join(',')) return 0;
    if (saved.finished === true) return stops.length;
    return Math.max(0, stops.findIndex(stop => stop.pointId === saved.pointId));
  } catch (_) {
    return 0;
  }
}

function save(routeId, stops, index) {
  try {
    wx.setStorageSync(key(routeId), {
      sequence: stops.map(stop => stop.pointId).join(','),
      finished: index === stops.length,
      pointId: stops[index]?.pointId || ''
    });
    return true;
  } catch (_) {
    return false;
  }
}

module.exports = { restore, save };
