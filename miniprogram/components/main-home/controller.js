const {pushOnce}=require('../../services/navigation');
const {focusInspiration, revealActiveTab} = require('../../services/scroll-anchor');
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
    mode: 'browse', sections: [], areaCards: [], areaEmpty:false, results: [], areaEntries: [], themes: [], weekend: [], favoriteMessage: '',
    jumpTarget: '', locating: false, hasData: true, locationMessage: '点击定位查看附近片区'
  },
  onLoad() {
    this.nearest = null;
  },
  onShow() {
    this.refresh(undefined, {}, true);
  },
  interruptJump() {
    this.jumpTicket = (this.jumpTicket || 0) + 1;
    cancel(this.jumpTimer);
    this.jumpTimer = null;
  },
  onDeactivate() { this.interruptJump(); },
  onUnload() {
    this.unloaded = true;
    this.interruptJump();
    cancel(this.timer);
  },
  // All six areas reuse one small set of local cards, keyed by route ID.
  // Filtering them must not evict the recommendations or read storage.
  directory(generation) {
    const rows = repo.list({includeDrafts:config.includeDrafts});
    const areas = discover.areaTabs(rows);
    this.directoryGeneration = generation;
    this.index = discover.buildIndex(rows);
    this.areaTabs = areas;
    this.weekendRows = rows.filter(r => r.status === 'verified')
      .sort((a,b) => a.totalMinutes-b.totalMinutes || a.id.localeCompare(b.id)).slice(0,2);
    this.areaRows = rows.map(row => {
      const membership = {};
      for (const tab of areas) {
        if (tab.key !== ALL && matchArea(row.profile?.area,tab.key)) membership[tab.id] = true;
      }
      return membership;
    });
    const labels = ['老城烟火','南明河畔','黔灵山林','花果园','观山湖畔','花溪漫游'];
    const meta = repo.metadata();
    return {
      city:meta.city, version:meta.datasetVersion, routeCount:meta.routeCount,
      pointCount:meta.pointCount, hasData:rows.length>0,
      areaEntries:areas.filter(t=>AREA_ORDER.includes(t.key)).map((t,i)=>({
        ...t, photo:areaPhoto(t.key)?.path || '', shortLabel:labels[i]
      })),
      themes:THEMES.map(value=>({value,icon:themeIcon(value)}))
    };
  },
  refresh(afterRender, changes = {}, readSaved = false) {
    const generation = repo.generation();
    const rebuild = generation !== this.directoryGeneration;
    const patch = {...changes, ...(rebuild ? this.directory(generation) : {})};
    if (readSaved || rebuild) {
      let saved = [], favoriteMessage = '';
      try { saved = favorites.list({strict:true}); } catch (error) { favoriteMessage = error.message; }
      patch.favoriteMessage = favoriteMessage;
      this.saved = saved;
      patch.weekend = cards(this.weekendRows,saved);
      patch.areaCards = cards(this.index,saved).map((row,i)=>({...row, within:this.areaRows[i]}));
    }
    if (rebuild || readSaved || this.sectionLocation !== this.nearest) {
      this.sectionLocation = this.nearest;
      patch.sections = discover.buildSections(this.index,{nearest:this.nearest})
        .map(section=>({...section,list:cards(section.list,this.saved)}));
    }
    const keyword = String(changes.keyword ?? this.data.keyword).trim();
    if (keyword) this.interruptJump();
    if (!keyword && this.data.mode === 'search') this.directoryReadyAt = Date.now()+270;
    const matches = keyword ? repo.list({includeDrafts:config.includeDrafts,keyword}) : null;
    const areas = matches ? discover.areaTabs(matches) : this.areaTabs;
    const value = changes.area ?? this.data.area;
    const tab = areas.find(item=>item.key === value) || areas[0];
    if (rebuild || keyword || this.data.mode === 'search') patch.areas = areas;
    if (matches) {
      patch.results = cards(matches.filter(r=>matchArea(r.profile?.area,tab.key)),this.saved);
    } else if (this.data.results.length) patch.results = [];
    this.setData({
      ...patch, mode:keyword ? 'search' : 'browse',
      area:tab.key, activeTabId:tab.id, areaEmpty:!tab.count
    },afterRender);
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
    this.interruptJump();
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
    this.interruptJump();
    this.refresh(() => revealActiveTab(this,wx), {area, jumpTarget:''});
  },
  exploreArea(e) {
    const area = e.currentTarget.dataset.value;
    if (!this.data.areaEntries.some(entry => entry.key === area)) return;
    cancel(this.timer);
    this.interruptJump();
    const ticket = this.jumpTicket;
    const scroll = () => {
      if (this.jumpTicket !== ticket || this.unloaded) return;
      const wait = (this.directoryReadyAt || 0) - Date.now();
      if (wait > 0) this.jumpTimer = delay(() => focusInspiration(this,ticket,wx),wait);
      else focusInspiration(this,ticket,wx);
    };
    if (this.data.area === area && !this.data.keyword && !this.data.jumpTarget) scroll();
    else this.refresh(scroll,{area,keyword:'',jumpTarget:''});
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
      this.saved = this.saved.filter(id => id !== e.detail.id);
      if (saved) this.saved.push(e.detail.id);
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
