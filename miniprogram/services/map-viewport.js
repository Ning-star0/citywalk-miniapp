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
module.exports={viewportPoints};
