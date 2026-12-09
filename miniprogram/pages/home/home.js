const {withMotion}=require('../../services/motion');
// E统筹业务、组件与公共服务；D只交设计；C只负责地图。
// 首页 = 片区 Tab 入口 + 推荐分块流（离我最近 / 老城必逛 / 夜景美食）。
const repo = require('../../services/catalog'), config = require('../../config'), discover = require('../../services/discover');
const { ALL, AREA_ORDER } = require('../../contracts/areas');
const { THEMES } = require('../../contracts/constants');
const {areaPhoto,themeIcon}=require('../../services/visuals');
const favorites = require('../../services/favorites'), { cards } = require('../../services/route-presentation');

// 定时器辅助：小程序环境有 setTimeout，单元测试的 vm 上下文里没有，缺省时退化为同步执行。
const cancel = id => { if (id && typeof clearTimeout === 'function') clearTimeout(id); };
const delay = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : (fn(), 0));

Page(withMotion({
  data: {
    city: '', version: '', routeCount: 0, pointCount: 0,
    keyword: '', area: ALL, areas: [], activeTabId: 'tab-0',
    mode: 'browse', sections: [], results: [], areaEntries: [], themes: [], weekend: [], favoriteMessage: '',
    locating: false, hasData: true, locationMessage: '点击定位查看附近片区'
  },
  onLoad() {
    this.nearest = null;
  },
  onShow() {
    const meta = repo.metadata();
    this.visible = repo.list({ includeDrafts: config.includeDrafts });
    this.setData({ city: meta.city, version: meta.datasetVersion, hasData: this.visible.length > 0, routeCount: meta.routeCount, pointCount: meta.pointCount });
    this.refresh();
  },
  onUnload() { this.unloaded = true; cancel(this.timer); },
  refresh(afterRender) {
    const rows = this.visible || [];
    let saved = [], favoriteMessage = '';
    try { saved = favorites.list({ strict: true }); } catch (e) { favoriteMessage = e.message; }
    this.setData({
      favoriteMessage,
      areaEntries: discover.areaTabs(rows).filter(tab => AREA_ORDER.includes(tab.key)).map((tab, i) => ({ ...tab, number: '0' + (i + 1), photo: (areaPhoto(tab.key)||{}).path||'', shortLabel: ['老城烟火','南明河畔','黔灵山林','花果园','观山湖畔','花溪漫游'][i] })),
      themes: THEMES.map(value => ({ value, icon: themeIcon(value), count: repo.list({ includeDrafts: config.includeDrafts, theme: value }).length })),
      weekend: cards(repo.list({ sortBy: 'duration' }).slice(0, 2), saved)
    });
    const keyword = String(this.data.keyword || '').trim();
    let area = this.data.area || ALL;
    const indexed = discover.buildIndex(rows);
    // 点位名、商圈和同义词统一由目录服务检索，Tab计数也复用同一结果。
    const matched = repo.list({ includeDrafts: config.includeDrafts, keyword });
    const areas = discover.areaTabs(matched);
    const current = areas.find(tab => tab.key === area) || areas[0];
    area = current.key;

    if (keyword) {
      this.setData({
        mode: 'search',
        area,
        areas,
        activeTabId: current.id,
        results: cards(repo.list({ includeDrafts: config.includeDrafts, area, keyword }), saved),
        sections: []
      }, afterRender);
      return;
    }
    // 选中具体片区时，直接给该片区全量路线，不再叠加三个推荐块（否则同一张卡出现两次）
    const sections = area === ALL
      ? discover.buildSections(indexed, { nearest: this.nearest })
      : (discover.filterRoutes({ list: indexed, area, keyword: '' }).length
        ? [{ key: 'area', title: area, sub: '该片区全部路线', list: discover.filterRoutes({ list: indexed, area, keyword: '' }) }]
        : []);
    this.setData({ mode: 'browse', area, areas, activeTabId: current.id, sections: sections.map(section => ({ ...section, list: cards(section.list, saved) })), results: [] }, afterRender);
  },
  locate() {
    if (this.data.locating) return;
    if (typeof wx === 'undefined' || typeof wx.getLocation !== 'function') {
      this.setData({ locationMessage: '当前环境无法定位，仍可按片区浏览' }); return;
    }
    this.setData({ locating: true });
    wx.getLocation({
      type: 'gcj02',
      success: res => {
        if (this.unloaded) return;
        const near = discover.nearestArea(res.longitude, res.latitude);
        this.nearest = near;
        this.setData({ locationMessage: near ? '按近似片区中心估算距离' : '定位结果无效，仍可浏览' });
      },
      fail: () => { if (!this.unloaded) { this.nearest = null; this.setData({ locationMessage: '定位未完成，仍可按片区浏览' }); } },
      complete: () => {
        if (this.unloaded) return;
        this.setData({ locating: false });
        if (!String(this.data.keyword || '').trim() && this.data.area === ALL) this.refresh();
      }
    });
  },
  search(e) {
    this.setData({ keyword: e.detail.value });
    cancel(this.timer);
    this.timer = delay(() => this.refresh(), 200);
  },
  clearKeyword() {
    cancel(this.timer);
    this.setData({ keyword: '' });
    this.refresh();
  },
  areaSelect(e) {
    const value = e.currentTarget.dataset.value;
    if (!value || value === this.data.area) return;
    this.setData({ area: value });
    this.refresh();
  },
  exploreArea(e) {
    const area = e.currentTarget.dataset.value;
    if (!this.data.areaEntries.some(entry => entry.key === area)) return;
    cancel(this.timer);
    // The area cards open that area's recommendations even if search had a keyword.
    this.setData({area, keyword: ''});
    this.refresh(() => {
      if (typeof wx.pageScrollTo === 'function') {
        wx.pageScrollTo({selector: '#route-inspiration', offsetTop: -14, duration: 350});
      }
    });
  },
  // 兼容旧入口：商圈标签跳转到路线库
  district(e) {
    getApp().globalData.pendingFilter = { district: e.currentTarget.dataset.value };
    wx.switchTab({ url: '/pages/routes/routes' });
  },
  open(e) { wx.navigateTo({ url: '/pages/detail/detail?id=' + e.detail.id }); },
  favorite(e) {
    try { favorites.toggle(e.detail.id); this.refresh(); }
    catch (error) { this.setData({ favoriteMessage: error.message || '收藏保存失败，请稍后重试' }); }
  },
  themeSelect(e) {
    const theme = e.currentTarget.dataset.value;
    if (!THEMES.includes(theme)) return;
    getApp().globalData.pendingFilter = { reset: true, theme };
    wx.switchTab({ url: '/pages/routes/routes' });
  },
  openMap() { wx.navigateTo({url:'/pages/map/map'}); },
  routes() {
    getApp().globalData.pendingFilter = { reset: true, area: this.data.area, keyword: this.data.keyword };
    wx.switchTab({ url: '/pages/routes/routes' });
  }
}, {tab: true}));
