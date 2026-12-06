// 展示层重组逻辑的单元测试：只用本文件内的固定样例，不读业务XML/JSON，
// 业务数据扩到多少条路线都不会让这些断言失效。
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {
  parseAreas, primaryArea, matchArea, areaLabel, AREA_ORDER, ALL, UNKNOWN
} = require('../miniprogram/contracts/areas');
const {expandKeyword} = require('../miniprogram/contracts/keywords');
const discover = require('../miniprogram/services/discover');

const route = (id, area, themes, name) => ({
  id, status: 'draft', name: name || ('路线' + id),
  district: '商圈' + id, metroStation: '地铁站' + id, summary: '摘要' + id,
  distanceKm: 2.5, distanceKind: 'estimate', tags: ['老城'],
  stops: [
    {order: 1, pointId: 'gyp_001', stayMinutes: 10, walkMinutesFromPrevious: 0},
    {order: 2, pointId: 'gyp_002', stayMinutes: 10, walkMinutesFromPrevious: 10}
  ],
  walkingMinutes: 10, stayingMinutes: 20, totalMinutes: 30,
  notice: '固定测试样例', sources: [],
  profile: area === null
    ? null
    : {area, businessDistrict: '商圈' + id, audiences: [], themes: themes || [], difficulty: null}
});

const ROUTES = [
  route('gyr_101', '老城核心（喷水池）', ['饮食'], '喷水池烟火线'),
  route('gyr_102', '老城核心', ['夜景'], '老城夜色线'),            // 别名写法
  route('gyr_103', '甲秀楼—青云市集', ['观光'], '甲秀楼人文线'),
  route('gyr_104', '老城核心（喷水池）/甲秀楼—青云市集', ['文艺'], '跨片区漫游线'),
  route('gyr_105', '观山湖', ['亲子'], '会展城亲子线'),            // 别名写法
  route('gyr_106', null, ['观光'], '无片区样例'),
  route('gyr_107', '黔灵山', ['亲子'], '黔灵山半日线'),
  route('gyr_108', '花果园', ['夜景'], '花果园夜航线')          // 跨片区夜景精选
];

test('片区名归一化：全角括号、破折号与别名都能对齐到六个规范名', () => {
  assert.deepEqual(parseAreas('老城核心（喷水池）'), ['老城核心（喷水池）']);
  assert.deepEqual(parseAreas('老城核心(喷水池)'), ['老城核心（喷水池）']);
  assert.deepEqual(parseAreas('老城核心'), ['老城核心（喷水池）']);
  assert.deepEqual(parseAreas('甲秀楼-青云市集'), ['甲秀楼—青云市集']);
  assert.deepEqual(parseAreas('观山湖'), ['观山湖会展城']);
  assert.deepEqual(parseAreas('老城核心（喷水池）/甲秀楼—青云市集'),
    ['老城核心（喷水池）', '甲秀楼—青云市集']);
  assert.deepEqual(parseAreas(''), []);
  assert.equal(primaryArea(null), UNKNOWN);
  assert.equal(areaLabel('甲秀楼—青云市集/老城核心'), '甲秀楼—青云市集 / 老城核心（喷水池）');
});

test('片区筛选把未登记名称原样保留，不静默归并或丢弃', () => {
  assert.equal(matchArea('测试片区', '测试片区'), true);
  assert.equal(matchArea('测试片区', ALL), true);
  assert.equal(matchArea(null, UNKNOWN), true);
  assert.equal(matchArea('黔灵山', UNKNOWN), false);
  assert.equal(matchArea('老城核心', '老城核心（喷水池）'), true);
  assert.equal(matchArea('老城核心（喷水池）/甲秀楼—青云市集', '甲秀楼—青云市集'), true);
});

test('关键词扩词：搜「美食」能命中主题「饮食」', () => {
  assert.deepEqual(expandKeyword('美食'), ['美食', '饮食', '小吃', '餐饮', '好吃']);
  assert.deepEqual(expandKeyword('  '), []);
  assert.deepEqual(expandKeyword('夜景').includes('夜游'), true);
});

