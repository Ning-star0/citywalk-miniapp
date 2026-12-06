// E统筹业务、组件与公共服务；D只交设计；C只负责地图。
// 首页 = 片区 Tab 入口 + 推荐分块流（离我最近 / 老城必逛 / 夜景美食）。
const repo = require('../../services/catalog'), config = require('../../config'), discover = require('../../services/discover');
const { AREA_ORDER, ALL } = require('../../contracts/areas');

// 定时器辅助：小程序环境有 setTimeout，单元测试的 vm 上下文里没有，缺省时退化为同步执行。
const cancel = id => { if (id && typeof clearTimeout === 'function') clearTimeout(id); };
const delay = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : (fn(), 0));

Page({
  data: {
    city: '', version: '',
    keyword: '', area: ALL, areas: [], activeTabId: 'tab-0',
    mode: 'browse', sections: [], results: [],
    locating: false, hasData: true
  },
  onLoad() {
    // 定位失败/未授权时的降级目标：默认第一个片区，不弹二次授权
    this.nearest = { area: AREA_ORDER[0], km: null };
  },
  onShow() {
    const meta = repo.metadata();
    this.visible = repo.list({ includeDrafts: config.includeDrafts });
    this.setData({ city: meta.city, version: meta.datasetVersion, hasData: this.visible.length > 0 });
    this.refresh();
  },
  onUnload() { this._unloaded = true; cancel(this.timer); },
  refresh() {
    const rows = this.visible || [];
    const keyword = String(this.data.keyword || '').trim();
    const area = this.data.area || ALL;
    const points = repo.pointById;
    const indexed = discover.buildIndex(rows, { points });
    const areas = discover.areaTabs(rows, { keyword, points });
    const current = areas.find(tab => tab.key === area) || areas[0];

    if (keyword) {
      this.setData({
        mode: 'search',
        areas,
        activeTabId: current.id,
        results: discover.filterRoutes({ list: indexed, area, keyword }),
        sections: []
      });
      return;
    }
    // 选中具体片区时，直接给该片区全量路线，不再叠加三个推荐块（否则同一张卡出现两次）
    const sections = area === ALL
      ? discover.buildSections(indexed, { nearest: this.nearest, points })
      : (discover.filterRoutes({ list: indexed, area, keyword: '' }).length
        ? [{ key: 'area', title: area, sub: '该片区全部路线', list: discover.filterRoutes({ list: indexed, area, keyword: '' }) }]
        : []);
    this.setData({ mode: 'browse', areas, activeTabId: current.id, sections, results: [] });
  },
  // 定位只在用户点击按钮后触发；onShow 不自动请求 wx.getLocation。
  onLocate() { this.locate(); },
  locate() {
    if (!this.nearest) this.nearest = { area: AREA_ORDER[0], km: null };
    if (typeof wx === 'undefined' || typeof wx.getLocation !== 'function') return;
    this.setData({ locating: true });
    wx.getLocation({
      type: 'gcj02',
      success: res => {
        if (this._unloaded) return;
        const near = discover.nearestArea(res.longitude, res.latitude);
        if (near) this.nearest = near;
      },
      fail: () => { /* 拒绝授权不打断首屏，保持默认片区 */ },
      complete: () => {
        if (this._unloaded) return;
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
  // 兼容旧入口：商圈标签跳转到路线库
  district(e) {
    getApp().globalData.pendingFilter = { district: e.currentTarget.dataset.value };
    wx.switchTab({ url: '/pages/routes/routes' });
  },
  open(e) { wx.navigateTo({ url: '/pages/detail/detail?id=' + e.detail.id }); },
  routes() { wx.switchTab({ url: '/pages/routes/routes' }); }
});
