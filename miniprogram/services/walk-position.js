// Save only the target stop. Photos and check-ins have their own lifecycle.
const key = routeId => 'citywalk.walk.position.' + routeId;

function read(routeId, stops) {
  if (!routeId || !stops.length) return null;
  try {
    const saved = wx.getStorageSync(key(routeId));
    if (!saved || saved.sequence !== stops.map(stop => stop.pointId).join(',')) return null;
    if (saved.finished === true) return stops.length;
    const index = stops.findIndex(stop => stop.pointId === saved.pointId);
    return index < 0 ? null : index;
  } catch (_) {
    return null;
  }
}

function restore(routeId, stops) { return read(routeId, stops) || 0; }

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

module.exports = { restore, read, save };