test('双重条件联动：先片区硬过滤，再片区内二次搜索', () => {
  const indexed = discover.buildIndex(ROUTES);
  // 未选片区 → 全局搜索
  assert.deepEqual(discover.filterRoutes({list: indexed, area: ALL, keyword: '美食'}).map(r => r.id),
    ['gyr_101']);
  // 选中片区 → 只在该片区内搜索；别名与跨片区路线都要算进来
  assert.deepEqual(discover.filterRoutes({list: indexed, area: '老城核心（喷水池）', keyword: ''}).map(r => r.id),
    ['gyr_101', 'gyr_102', 'gyr_104']);
  assert.deepEqual(discover.filterRoutes({list: indexed, area: '老城核心（喷水池）', keyword: '美食'}).map(r => r.id),
    ['gyr_101']);
  // 片区与关键词同时不命中
  assert.deepEqual(discover.filterRoutes({list: indexed, area: '黔灵山', keyword: '美食'}).map(r => r.id), []);
  // 未归档片区
  assert.deepEqual(discover.filterRoutes({list: indexed, area: UNKNOWN, keyword: ''}).map(r => r.id),
    ['gyr_106']);
});

test('groupByArea：六个片区 key 恒定存在，跨片区路线进两个桶，无片区进未归档', () => {
  const dict = discover.groupByArea(discover.buildIndex(ROUTES));
  AREA_ORDER.forEach(area => assert.ok(Array.isArray(dict[area]), area + ' 缺少 key'));
  assert.deepEqual(dict['甲秀楼—青云市集'].map(r => r.id), ['gyr_103', 'gyr_104']);
  assert.deepEqual(dict['老城核心（喷水池）'].map(r => r.id), ['gyr_101', 'gyr_102', 'gyr_104']);
  assert.deepEqual(dict[UNKNOWN].map(r => r.id), ['gyr_106']);
  assert.equal(discover.countByArea(ROUTES)['黔灵山'], 1);
});

test('片区 Tab 计数只跟关键词联动，不跟当前片区联动', () => {
  const tabs = discover.areaTabs(ROUTES, {keyword: '美食'});
  assert.equal(tabs[0].key, ALL);
  assert.equal(tabs[0].count, 1);
  assert.equal(tabs.find(t => t.key === '老城核心（喷水池）').count, 1);
  assert.equal(tabs.find(t => t.key === '黔灵山').count, 0);
  assert.equal(new Set(tabs.map(t => t.id)).size, tabs.length);
  assert.equal(tabs.every(t => t.id.startsWith('tab-')), true);
});

test('推荐分块：离我最近带距离、老城必逛锁定首片区、跨块不重复', () => {
  const indexed = discover.buildIndex(ROUTES);
  const sections = discover.buildSections(indexed, {nearest: {area: '黔灵山', km: 1.4}});
  assert.deepEqual(sections.map(s => s.key), ['nearest', 'oldtown', 'themed']);
  assert.match(sections[0].title, /附近片区 · 直线约 1km/);
  assert.equal(sections[0].sub, '黔灵山');
  assert.deepEqual(sections[0].list.map(r => r.id), ['gyr_107']);
  assert.equal(sections[1].title, '老城必逛');
  const ids = sections.reduce((acc, s) => acc.concat(s.list.map(r => r.id)), []);
  assert.equal(new Set(ids).size, ids.length, '同一路线不能在多个分块重复出现');
  assert.ok(ids.includes('gyr_101'));
  assert.ok(sections[2].list.every(r => (r._themes || []).some(t => ['夜景', '饮食'].includes(t))));
});

test('离我最近恰好命中老城核心时，老城必逛让位而不是重复同一张卡', () => {
  const indexed = discover.buildIndex(ROUTES);
  const sections = discover.buildSections(indexed, {nearest: {area: '老城核心（喷水池）', km: 0.6}});
  assert.deepEqual(sections.map(s => s.key), ['nearest', 'themed']);
  const ids = sections.reduce((acc, s) => acc.concat(s.list.map(r => r.id)), []);
  assert.equal(new Set(ids).size, ids.length);
});
test('定位：最近片区可计算，坐标缺失返回 null 而不是伪造距离', () => {
  const near = discover.nearestArea(106.7132, 26.5782);
  assert.equal(near.area, '老城核心（喷水池）');
  assert.equal(near.km, 0);
  assert.equal(discover.nearestArea(undefined, 26.5), null);
  assert.equal(discover.distanceKm({longitude: 1}, {longitude: 2, latitude: 2}), null);
  // 定位失败时按首片区降级，不编造距离，也不暗示 proximity
  const fallback = discover.buildSections(discover.buildIndex(ROUTES), {nearest: null});
  assert.equal(fallback[0].title, '片区探索');
  assert.equal(fallback[0].sub, AREA_ORDER[0]);
});

