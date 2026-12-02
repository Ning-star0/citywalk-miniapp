// E维护公共数据入口。页面只能读取返回副本，不得写共享数据。
const seed = require('../data/catalog');
const { validate } = require('../contracts/validate-catalog');
const { DIFFICULTIES } = require('../contracts/constants');
const copy = value => JSON.parse(JSON.stringify(value));
let state, pointById, routeById;
function replace(data) {
  const result = validate(data);
  if (!result.ok) return result;
  const next = copy(data), nextPoints = Object.create(null), nextRoutes = Object.create(null);
  next.points.forEach(p => { nextPoints[p.id] = p; });
  next.routes.forEach(r => { nextRoutes[r.id] = r; });
  state = next; pointById = nextPoints; routeById = nextRoutes;
  return {ok:true,code:'OK',message:'索引已更新'};
}
const themes = r => r.profile && r.profile.themes.length ? r.profile.themes : r.tags;
const businessDistrict = r => (r.profile && r.profile.businessDistrict) || r.district;
function list({keyword='',district='全部',area='全部',businessDistrict:business='全部',metroStation='全部',theme='全部',maxMinutes=0,sortBy='',includeDrafts=false}={}) {
  const q = String(keyword).trim().toLowerCase(), limit = Number(maxMinutes);
  const routes=state.routes.filter(r => (includeDrafts || r.status === 'verified') &&
    (district === '全部' || r.district === district) && (metroStation === '全部' || r.metroStation === metroStation) &&
    (area === '全部' || (r.profile && r.profile.area === area)) && (business === '全部' || businessDistrict(r) === business) &&
    (theme === '全部' || themes(r).includes(theme)) && (!Number.isFinite(limit) || limit <= 0 || r.totalMinutes <= limit) &&
    (!q || [r.name,r.summary,r.district,r.profile&&r.profile.area,businessDistrict(r),r.metroStation,...r.tags,...themes(r),...r.stops.map(s => pointById[s.pointId].name)].join(' ').toLowerCase().includes(q)));
  const rank={distance:r=>r.distanceKm,duration:r=>r.totalMinutes,difficulty:r=>{
    const i=DIFFICULTIES.indexOf(r.profile&&r.profile.difficulty);return i<0?Infinity:i;
  }}[sortBy];
  if(['distance','duration','difficulty'].includes(sortBy))routes.sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
  return copy(routes);
}
function detail(id) {
  const r = routeById[id];
  return r ? copy({...r,stops:r.stops.map(s => ({...s,point:pointById[s.pointId]}))}) : null;
}
function facets({includeDrafts=false}={}) {
  const routes=list({includeDrafts});
  return {districts:['全部',...new Set(routes.map(r=>r.district))],metros:['全部',...new Set(routes.map(r=>r.metroStation))],
    areas:['全部',...new Set(routes.map(r=>r.profile&&r.profile.area).filter(Boolean))],
    businessDistricts:['全部',...new Set(routes.map(businessDistrict))],
    themes:['全部',...new Set(routes.reduce((tags,r)=>tags.concat(themes(r)),[]))]};
}
const initial=replace(seed); if(!initial.ok)throw Error(initial.message);
module.exports={list,detail,facets,replace,snapshot:()=>copy(state),
  metadata:()=>({city:state.city,datasetVersion:state.datasetVersion,routeCount:state.routes.length,pointCount:state.points.length}),
  get catalog(){return copy(state);},get pointById(){return copy(pointById);}
};
