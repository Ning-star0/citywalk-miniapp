const { invalidatePanels } = require('./main-tabs');
// E维护公共数据入口。页面只能读取返回副本，不得写共享数据。
const seed = require('../data/catalog');
const { validate } = require('../contracts/validate-catalog');
const { DIFFICULTIES } = require('../contracts/constants');
const { parseAreas, matchArea, AREA_ORDER } = require('../contracts/areas');
const { expandKeyword } = require('../contracts/keywords');
const metros = require('../contracts/metros');
const copy = value => JSON.parse(JSON.stringify(value));
let state, pointById, routeById, searchById, facetCache, generation=0;
function replace(data) {
  const result = validate(data);
  if (!result.ok) return result;
  const next = copy(data), nextPoints = Object.create(null), nextRoutes = Object.create(null);
  next.points.forEach(p => { nextPoints[p.id] = p; });
  next.routes.forEach(r => { nextRoutes[r.id] = r; });
  state = next; pointById = nextPoints; routeById = nextRoutes;
  searchById = Object.fromEntries(next.routes.map(r => [r.id,haystack(r)]));
  facetCache = new Map(); generation++;
  invalidatePanels();
  return {ok:true,code:'OK',message:'索引已更新'};
}
const themes = r => r.profile && r.profile.themes.length ? r.profile.themes : r.tags;
const businessDistrict = r => (r.profile && r.profile.businessDistrict) || r.district;
// 检索文本一次拼好；点位名缺失时跳过，不让单条坏数据打断整次搜索。
const haystack = r => [r.name,r.summary,r.district,r.metroStation,r.profile&&r.profile.area,businessDistrict(r),
  ...r.tags,...themes(r),...r.stops.map(s => pointById[s.pointId] && pointById[s.pointId].name).filter(Boolean)].join(' ').toLowerCase();
// 片区去重后按 AREA_ORDER 排序，未登记的片区排在后面原样保留。
function areaKeys(routes) {
  const used = [];
  routes.forEach(r => parseAreas(r.profile && r.profile.area).forEach(a => { if (!used.includes(a)) used.push(a); }));
  return [...AREA_ORDER.filter(a => used.includes(a)), ...used.filter(a => !AREA_ORDER.includes(a))];
}
function list({keyword='',district='全部',area='全部',businessDistrict:business='全部',metroStation='全部',theme='全部',maxMinutes=0,sortBy='',includeDrafts=false}={}) {
  const kwGroup = expandKeyword(keyword), limit = Number(maxMinutes);
  const routes=state.routes.filter(r => (includeDrafts || r.status === 'verified') &&
    (district === '全部' || r.district === district) && metros.matches(r.metroStation,metroStation) &&
    matchArea(r.profile && r.profile.area, area) && (business === '全部' || businessDistrict(r) === business) &&
    (theme === '全部' || themes(r).includes(theme)) && (!Number.isFinite(limit) || limit <= 0 || r.totalMinutes <= limit) &&
    (!kwGroup.length || kwGroup.some(word => searchById[r.id].includes(word))));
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
  if(facetCache.has(includeDrafts))return copy(facetCache.get(includeDrafts));
  const routes=state.routes.filter(r=>includeDrafts || r.status==='verified');
  const result={districts:['全部',...new Set(routes.map(r=>r.district))],metros:['全部',...new Set(routes.flatMap(r=>metros.names(r.metroStation)))],
    areas:['全部',...areaKeys(routes)],
    businessDistricts:['全部',...new Set(routes.map(businessDistrict))],
    themes:['全部',...new Set(routes.reduce((tags,r)=>tags.concat(themes(r)),[]))]};
  facetCache.set(includeDrafts,result);return copy(result);
}
const initial=replace(seed); if(!initial.ok)throw Error(initial.message);
module.exports={list,detail,facets,generation:()=>generation,point:id=>pointById[id]?copy(pointById[id]):null,updatedAt:()=>state.updatedAt,replace,snapshot:()=>copy(state),
  metadata:()=>({city:state.city,datasetVersion:state.datasetVersion,routeCount:state.routes.length,pointCount:state.points.length}),
  get catalog(){return copy(state);},get pointById(){return copy(pointById);}
};
