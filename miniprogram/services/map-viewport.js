// Only camera bounds: these corners never become markers, stops or route geometry.
function viewportPoints(points) {
 const safe=(points||[]).filter(p=>p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180);
 if(safe.length<2)return safe.map(p=>({latitude:p.latitude,longitude:p.longitude}));
 const lat=safe.map(p=>p.latitude),lon=safe.map(p=>p.longitude);
 const south=Math.min(...lat),north=Math.max(...lat),west=Math.min(...lon),east=Math.max(...lon);
 const y=Math.max((north-south)*0.28,0.0008),x=Math.max((east-west)*0.28,0.0008);
 // Pins and their numbered callouts extend above the coordinates.
 return [{latitude:Math.max(-90,south-y),longitude:Math.max(-180,west-x)},
  {latitude:Math.min(90,north+y*1.75),longitude:Math.min(180,east+x)}];
}
// The native map fits include-points when created, but may apply the explicit
// scale last on later updates. Match both values to the same Web Mercator box.
function overviewFrame(bounds, fallback, windowInfo) {
 const frame = {center:fallback, scale:14};
 const {windowWidth:w, windowHeight:h} = windowInfo || {};
 if (!bounds || bounds.length !== 2 || !(w > 0 && h > 0)) return frame;
 const [sw, ne] = bounds;
 const project = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
 const south = project(sw.latitude), north = project(ne.latitude);
 const dx = (ne.longitude - sw.longitude) / 360, dy = (north - south) / (2 * Math.PI);
 if (!(dx > 0 && dy > 0 && Number.isFinite(dy))) return frame;
 // Matches .map-canvas-wrap: clamp(365rpx, 36vh, 630rpx).
 const height = Math.min(630 * w / 750, Math.max(365 * w / 750, h * .36));
 const zoom = Math.log2(Math.min(w / dx, height / dy) / 256);
 return {
  center: {
   latitude: (2 * Math.atan(Math.exp((south + north) / 2)) - Math.PI / 2) * 180 / Math.PI,
   longitude: (sw.longitude + ne.longitude) / 2
  },
  scale: Math.min(18, Math.max(3, Math.round(zoom * 100) / 100))
 };
}
module.exports={viewportPoints,overviewFrame};
