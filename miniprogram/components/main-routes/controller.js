const {revealActiveTab} = require('../../services/scroll-anchor');
const {pushOnce}=require('../../services/navigation');
// E统筹业务、组件与公共服务；D只交设计；C只负责地图。
// 片区 Tab 与关键词是两个独立条件：先按片区剪枝，再在所选片区内做二次搜索。
const repo = require('../../services/catalog'), config = require('../../config'), discover = require('../../services/discover');
const { ALL } = require('../../contracts/areas');
const favorites = require('../../services/favorites'), { cards, markFavorite } = require('../../services/route-presentation');
const defaults = () => ({ keyword: '', area: ALL, district: '全部', businessDistrict: '全部', metroStation: '全部', theme: '全部', maxMinutes: 0, sortBy: '' });

// 定时器辅助：小程序环境有 setTimeout，单元测试的 vm 上下文里没有，缺省时退化为同步执行。
const cancel = id => { if (id && typeof clearTimeout === 'function') clearTimeout(id); };
const delay = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : (fn(), 0));

module.exports = (wx, getApp) => ({
  data: {
    ...defaults(), activeFilters: [], filtersOpen: false, filterIndices: {theme:0,metroStation:0,maxMinutes:0,sortBy:0},
    includeDrafts: config.includeDrafts,
    areas: [], activeTabId: 'tab-0',
    districts: [], businessDistricts: [], metros: [], themes: [], favoriteMessage: '',
    durations: [{ label: '全部耗时', value: 0 }, { label: '2小时内', value: 120 }, { label: '4小时内', value: 240 }, { label: '8小时内', value: 480 }],
    sorts: [{label:'默认顺序',value:''},{label:'路线长度',value:'distance'},{label:'总耗时',value:'duration'},{label:'难度',value:'difficulty'}],
    results: [], filterChips: [], ready:false
  },
  onShow() {
    const app = getApp();
    const pending = app.globalData.pendingFilter;
    if (pending) {
      const next = pending.reset ? defaults() : {};
      for (const key of Object.keys(defaults())) {
        if (typeof pending[key] === typeof defaults()[key]) next[key] = pending[key];
      }
      cancel(this.timer);
      delete app.globalData.pendingFilter;
      this.refresh({...next,filtersOpen:false});
      return;
    }
    this.refresh();
  },
  onUnload() { this.unloaded = true; cancel(this.timer); },
  refresh(changes = {}) {
    const state = {...this.data, ...changes};
    const includeDrafts = state.includeDrafts;
    let saved = [], favoriteMessage = '';
    try { saved = favorites.list({ strict: true }); } catch (e) { favoriteMessage = e.message; }
    let options={};
    if(this.generation!==repo.generation() || this.drafts!==includeDrafts){
      const f=this.facets=repo.facets({includeDrafts});this.generation=repo.generation();this.drafts=includeDrafts;this.lastKeyword=null;
      options={districts:f.districts,businessDistricts:f.businessDistricts,metros:f.metros,themes:f.themes};
    }
    const facets=this.facets;
    const keyword = String(state.keyword || '').trim();
    // Tab 计数只看关键词，不看当前片区，否则选中一个片区后其他片区全变 0
    if(this.lastKeyword!==keyword){
      this.tabRows=discover.areaTabs(repo.list({includeDrafts,keyword}));this.lastKeyword=keyword;options.areas=this.tabRows;
    }
    const areas=this.tabRows;
    const current = areas.find(tab => tab.key === state.area) || areas[0];
    const activeFilters = ['area', 'district', 'businessDistrict', 'theme', 'metroStation', 'maxMinutes']
      .filter(key => state[key] !== defaults()[key] && (key !== 'area' || current.key !== ALL))
      .map(key => ({key, label: key === 'maxMinutes' ? state[key] / 60 + '小时内' : state[key]}));
    const results = cards(repo.list({
      includeDrafts,
      keyword: state.keyword,
      area: current.key,
      district: state.district,
      businessDistrict: state.businessDistrict,
      metroStation: state.metroStation,
      theme: state.theme,
      maxMinutes: state.maxMinutes,
      sortBy: state.sortBy
    }), saved);
    const reveal = current.id !== this.data.activeTabId;
    this.setData({
      ...changes, activeFilters, favoriteMessage, ready:true,
      // Retain the last chips inside the clipped row until it has folded.
      ...(activeFilters.length ? {filterChips:activeFilters} : {}),
      filterIndices: {theme:Math.max(0,facets.themes.indexOf(state.theme)),metroStation:Math.max(0,facets.metros.indexOf(state.metroStation)),maxMinutes:Math.max(0,state.durations.findIndex(row=>row.value===Number(state.maxMinutes))),sortBy:Math.max(0,state.sorts.findIndex(row=>row.value===state.sortBy))},
      ...options,
      area: current.key,
      activeTabId: current.id,
      results, allDraft: results.length > 0 && results.every(row => row.status === 'draft')
    }, reveal ? () => revealActiveTab(this,wx) : undefined);
  },
  search(e) {
    this.setData({ keyword: e.detail.value });
    cancel(this.timer);
    this.timer = delay(() => this.refresh(), 140);
  },
  submitSearch(e){
    cancel(this.timer);this.refresh({keyword:e.detail.value});
  },
  clearKeyword() {
    cancel(this.timer);
    this.refresh({keyword:''});
  },
  areaSelect(e) {
    const value = e.currentTarget.dataset.value;
    if (!value || value === this.data.area) return;
    cancel(this.timer);
    this.refresh({area:value});
  },
  filter(e) {
    const { key, value } = e.currentTarget.dataset;
    if (!['area', 'district', 'businessDistrict', 'metroStation', 'theme', 'maxMinutes', 'sortBy'].includes(key)) return;
    if(this.data[key]===value)return;
    cancel(this.timer);this.refresh({[key]:value});
  },
  clearFilter(e) {
    const key = e.currentTarget.dataset.key;
    if (this.data.activeFilters.some(item => item.key === key)) this.filter({currentTarget: {dataset: {key, value: defaults()[key]}}});
  },
  toggleFilters(){this.setData({filtersOpen:!this.data.filtersOpen});},
  selectFilter(e){const {key,options}=e.currentTarget.dataset;const allowed={theme:'themes',metroStation:'metros',maxMinutes:'durations',sortBy:'sorts'};if(allowed[key]!==options)return;const i=Number(e.detail.value),rows=this.data[options];if(!Number.isInteger(i)||i<0||i>=rows.length)return;const row=rows[i];this.filter({currentTarget:{dataset:{key,value:typeof row==='object'?row.value:row}}});},
  resetFilters(){cancel(this.timer);this.refresh({...defaults(),keyword:this.data.keyword,filtersOpen:false});},
  reset() {
    cancel(this.timer);
    this.refresh({...defaults(),filtersOpen:false});
  },
  favorite(e) {
    try {
      const saved = favorites.toggle(e.detail.id);
      markFavorite(this,e.detail.id,saved);
      wx.showToast({title: saved ? '已收藏路线' : '已取消收藏', icon: 'none'});
    }
    catch (error) { this.setData({ favoriteMessage: error.message || '收藏保存失败，请稍后重试' }); }
  },
  open(e) { pushOnce(this,wx,'/pages/detail/detail?id=' + e.detail.id); }
});
