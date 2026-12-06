// E统筹业务、组件与公共服务；D只交设计；C只负责地图。
// 片区 Tab 与关键词是两个独立条件：先按片区剪枝，再在所选片区内做二次搜索。
const repo = require('../../services/catalog'), config = require('../../config'), discover = require('../../services/discover');
const { ALL } = require('../../contracts/areas');

// 定时器辅助：小程序环境有 setTimeout，单元测试的 vm 上下文里没有，缺省时退化为同步执行。
const cancel = id => { if (id && typeof clearTimeout === 'function') clearTimeout(id); };
const delay = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : (fn(), 0));

Page({
  data: {
    keyword: '', area: ALL, district: '全部', metroStation: '全部', theme: '全部', maxMinutes: 0, sortBy: '',
    includeDrafts: config.includeDrafts,
    areas: [], activeTabId: 'tab-0',
    districts: [], metros: [], themes: [],
    durations: [{ label: '全部耗时', value: 0 }, { label: '90分钟内', value: 90 }, { label: '120分钟内', value: 120 }],
    sorts: [{label:'默认顺序',value:''},{label:'路线长度',value:'distance'},{label:'总耗时',value:'duration'},{label:'难度',value:'difficulty'}],
    results: []
  },
  onShow() {
    const app = getApp();
    const pending = app.globalData.pendingFilter;
    if (pending) {
      this.setData({
        district: pending.district || this.data.district,
        area: pending.area || this.data.area,
        keyword: typeof pending.keyword === 'string' ? pending.keyword : this.data.keyword
      });
      delete app.globalData.pendingFilter;
    }
    this.refresh();
  },
  onUnload() { cancel(this.timer); },
  refresh() {
    const includeDrafts = this.data.includeDrafts;
    const facets = repo.facets({ includeDrafts });
    const keyword = String(this.data.keyword || '').trim();
    // Tab 计数只看关键词，不看当前片区，否则选中一个片区后其他片区全变 0
    const areas = discover.areaTabs(repo.list({ includeDrafts, keyword }));
    const current = areas.find(tab => tab.key === this.data.area) || areas[0];
    this.setData({
      districts: facets.districts,
      metros: facets.metros,
      themes: facets.themes,
      areas,
      area: current.key,
      activeTabId: current.id,
      results: repo.list({
        includeDrafts,
        keyword: this.data.keyword,
        area: current.key,
        district: this.data.district,
        metroStation: this.data.metroStation,
        theme: this.data.theme,
        maxMinutes: this.data.maxMinutes,
        sortBy: this.data.sortBy
      })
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
  filter(e) {
    const { key, value } = e.currentTarget.dataset;
    if (!['area', 'district', 'metroStation', 'theme', 'maxMinutes', 'sortBy'].includes(key)) return;
    this.setData({ [key]: value });
    this.refresh();
  },
  reset() {
    cancel(this.timer);
    this.setData({ keyword: '', area: ALL, district: '全部', metroStation: '全部', theme: '全部', maxMinutes: 0, sortBy: '' });
    this.refresh();
  },
  open(e) { wx.navigateTo({ url: '/pages/detail/detail?id=' + e.detail.id }); }
});
