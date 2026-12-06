// E统筹业务、组件与公共服务；D只交设计；C只负责地图。
// 首页 = 片区 Tab 入口 + 推荐分块流（离我最近 / 老城必逛 / 夜景美食）。
const repo = require('../../services/catalog'), config = require('../../config'), discover = require('../../services/discover');
const { ALL } = require('../../contracts/areas');

// 定时器辅助：小程序环境有 setTimeout，单元测试的 vm 上下文里没有，缺省时退化为同步执行。
const cancel = id => { if (id && typeof clearTimeout === 'function') clearTimeout(id); };
const delay = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : (fn(), 0));

Page({
  data: {
    city: '', version: '',
    keyword: '', area: ALL, areas: [], activeTabId: 'tab-0',
    mode: 'browse', sections: [], results: [],
    locating: false, hasData: true, locationMessage: '点击定位查看附近片区'
  },
  onLoad() {
    this.nearest = null;
  },
  onShow() {
    const meta = repo.metadata();
    this.visible = repo.list({ includeDrafts: config.includeDrafts });
    this.setData({ city: meta.city, version: meta.datasetVersion, hasData: this.visible.length > 0 });
    this.refresh();
  },
  onUnload() { this.unloaded = true; cancel(this.timer); },
  refresh() {
    const rows = this.visible || [];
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
        results: repo.list({ includeDrafts: config.includeDrafts, area, keyword }),
        sections: []
      });
      return;
    }
    // 选中具体片区时，直接给该片区全量路线，不再叠加三个推荐块（否则同一张卡出现两次）
    const sections = area === ALL
      ? discover.buildSections(indexed, { nearest: this.nearest })
      : (discover.filterRoutes({ list: indexed, area, keyword: '' }).length
        ? [{ key: 'area', title: area, sub: '该片区全部路线', list: discover.filterRoutes({ list: indexed, area, keyword: '' }) }]
        : []);
    this.setData({ mode: 'browse', area, areas, activeTabId: current.id, sections, results: [] });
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
  // 兼容旧入口：商圈标签跳转到路线库
  district(e) {
    getApp().globalData.pendingFilter = { district: e.currentTarget.dataset.value };
    wx.switchTab({ url: '/pages/routes/routes' });
  },
  open(e) { wx.navigateTo({ url: '/pages/detail/detail?id=' + e.detail.id }); },
  routes() { wx.switchTab({ url: '/pages/routes/routes' }); }
});
