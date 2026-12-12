const {pushOnce}=require('../../services/navigation');
// E统筹业务、组件与公共服务；D只交设计；C只负责地图。
// 首页 = 片区 Tab 入口 + 推荐分块流（离我最近 / 老城必逛 / 夜景美食）。
const repo = require('../../services/catalog'), config = require('../../config'), discover = require('../../services/discover');
const { ALL, AREA_ORDER, matchArea } = require('../../contracts/areas');
const { THEMES } = require('../../contracts/constants');
const {areaPhoto,themeIcon}=require('../../services/visuals');
const favorites = require('../../services/favorites'), { cards, markFavorite } = require('../../services/route-presentation');

// 定时器辅助：小程序环境有 setTimeout，单元测试的 vm 上下文里没有，缺省时退化为同步执行。
const cancel = id => { if (id && typeof clearTimeout === 'function') clearTimeout(id); };
const delay = (fn, ms) => (typeof setTimeout === 'function' ? setTimeout(fn, ms) : (fn(), 0));

module.exports = (wx, getApp) => ({
  data: {
    city: '', version: '', routeCount: 0, pointCount: 0,
    keyword: '', area: ALL, areas: [], activeTabId: 'tab-0',
    mode: 'browse', sections: [], results: [], areaEntries: [], themes: [], weekend: [], favoriteMessage: '',
    jumpTarget: '', locating: false, hasData: true, locationMessage: '点击定位查看附近片区'
  },
  onLoad() {
    this.nearest = null;
  },
  onShow() {
    this.refresh();
  },
  onUnload() { this.unloaded = true; cancel(this.timer); cancel(this.jumpTimer); },
  refresh(afterRender, changes = {}) {
    const state = {...this.data, ...changes};
    const generation=repo.generation();
    let extra={};
    if(this.directoryGeneration!==generation){
      const meta=repo.metadata();
      const rows=repo.list({includeDrafts:config.includeDrafts});
      this.directoryGeneration=generation;
      this.index=discover.buildIndex(rows);
      this.areaTabs=discover.areaTabs(rows);
      this.weekendRows=rows.filter(r=>r.status==='verified').sort((a,b)=>a.totalMinutes-b.totalMinutes||a.id.localeCompare(b.id)).slice(0,2);
      extra={city:meta.city,version:meta.datasetVersion,routeCount:meta.routeCount,pointCount:meta.pointCount,hasData:rows.length>0,
        areaEntries:this.areaTabs.filter(t=>AREA_ORDER.includes(t.key)).map((t,i)=>({...t,photo:areaPhoto(t.key)?.path||'',shortLabel:['老城烟火','南明河畔','黔灵山林','花果园','观山湖畔','花溪漫游'][i]})),
        themes:THEMES.map(value=>({value,icon:themeIcon(value)}))};
    }
    let saved=[],favoriteMessage='';
    try{saved=favorites.list({strict:true});}catch(e){favoriteMessage=e.message;}
    const base={...changes,...extra,favoriteMessage};
    if(this.weekendRows.length || this.data.weekend.length)base.weekend=cards(this.weekendRows,saved);
    const keyword = String(state.keyword || '').trim();
    if (keyword) cancel(this.jumpTimer);
    if (!keyword && this.data.mode === 'search') {
      // Cover and directory unfold for 245ms. Only taps during that window need to wait.
      this.directoryReadyAt = Date.now() + 270;
    }
    let area = state.area || ALL;
    const indexed = this.index;
    // 点位名、商圈和同义词统一由目录服务检索，Tab计数也复用同一结果。
    const matched = keyword ? repo.list({ includeDrafts:config.includeDrafts,keyword }) : null;
    const areas = keyword ? discover.areaTabs(matched) : this.areaTabs;
    const current = areas.find(tab => tab.key === area) || areas[0];
    area = current.key;

    if (keyword) {
      this.setData({
        ...base,mode: 'search',
        area,
        areas,
        activeTabId: current.id,
        results: cards(matched.filter(r=>matchArea(r.profile?.area,area)), saved),
        sections: []
      }, afterRender);
      return;
    }
    // 选中具体片区时，直接给该片区全量路线，不再叠加三个推荐块（否则同一张卡出现两次）
    const areaRows=area===ALL?[]:discover.filterRoutes({list:indexed,area});
    const sections = area === ALL
      ? discover.buildSections(indexed, { nearest: this.nearest })
      : (areaRows.length
        ? [{ key: 'area', title: area, sub: '该片区全部路线', list: areaRows }]
        : []);
    this.setData({ ...base,mode: 'browse', area, areas, activeTabId: current.id, sections: sections.map(section => ({ ...section, list: cards(section.list, saved) })), results: [] }, afterRender);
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
    const keyword = e.detail.value;
    cancel(this.timer);
    // Move the header and show the first results in the same render.
    if (Boolean(keyword.trim()) !== (this.data.mode === 'search')) {
      this.refresh(undefined, {keyword, jumpTarget: ''});
      return;
    }
    this.setData({keyword});
    this.timer = delay(() => this.refresh(), 140);
  },
  submitSearch(e) {
    cancel(this.timer);
    this.refresh(undefined, {keyword: e.detail.value, jumpTarget: ''});
  },
  clearKeyword() {
    cancel(this.timer);
    this.refresh(undefined, {keyword:'', jumpTarget:''});
  },
  areaSelect(e) {
    const area = e.currentTarget.dataset.value;
    if (!area || area === this.data.area) return;
    cancel(this.timer);
    this.refresh(undefined, {area, jumpTarget:''});
  },
  exploreArea(e) {
    const area = e.currentTarget.dataset.value;
    if (!this.data.areaEntries.some(entry => entry.key === area)) return;
    cancel(this.timer);
    cancel(this.jumpTimer);
    this.refresh(() => {
      const scroll = () => {
        if (!this.unloaded && this.data.area === area && this.data.mode === 'browse') {
          this.setData({jumpTarget:'route-inspiration'});
        }
      };
      const remaining = (this.directoryReadyAt || 0) - Date.now();
      if (remaining > 0) this.jumpTimer = delay(scroll, remaining);
      else scroll();
    }, {area, keyword:'', jumpTarget:''});
  },
  // 兼容旧入口：商圈标签跳转到路线库
  district(e) {
    getApp().globalData.pendingFilter = { district: e.currentTarget.dataset.value };
    this.triggerEvent('tabselect', {id: 'routes'});
  },
  open(e) { pushOnce(this,wx,'/pages/detail/detail?id=' + e.detail.id); },
  favorite(e) {
    try {
      const saved = favorites.toggle(e.detail.id);
      markFavorite(this,e.detail.id,saved);
      wx.showToast({title: saved ? '已收藏路线' : '已取消收藏', icon: 'none'});
    }
    catch (error) { this.setData({ favoriteMessage: error.message || '收藏保存失败，请稍后重试' }); }
  },
  themeSelect(e) {
    const theme = e.currentTarget.dataset.value;
    if (!THEMES.includes(theme)) return;
    getApp().globalData.pendingFilter = { reset: true, theme };
    this.triggerEvent('tabselect', {id: 'routes'});
  },
  openMap() { pushOnce(this,wx,'/pages/map/map'); },
  routes() {
    getApp().globalData.pendingFilter = { reset: true, area: this.data.area, keyword: this.data.keyword };
    this.triggerEvent('tabselect', {id: 'routes'});
  }
});