test('检索索引覆盖商圈字段：businessDistrict 独立于名称/摘要/片区可被搜到', () => {
  const routes = [{
    id: 'gyr_201', status: 'draft', name: '滨河漫步线', district: '老城片区', metroStation: '地铁1号线',
    summary: '沿河岸慢行', tags: ['滨河'], stops: [], walkingMinutes: 0, stayingMinutes: 0, totalMinutes: 30,
    profile: { area: '黔灵山', businessDistrict: '花溪公园商圈', audiences: [], themes: ['观光'], difficulty: null }
  }];
  const indexed = discover.buildIndex(routes);
  // 商圈名不出现在路线名/摘要/片区/地铁/主题里，仍应通过 businessDistrict 命中，口径与 catalog.list 一致
  assert.deepEqual(discover.filterRoutes({ list: indexed, area: ALL, keyword: '花溪公园商圈' }).map(r => r.id),
    ['gyr_201']);
});

test('片区保留 profile.area 原始字符串：原始跨片区写法可被检索，不被归一文本替代', () => {
  const routes = [{
    id: 'gyr_202', status: 'draft', name: '跨区漫游线', district: '老城片区', metroStation: '地铁2号线',
    summary: '串联两处片区', tags: [], stops: [], walkingMinutes: 0, stayingMinutes: 0, totalMinutes: 30,
    profile: { area: '老城核心（喷水池）/甲秀楼—青云市集', businessDistrict: '老城商圈', audiences: [], themes: ['文艺'], difficulty: null }
  }];
  const indexed = discover.buildIndex(routes);
  assert.deepEqual(discover.filterRoutes({ list: indexed, area: ALL, keyword: '喷水池' }).map(r => r.id), ['gyr_202']);
  assert.deepEqual(discover.filterRoutes({ list: indexed, area: ALL, keyword: '甲秀楼—青云市集' }).map(r => r.id), ['gyr_202']);
});

test('未登记的非空片区保留为独立 Tab，计数正确且可按该片区筛选', () => {
  const routes = [
    route('gyr_301', '新增片区', ['观光'], '新增片区线'),
    route('gyr_302', '新增片区', ['亲子'], '新增片区二线'),
    route('gyr_303', '黔灵山', ['观光'], '标准片区线')
  ];
  const tabs = discover.areaTabs(routes, { keyword: '' });
  const extra = tabs.find(t => t.key === '新增片区');
  assert.ok(extra, '未登记非空片区应有独立 Tab');
  assert.equal(extra.count, 2);
  assert.equal(new Set(tabs.map(t => t.id)).size, tabs.length, 'Tab id 唯一');
  const filtered = discover.filterRoutes({ list: discover.buildIndex(routes), area: '新增片区', keyword: '' });
  assert.deepEqual(filtered.map(r => r.id), ['gyr_301', 'gyr_302']);
});

test('首页/列表一致：沿途点位名进入检索索引，搜点位名能命中对应路线', () => {
  const points = { gyp_001: { name: '甲秀楼' }, gyp_002: { name: '民生路' } };
  const indexed = discover.buildIndex(ROUTES, { points });
  // 样例路线都停靠 gyp_001/gyp_002，搜任一途经点位名都应命中全部样例路线
  assert.deepEqual(discover.filterRoutes({ list: indexed, area: ALL, keyword: '甲秀楼' }).map(r => r.id),
    ROUTES.map(r => r.id));
  const tabs = discover.areaTabs(ROUTES, { keyword: '民生路', points });
  assert.equal(tabs[0].count, ROUTES.length);
  // 不传点位表时不抛错；点位名「民生路」不出现在路线名/摘要里，旧索引检索为空
  const legacy = discover.buildIndex(ROUTES);
  assert.deepEqual(discover.filterRoutes({ list: legacy, area: ALL, keyword: '民生路' }), []);
});
