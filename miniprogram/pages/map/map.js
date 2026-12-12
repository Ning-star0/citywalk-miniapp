const walkPosition = require('../../services/walk-position');
const {withMotion}=require('../../services/motion');
const {viewportPoints}=require('../../services/map-viewport');
const { noticeOf } = require('../../services/route-presentation');
const maps = require('../../services/map'), repo = require('../../services/catalog'), config = require('../../config');
Page(withMotion({
  openGuide(){this.selectComponent('#city-guide')?.open();},
  data: { legIndex: 0, leg: null, tripFinished: false, mapIncludePoints: [], view: null, stops: [], selected: null, message: '', routes: [], routeIndex: 0, start: null, end: null, scale: 14, navBusy: false, guideOpen: false, mapFailed: false, orderLine: [], metros: [], station: '', metroRoutes: null, includeDrafts: config.includeDrafts },
  onLoad(options = {}) {
    const routes = [{ id: '', name: '全部城市点位' }, ...repo.list({ includeDrafts: config.includeDrafts }).map(({ id, name }) => ({ id, name }))];
    const direct = options.id && repo.detail(options.id);
    if (direct && !routes.some(r => r.id === direct.id)) routes.push({ id: direct.id, name: direct.name });
    const metros = repo.facets({ includeDrafts: config.includeDrafts }).metros.filter(m => m !== '全部');
    this.setData({ routes, metros });
    this.loadRoute(options.id || '');
    if (options.point && this.data.stops.some(stop => stop.pointId === options.point)) this.select(options.point);
  },
  loadRoute(id) {
    this.navigationAttempt = null;this.overviewCamera=null;
    const result = id ? maps.routeView(id) : maps.allPointsView();
    if (!result.ok) { this.setData({ legIndex: 0, leg: null, tripFinished: false, mapIncludePoints: [], view: null, stops: [], selected: null, start: null, end: null, navBusy: false, mapFailed: false, orderLine: [], message: result.message }); return; }
    const route = id ? repo.detail(id) : null, stops = route ? route.stops : [];
    const endpoint = stop => stop ? { name: stop.point.name, mapped: result.data.markers.some(m => m.pointId === stop.pointId) } : null;
    const orderLine = []; // 用户已确认真实底图+微信地图规划，页面不绘制顺序示意线。
    this.overviewCamera={center:result.data.center,points:result.data.includePoints,bounds:viewportPoints(result.data.includePoints)};
    const index = walkPosition.restore(id, stops);
    this.setData({ focused:false,legIndex: index, leg: maps.walkingLeg(stops, index), tripFinished: !!stops.length && index === stops.length, mapIncludePoints: this.overviewCamera.bounds, view: result.data, stops, selected: null, message: '', scale: 14, navBusy: false, guideOpen: false, mapFailed: false, orderLine,
      routeIndex: Math.max(0, this.data.routes.findIndex(r => r.id === id)), start: endpoint(stops[0]), end: endpoint(stops[stops.length - 1]) });
  },
  onMetroTap(e) {
    const station = e.currentTarget.dataset.station;
    const result = maps.routesByMetro(station, { includeDrafts: config.includeDrafts });
    if (!result.ok) { this.setData({ station: '', metroRoutes: null, message: result.message }); return; }
    this.setData({ station: result.data.station, metroRoutes: result.data.routes, message: '' });
  },
  openMetroRoute(e) { this.loadRoute(e.currentTarget.dataset.id); },
  guideVisibility(e) { this.setData({guideOpen:!!e.detail.open}); },
  onMapError() { this.setData({ mapFailed: true, message: '地图底图加载失败，可继续浏览路线点位资料' }); },
  retryMap() {
    if (this.data.view) this.setData({mapFailed: false, message: ''});
  },
  changeRoute(e) {
    const index = Number(e.detail.value);
    if (!Number.isInteger(index) || index < 0 || index >= this.data.routes.length) return;
    if(index===this.data.routeIndex&&!this.data.mapFailed)return;
    this.setData({station:'',metroRoutes:null});this.loadRoute(this.data.routes[index].id);
  },
  onMarkerTap(e) {
    const marker = this.data.view && this.data.view.markers.find(m => m.id === e.detail.markerId);
    if (!marker) { this.setData({ selected: null, message: '未找到对应点位' }); return; }
    this.select(marker.pointId);
  },
  onStopTap(e) {
    this.select(e.currentTarget.dataset.id, () => {
      if (typeof wx.pageScrollTo === 'function') wx.pageScrollTo({selector: '#selected-stop', offsetTop: -12, duration: 250});
    });
  },
  overview() {
    if (!this.data.view) return;
    this.setData({...this.cameraPatch(null),selected:null,message:''});
  },
  cameraPatch(point) {
    const home=this.overviewCamera;
    if(!home)return {};
    return {'view.center':point||home.center,'view.includePoints':point?[]:home.points,mapIncludePoints:point?[]:home.bounds,scale:point?16:14,focused:!!point};
  },
  checkinHere(e) {
    const {view, selected, leg} = this.data;
    const point = e.currentTarget.dataset.target === 'leg' ? leg?.pointId : selected?.pointId;
    if (view?.routeId && point) wx.navigateTo({url: '/pages/checkins/checkins?id=' + view.routeId + '&point=' + point});
  },
  select(pointId, afterRender) {
    const result = maps.pointDetail(pointId);
    if (!result.ok) { this.setData({ selected: null, message: result.message }); return; }
    const data = { ...result.data, noticeDisplay: noticeOf(result.data.notice) }, view = this.data.view;
    if (!view || !view.markers.some(m => m.pointId === pointId)) {
      this.setData({ selected: data, message: '该点位暂缺可展示的线上坐标' }, afterRender); return;
    }
    // 清空初始全路线边界，让中心切换到选中点；未落图点不改变地图位置。
    this.setData({ ...this.cameraPatch(data.coordinates),selected:data, message: '' }, afterRender);
  },
  restartWalk() {
    if (this.data.navBusy) return;
    this.setLeg(0);
  },
  previousLeg() {
    if (!this.data.navBusy && this.data.legIndex > 0) this.setLeg(this.data.legIndex - 1);
  },
  setLeg(index) {
    const {stops, view} = this.data;
    if (!view?.routeId || index < 0 || index > stops.length) return;
    const stored = walkPosition.save(view.routeId, stops, index);
    const leg=maps.walkingLeg(stops,index);
    const coord=leg?.available?stops[index].point.coordinates:null;
    this.setData({...this.cameraPatch(coord?{latitude:coord.latitude,longitude:coord.longitude}:null),selected:null,legIndex:index,leg, tripFinished: index === stops.length,
      message: stored ? '' : '本次进度已更新，暂时无法保存到本机'});
  },
  nextLeg() {
    const {leg, legIndex, navBusy} = this.data;
    if (!leg || navBusy) return;
    this.setLeg(legIndex + 1);
  },
  openLeg() {
    const {leg} = this.data;
    if (leg && leg.available) return this.openDestination(leg.pointId);
  },
  navigate(e) { return this.openDestination(e.currentTarget.dataset.id); },
  async openDestination(pointId) {
    if (this.data.navBusy) return;
    const attempt = {};
    this.navigationAttempt = attempt;
    this.setData({navBusy: true, message: ''});
    try {
      const result = await maps.openPoint(pointId);
      if (this.navigationAttempt === attempt) this.setData({message: result.message});
    } catch (_) {
      if (this.navigationAttempt === attempt) this.setData({message: '地图未能打开，请稍后重试'});
    } finally {
      if (this.navigationAttempt === attempt) this.setData({navBusy: false});
    }
  }
}));
