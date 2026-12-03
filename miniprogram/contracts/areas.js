// E维护：六片区契约与归一化。片区名称由B调查、A确认，见docs/data-profile.md。
// 数据侧实际出现过「老城核心（喷水池）」「老城核心（喷水池）/甲秀楼—青云市集」等写法，
// 页面侧只认 AREA_ORDER 里的规范名；未登记片区原样保留，不静默归并。
const ALL = '全部';
const UNKNOWN = '未归档片区';

const AREA_ORDER = [
  '老城核心（喷水池）',
  '甲秀楼—青云市集',
  '黔灵山',
  '花果园',
  '观山湖会展城',
  '花溪十里河滩'
];

// 近似中心点，仅用于「离我最近」的距离估算（gcj02），需按实地踩点值校准。
// 未实测前不要写进文案当作精确位置。
const AREA_CENTER = {
  '老城核心（喷水池）': { longitude: 106.7132, latitude: 26.5782 },
  '甲秀楼—青云市集': { longitude: 106.7165, latitude: 26.5648 },
  '黔灵山': { longitude: 106.6861, latitude: 26.5961 },
  '花果园': { longitude: 106.6865, latitude: 26.5566 },
  '观山湖会展城': { longitude: 106.6470, latitude: 26.6223 },
  '花溪十里河滩': { longitude: 106.6701, latitude: 26.4302 }
};

// 写法差异的兼容表：口语名、旧称、去掉括号后的简称。只做同义归一，不做模糊匹配。
const AREA_ALIAS = {
  '老城核心': '老城核心（喷水池）',
  '喷水池': '老城核心（喷水池）',
  '大十字': '老城核心（喷水池）',
  '甲秀楼': '甲秀楼—青云市集',
  '青云市集': '甲秀楼—青云市集',
  '青云路': '甲秀楼—青云市集',
  '黔灵山公园': '黔灵山',
  '观山湖': '观山湖会展城',
  '会展城': '观山湖会展城',
  '花溪公园': '花溪十里河滩',
  '十里河滩': '花溪十里河滩'
};

// 全角/半角括号、各类破折号、空格统一，避免「—」写成「-」后片区对不上。
function normalizeName(raw) {
  return String(raw == null ? '' : raw)
    .replace(/[（(]/g, '（')
    .replace(/[）)]/g, '）')
    .replace(/[—–~～]+|-{1,}/g, '—')
    .replace(/\s+/g, '')
    .trim();
}

const NORMALIZED_ORDER = AREA_ORDER.map(key => ({ key, norm: normalizeName(key) }));
const NORMALIZED_ALIAS = Object.keys(AREA_ALIAS).reduce((acc, from) => {
  acc[normalizeName(from)] = AREA_ALIAS[from];
  return acc;
}, Object.create(null));

function toCanonical(raw) {
  const norm = normalizeName(raw);
  if (!norm) return '';
  const hit = NORMALIZED_ORDER.find(item => item.norm === norm);
  if (hit) return hit.key;
  if (NORMALIZED_ALIAS[norm]) return NORMALIZED_ALIAS[norm];
  return norm;
}

// 一个路线可能跨片区（「A/B」），统一解析成数组。
function parseAreas(raw) {
  const parts = Array.isArray(raw)
    ? raw
    : String(raw == null ? '' : raw).split(/[/、,，;；+＋|]/);
  const seen = [];
  parts.forEach(part => {
    const key = toCanonical(part);
    if (key && !seen.includes(key)) seen.push(key);
  });
  return seen;
}

function primaryArea(raw) {
  const list = parseAreas(raw);
  return list.length ? list[0] : UNKNOWN;
}

// 片区筛选：'全部' 放行；未归档片区只匹配没有片区字段的路线。
function matchArea(raw, area) {
  if (!area || area === ALL) return true;
  const list = parseAreas(raw);
  if (area === UNKNOWN) return list.length === 0;
  return list.includes(area);
}

function areaLabel(raw) {
  const list = parseAreas(raw);
  return list.length ? list.join(' / ') : UNKNOWN;
}

module.exports = {
  ALL,
  UNKNOWN,
  AREA_ORDER,
  AREA_CENTER,
  AREA_ALIAS,
  normalizeName,
  parseAreas,
  primaryArea,
  matchArea,
  areaLabel
};
