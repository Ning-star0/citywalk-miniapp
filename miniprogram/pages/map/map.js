const {pushOnce} = require('../../services/navigation');
const walkPosition = require('../../services/walk-position');
const {withMotion}=require('../../services/motion');
const {viewportPoints,overviewFrame}=require('../../services/map-viewport');
const { noticeOf } = require('../../services/route-presentation');
const maps = require('../../services/map'), repo = require('../../services/catalog'), config = require('../../config');
Page(withMotion({
  data: { previewStop:null, legIndex: 0, leg: null, tripFinished: false, mapIncludePoints: [], view: null, stops: [], selected: null, message: '', routes: [], routeIndex: 0, start: null, end: null, scale: 14, navBusy: false, guideOpen: false, mapFailed: false, orderLine: [], metros: [], station: '', metroRoutes: null, includeDrafts: config.includeDrafts },
  onLoad(options = {}) {
    this.cameraSequence = 0;
    const routes = [{ id: '', name: '全部城市点位' }, ...repo.list({ includeDrafts: config.includeDrafts }).map(({ id, name }) => ({ id, name }))];
    const direct = options.id && repo.detail(options.id);
    if (direct && !routes.some(r => r.id === direct.id)) routes.push({ id: direct.id, name: direct.name });
    const metros = repo.facets({ includeDrafts: config.includeDrafts }).metros.filter(m => m !== '全部');
    this.loadRoute(options.id || '', options.point, {routes, metros});
  },
  loadRoute(id, pointId, patch = {}) {
    const routes = patch.routes || this.data.routes;
    this.cameraSequence++;
    this.navigationAttempt = null;this.overviewCamera=null;
    const result = id ? maps.routeView(id) : maps.allPointsView();
    if (!result.ok) { this.setData({ ...patch, previewStop:null, focused:false, legIndex: 0, leg: null, tripFinished: false, mapIncludePoints: [], view: null, stops: [], selected: null, start: null, end: null, navBusy: false, mapFailed: false, orderLine: [], message: result.message }); return; }
    const route = id ? repo.detail(id) : null, stops = route ? route.stops : [];
    const endpoint = stop => stop ? { name: stop.point.name, mapped: result.data.markers.some(m => m.pointId === stop.pointId) } : null;
    const orderLine = []; // 用户已确认真实底图+微信地图规划，页面不绘制顺序示意线。
    const points = result.data.includePoints, bounds = viewportPoints(points);
    const frame = overviewFrame(bounds, result.data.center, wx.getWindowInfo?.());
    this.overviewCamera = {...frame, points, bounds};
    const index = walkPosition.restore(id, stops);
    const next = { ...patch, previewStop:null, focused:false,legIndex: index, leg: maps.walkingLeg(stops, index), tripFinished: !!stops.length && index === stops.length, mapIncludePoints: bounds, view: {...result.data, center:frame.center}, stops, selected: null, message: '', scale: frame.scale, navBusy: false, guideOpen: false, mapFailed: false, orderLine,
      routeIndex: Math.max(0, routes.findIndex(r => r.id === id)), start: endpoint(stops[0]), end: endpoint(stops[stops.length - 1]) };
    // Open deep links directly at the requested stop, without a full-route zoom first.
    if (pointId && stops.some(stop => stop.pointId === pointId)) {
      Object.assign(next, this.selectionPatch(pointId, next.view, true));
    }
    this.updateCamera(next, !!this.data.view);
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
    this.loadRoute(this.data.routes[index].id, null, {station:'',metroRoutes:null});
  },
  onMarkerTap(e) {
    if (this.data.guideOpen) return;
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
    this.updateCamera({...this.cameraPatch(null),selected:null,message:''});
  },
  updateCamera(patch, mounted = true) {
    const request = ++this.cameraSequence;
    this.setData(patch, () => {
      if (!mounted || request !== this.cameraSequence || this.data.focused || this.data.mapFailed) return;
      const points = this.overviewCamera?.bounds;
      if (!points || points.length < 2 || typeof wx.createMapContext !== 'function') return;
      // On return the scale attribute rounds to an integer. Native fitting keeps
      // the fractional zoom and animates back to the original padded bounds.
      wx.createMapContext('route-map', this).includePoints({points, padding:[0,0,0,0]});
    });
  },
  onHide() { this.cameraSequence++; },
  onUnload() { this.cameraSequence++; this.navigationAttempt = null; },
  cameraPatch(point, initialView) {
    const home = this.overviewCamera;
    if (!home) return {};
    const center = point || home.center, includePoints = point ? [] : home.points;
    const viewPatch = initialView
      ? {view:{...initialView, center, includePoints}}
      : {'view.center':center, 'view.includePoints':includePoints};
    return {...viewPatch, mapIncludePoints:point ? [] : home.bounds, scale:point ? 16 : home.scale, focused:!!point};
  },
  checkinHere(e) {
    const {view, selected, leg} = this.data;
    const point = e.currentTarget.dataset.target === 'leg' ? leg?.pointId : selected?.pointId;
    if (view?.routeId && point) pushOnce(this, wx, '/pages/checkins/checkins?id=' + view.routeId + '&point=' + point);
  },
  select(pointId, afterRender) {
    const request = ++this.cameraSequence;
    this.setData(this.selectionPatch(pointId, this.data.view), () => {
      if (request === this.cameraSequence && !this.data.guideOpen && this.data.selected?.pointId === pointId) {
        afterRender?.();
      }
    });
  },
  selectionPatch(pointId, view, initial = false) {
    const result = maps.pointDetail(pointId);
    if (!result.ok) return {selected:null, message:result.message};
    const selected = {...result.data, noticeDisplay:noticeOf(result.data.notice)};
    // The last visible card stays inside its clipping region while it folds away.
    const content = {selected, previewStop:selected};
    if (!view || !view.markers.some(m => m.pointId === pointId)) {
      return {...content, message:'该点位暂缺可展示的线上坐标'};
    }
    const camera = this.cameraPatch(selected.coordinates, initial ? view : null);
    return {...camera, ...content, message:''};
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
    this.updateCamera({...this.cameraPatch(coord?{latitude:coord.latitude,longitude:coord.longitude}:null),selected:null,legIndex:index,leg, tripFinished: index === stops.length,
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
    let message;
    try { message = (await maps.openPoint(pointId)).message; }
    catch (_) { message = '地图未能打开，请稍后重试'; }
    if (this.navigationAttempt !== attempt) return;
    this.navigationAttempt = null;
    this.setData({message, navBusy:false});
  }
}));
