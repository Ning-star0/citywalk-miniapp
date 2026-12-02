const { SCHEMA_VERSION, THEMES, DIFFICULTIES } = require('./constants');
const string = v => typeof v === 'string' && !!v.trim() && v.length <= 2000;
const minutes = v => Number.isInteger(v) && v >= 0 && v <= 1440;
const optionalText = v => v == null || string(v);
const texts = (v,max) => Array.isArray(v) && v.length <= max && v.every(string);
function validProfile(p,points,status) {
  if(p == null)return true;
  return typeof p === 'object' && !Array.isArray(p) &&
    ['area','businessDistrict','cover','bestTime'].every(k=>optionalText(p[k])) &&
    (p.difficulty == null || DIFFICULTIES.includes(p.difficulty)) &&
    texts(p.audiences,8) && texts(p.themes,6) && p.themes.every(t=>THEMES.includes(t)) &&
    new Set(p.themes).size === p.themes.length &&
    (p.startPointId == null || (!!points[p.startPointId] &&
      (status !== 'verified' || points[p.startPointId].status === 'verified')));
}
function isoDate(v) {
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
  const date=new Date(v+'T00:00:00Z');
  return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===v;
}
const sources = v => Array.isArray(v) && v.length <= 10 && v.every(s => s && string(s.title) && /^https?:\/\/[^/\s]+(?:\/\S*)?$/.test(s.url) && isoDate(s.checkedAt));
function validCoordinates(c) {
  return !!c && c.system === 'gcj02' && Number.isFinite(c.latitude) && c.latitude >= -90 && c.latitude <= 90 &&
    Number.isFinite(c.longitude) && c.longitude >= -180 && c.longitude <= 180;
}
function validate(data) {
  const fail = message => ({ok:false,code:'INVALID_DATA',message});
  if (!data || data.schemaVersion !== SCHEMA_VERSION || data.city !== '贵阳' || !string(data.datasetVersion) ||
      !isoDate(data.updatedAt)) return fail('数据版本或城市不符合契约');
  if (!Array.isArray(data.points) || !data.points.length || data.points.length > 500 ||
      !Array.isArray(data.routes) || !data.routes.length || data.routes.length > 200) return fail('数据数量不符合契约');
  const points = Object.create(null), ids = new Set();
  for (const p of data.points) {
    if (!p || !/^gyp_[0-9]{3,6}$/.test(p.id) || ids.has(p.id) || !['draft','verified'].includes(p.status) ||
        !['name','category','address','description','notice'].every(k => string(p[k])) ||
        !sources(p.sources) || (p.coordinates !== null && !validCoordinates(p.coordinates)) ||
        (p.photoTags !== undefined && !texts(p.photoTags,8))) return fail('点位字段或坐标不合法');
    if (p.status === 'verified' && (!p.sources.length || !validCoordinates(p.coordinates))) return fail('已核验点位缺少来源或坐标');
    ids.add(p.id); points[p.id] = p;
  }
  for (const r of data.routes) {
    if (!r || !/^gyr_[0-9]{3,6}$/.test(r.id) || ids.has(r.id) || !['draft','verified'].includes(r.status) ||
        !['name','district','metroStation','summary','notice'].every(k => string(r[k])) ||
        !Number.isFinite(r.distanceKm) || r.distanceKm <= 0 || r.distanceKm > 50 || r.distanceKind !== 'estimate' ||
        !Array.isArray(r.tags) || !r.tags.length || r.tags.length > 8 || !r.tags.every(string) ||
        !sources(r.sources) || !validProfile(r.profile,points,r.status) ||
        !Array.isArray(r.stops) || r.stops.length < 2 || r.stops.length > 20) return fail('路线字段不合法');
    const refs = new Set(); let walking = 0, staying = 0;
    for (let i = 0; i < r.stops.length; i++) {
      const s = r.stops[i];
      if (!s || s.order !== i+1 || !points[s.pointId] || refs.has(s.pointId) ||
          !minutes(s.stayMinutes) || !minutes(s.walkMinutesFromPrevious) || (!i && s.walkMinutesFromPrevious !== 0)) return fail('引用、站序或耗时错误');
      if (r.status === 'verified' && points[s.pointId].status !== 'verified') return fail('已核验路线不能引用草案点位');
      refs.add(s.pointId); walking += s.walkMinutesFromPrevious; staying += s.stayMinutes;
    }
    if (r.walkingMinutes !== walking || r.stayingMinutes !== staying || r.totalMinutes !== walking+staying ||
        walking+staying > 1440 || (r.status === 'verified' && !r.sources.length)) return fail('总耗时或来源错误');
    ids.add(r.id);
  }
  return {ok:true,code:'OK',message:'数据校验通过'};
}
module.exports = {validate,validCoordinates};
