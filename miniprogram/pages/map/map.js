const {withMotion}=require('../../services/motion');
const {viewportPoints}=require('../../services/map-viewport');
const { noticeOf } = require('../../services/route-presentation');
const maps = require('../../services/map'), repo = require('../../services/catalog'), config = require('../../config');
Page(withMotion({
  data: { legIndex: 0, leg: null, tripFinished: false, mapIncludePoints: [], view: null, stops: [], selected: null, message: '', routes: [], routeIndex: 0, start: null, end: null, scale: 14, navBusy: false, guideOpen: false, mapFailed: false, orderLine: [], metros: [], station: '', metroRoutes: null, includeDrafts: config.includeDrafts },
  onLoad(options = {}) {
    const routes = [{ id: '', name: '全部城市点位' }, ...repo.list({ includeDrafts: config.includeDrafts }).map(({ id, name }) => ({ id, name }))];
    const direct = options.id && repo.detail(options.id);
    if (direct && !routes.some(r => r.id === direct.id)) routes.push({ id: direct.id, name: direct.name });
    const metros = repo.facets({ includeDrafts: config.includeDrafts }).metros.filter(m => m !== '全部');
    this.setData({ routes, metros });
    this.loadRoute(options.id || '');
  },
  loadRoute(id) {
    this.navigationAttempt = null;
    const result = id ? maps.routeView(id) : maps.allPointsView();
    if (!result.ok) { this.setData({ legIndex: 0, leg: null, tripFinished: false, mapIncludePoints: [], view: null, stops: [], selected: null, start: null, end: null, navBusy: false, mapFailed: false, orderLine: [], message: result.message }); return; }
    const route = id ? repo.detail(id) : null, stops = route ? route.stops : [];
    const endpoint = stop => stop ? { name: stop.point.name, mapped: result.data.markers.some(m => m.pointId === stop.pointId) } : null;
    const orderLine = []; // 用户已确认真实底图+微信地图规划，页面不绘制顺序示意线。
    this.setData({ legIndex: 0, leg: maps.walkingLeg(stops, 0), tripFinished: false, mapIncludePoints: viewportPoints(result.data.includePoints), view: result.data, stops, selected: null, message: '', scale: 14, navBusy: false, guideOpen: false, mapFailed: false, orderLine,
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
    if (this.data.view) this.loadRoute(this.data.view.routeId || '');
  },
  changeRoute(e) {
    const index = Number(e.detail.value);
    if (!Number.isInteger(index) || index < 0 || index >= this.data.routes.length) return;
    this.loadRoute(this.data.routes[index].id);
  },
  onMarkerTap(e) {
    const marker = this.data.view && this.data.view.markers.find(m => m.id === e.detail.markerId);
    if (!marker) { this.setData({ selected: null, message: '未找到对应点位' }); return; }
    this.select(marker.pointId);
  },
  onStopTap(e) { this.select(e.currentTarget.dataset.id); },
  select(pointId) {
    const result = maps.pointDetail(pointId);
    if (!result.ok) { this.setData({ selected: null, message: result.message }); return; }
    const data = { ...result.data, noticeDisplay: noticeOf(result.data.notice) }, view = this.data.view;
    if (!view || !view.markers.some(m => m.pointId === pointId)) {
      this.setData({ selected: data, message: '该点位暂缺可展示的线上坐标' }); return;
    }
    // 清空初始全路线边界，让中心切换到选中点；未落图点不改变地图位置。
    this.setData({ mapIncludePoints: [], selected: data, view: { ...view, center: { ...data.coordinates }, includePoints: [] }, scale: 16, message: '' });
  },
  restartWalk() {
    if (this.data.navBusy) return;
    this.setData({legIndex: 0, leg: maps.walkingLeg(this.data.stops, 0), tripFinished: false, message: ''});
  },
  nextLeg() {
    const {leg, legIndex, stops, navBusy} = this.data;
    if (!leg || navBusy) return;
    const index = legIndex + 1;
    this.setData({legIndex: index, leg: maps.walkingLeg(stops, index), tripFinished: leg.last, message: ''});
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
