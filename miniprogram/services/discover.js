// E维护：发现页与筛选页的展示层逻辑。全部为纯函数，不读写wx、不落盘，
// 便于单元测试；数据读取仍走services/catalog.js，本模块只做重组。
const {
  ALL,
  UNKNOWN,
  AREA_ORDER,
  AREA_CENTER,
  parseAreas,
  primaryArea,
  matchArea
} = require('../contracts/areas');
const { expandKeyword } = require('../contracts/keywords');

const NIGHT_FOOD_THEMES = ['夜景', '饮食'];

// profile.themes 优先，空数组才回退旧 tags（与catalog.list一致）
function themesOf(route) {
  const profile = route && route.profile;
  if (profile && Array.isArray(profile.themes) && profile.themes.length) return profile.themes;
  return (route && route.tags) || [];
}

// 预先拼好检索文本，之后只做一次 includes；已建过索引的不重复计算。
function buildIndex(routes) {
  return (routes || []).map(route => {
    if (route && route._searchText) return route;
    const areaText = parseAreas(route && route.profile && route.profile.area).join(' ');
    return Object.assign({}, route, {
      _searchText: [
        route.name,
        route.summary,
        route.district,
        route.metroStation,
        areaText,
        ...(route.tags || []),
        ...themesOf(route)
      ]
        .join(' ')
        .toLowerCase(),
      _themes: themesOf(route)
    });
  });
}

/**
 * 双重条件联动过滤：片区（硬条件）+ 关键词（软条件）
 * @param {Array}  list    已 buildIndex 的路线
 * @param {String} area    当前片区，'全部' 表示不限
 * @param {String} keyword 搜索词
 */
function filterRoutes({ list, area = ALL, keyword = '' } = {}) {
  const kwGroup = expandKeyword(keyword);
  return (list || []).filter(route => {
    // 先做片区全等比较（快），再做字符串 includes（慢），减少字符串比对次数
    if (!matchArea(route.profile && route.profile.area, area)) return false;
    if (!kwGroup.length) return true;
    const text = route._searchText || '';
    return kwGroup.some(word => text.includes(word));
  });
}

// 以片区为 key 的字典；用 AREA_ORDER 预置空数组，保证 key 顺序与 Tab 顺序稳定
function groupByArea(routes) {
  const dict = AREA_ORDER.reduce((acc, area) => {
    acc[area] = [];
    return acc;
  }, Object.create(null));
  dict[UNKNOWN] = [];
  (routes || []).forEach(route => {
    const areas = parseAreas(route.profile && route.profile.area);
    if (!areas.length) {
      dict[UNKNOWN].push(route);
      return;
    }
    areas.forEach(area => {
      if (!dict[area]) dict[area] = [];
      dict[area].push(route);
    });
  });
  return dict;
}

function countByArea(routes) {
  const dict = groupByArea(routes);
  return Object.keys(dict).reduce((acc, area) => {
    acc[area] = dict[area].length;
    return acc;
  }, Object.create(null));
}

// Tab 列表：6个固定片区 + 全部（+ 存在未归档数据时才出现未归档）
// 计数只跟关键词联动，不跟片区联动，否则选中一个片区后其他片区全变 0，像没数据。
function areaTabs(routes, { keyword = '', withUnknown = true } = {}) {
  const indexed = buildIndex(routes);
  const matched = filterRoutes({ list: indexed, area: ALL, keyword });
  const dict = groupByArea(matched);
  const tabs = [{ key: ALL, label: '全部', id: 'tab-0', count: matched.length }];
  AREA_ORDER.forEach((area, index) => {
    tabs.push({ key: area, label: area, id: 'tab-' + (index + 1), count: (dict[area] || []).length });
  });
  Object.keys(dict).filter(area => area !== UNKNOWN && !AREA_ORDER.includes(area)).forEach(area => {
    tabs.push({ key: area, label: area, id: 'tab-' + tabs.length, count: dict[area].length });
  });
  if (withUnknown && dict[UNKNOWN] && dict[UNKNOWN].length) {
    tabs.push({ key: UNKNOWN, label: UNKNOWN, id: 'tab-' + tabs.length, count: dict[UNKNOWN].length });
  }
  return tabs;
}

const RAD = deg => (deg * Math.PI) / 180;

// haversine，单位 km。坐标缺失时返回 null，不猜 0,0。
function distanceKm(a, b) {
  if (!a || !b) return null;
  const valid = p => Number.isFinite(p.longitude) && Math.abs(p.longitude) <= 180 && Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90;
  if (!valid(a) || !valid(b)) return null;
  const dLat = RAD(b.latitude - a.latitude);
  const dLng = RAD(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(RAD(a.latitude)) * Math.cos(RAD(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

// 离用户最近的片区；定位缺失返回 null，由页面降级，不伪造距离
function nearestArea(longitude, latitude, centers = AREA_CENTER) {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  let best = null;
  Object.keys(centers).forEach(area => {
    const km = distanceKm({ longitude, latitude }, centers[area]);
    if (km == null) return;
    if (!best || km < best.km) best = { area, km };
  });
  return best;
}

/**
 * 首页推荐分块。返回原始路线对象（卡片组件自己取片区/主题），跨块按 id 去重，
 * 避免「离我最近」命中老城核心时，第一块和第二块出现完全相同的卡片。
 */
function buildSections(routes, { nearest = null, limits = {} } = {}) {
  const indexed = buildIndex(routes);
  const dict = groupByArea(indexed);
  const cap = Object.assign({ nearest: 3, oldTown: 3, themed: 4 }, limits);
  const seen = Object.create(null);

  const take = (list, max) => {
    const out = [];
    for (let i = 0; i < list.length && out.length < max; i++) {
      const route = list[i];
      if (seen[route.id]) continue;
      seen[route.id] = true;
      out.push(route);
    }
    return out;
  };

  const nearArea = (nearest && nearest.area) || AREA_ORDER[0];
  const sections = [];

  const nearestList = take(dict[nearArea] || [], cap.nearest);
  if (nearestList.length) {
    sections.push({
      key: 'nearest',
      title: nearest && Number.isFinite(nearest.km) ? '附近片区 · 约' + nearest.km.toFixed(1) + 'km' : '片区探索',
      sub: nearArea + (nearest && Number.isFinite(nearest.km) ? ' · 距近似中心的直线估算' : ''),
      list: nearestList
    });
  }

  const oldTown = take(dict[AREA_ORDER[0]] || [], cap.oldTown);
  if (oldTown.length) {
    sections.push({ key: 'oldtown', title: '老城必逛', sub: AREA_ORDER[0], list: oldTown });
  }

  const themed = take(
    indexed.filter(route => (route._themes || []).some(theme => NIGHT_FOOD_THEMES.includes(theme))),
    cap.themed
  );
  if (themed.length) {
    sections.push({ key: 'themed', title: '夜景 / 美食精选', sub: '跨片区', list: themed });
  }

  return sections;
}

module.exports = {
  NIGHT_FOOD_THEMES,
  themesOf,
  buildIndex,
  filterRoutes,
  groupByArea,
  countByArea,
  areaTabs,
  distanceKm,
  nearestArea,
  buildSections
};
