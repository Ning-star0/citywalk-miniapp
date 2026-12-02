// C维护公共数据入口。页面只能读取返回副本，不得写共享数据。
const seed = require('../data/catalog');
const { validate } = require('../contracts/validate-catalog');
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
function list({keyword='',district='全部',metroStation='全部',theme='全部',maxMinutes=0,includeDrafts=false}={}) {
  const q = String(keyword).trim().toLowerCase(), limit = Number(maxMinutes);
  return copy(state.routes.filter(r => (includeDrafts || r.status === 'verified') &&
    (district === '全部' || r.district === district) && (metroStation === '全部' || r.metroStation === metroStation) &&
    (theme === '全部' || r.tags.includes(theme)) && (!Number.isFinite(limit) || limit <= 0 || r.totalMinutes <= limit) &&
    (!q || [r.name,r.summary,r.district,r.metroStation,...r.tags,...r.stops.map(s => pointById[s.pointId].name)].join(' ').toLowerCase().includes(q))));
}
function detail(id) {
  const r = routeById[id];
  return r ? copy({...r,stops:r.stops.map(s => ({...s,point:pointById[s.pointId]}))}) : null;
}
function facets({includeDrafts=false}={}) {
  const routes=list({includeDrafts});
  return {districts:['全部',...new Set(routes.map(r=>r.district))],metros:['全部',...new Set(routes.map(r=>r.metroStation))],
    themes:['全部',...new Set(routes.reduce((tags,r)=>tags.concat(r.tags),[]))]};
}
const initial=replace(seed); if(!initial.ok)throw Error(initial.message);
module.exports={list,detail,facets,replace,snapshot:()=>copy(state),
  metadata:()=>({city:state.city,datasetVersion:state.datasetVersion,routeCount:state.routes.length,pointCount:state.points.length}),
  get catalog(){return copy(state);},get pointById(){return copy(pointById);}
};
