const {pushOnce, shareRoute} = require('../../services/navigation');
const {openMainTab} = require('../../services/main-tabs');
const {withMotion} = require('../../services/motion');
const {coverOf, difficultyOf, noticeOf} = require('../../services/route-presentation');
const {routePhoto, pointPhoto, duration} = require('../../services/visuals');
const {primaryArea} = require('../../contracts/areas');
const repo = require('../../services/catalog');
const favorites = require('../../services/favorites');
const history = require('../../services/history');

function prepareRoute(route) {
  if (!route) return null;
  route.noticeDisplay = noticeOf(route.notice);
  for (const stop of route.stops) {
    stop.point.noticeDisplay = noticeOf(stop.point.notice);
    const photo = pointPhoto(stop.pointId);
    stop.photo = photo?.path || '';
    stop.photoLabel = photo?.label || '';
  }
  return route;
}

function favoriteState(id) {
  try { return {saved:favorites.list({strict:true}).includes(id), message:''}; }
  catch (error) { return {message:error.message}; }
}

Page(withMotion({
  data:{
    ready:false, route:null, saved:false, message:'', cover:'', coverFailed:false,
    areaText:'', difficulty:'', photoLabel:'', sourcesOpen:false
  },
  onLoad({id}) {
    this.id = id;
    this.justLoaded = true;
    this.refresh(true);
  },
  onShow() {
    if (this.justLoaded) { this.justLoaded = false; return; }
    if (this.catalogGeneration !== repo.generation()) { this.refresh(); return; }
    if (!this.data.route) return;
    const state = favoriteState(this.id);
    if (state.message !== this.data.message || ('saved' in state && state.saved !== this.data.saved)) {
      this.setData(state);
    }
  },
  refresh(recordVisit = false) {
    this.catalogGeneration = repo.generation();
    const route = prepareRoute(repo.detail(this.id));
    const state = route ? favoriteState(this.id) : {saved:false, message:''};
    if (route && recordVisit) {
      const result = history.record(this.id);
      if (!result.ok) state.message = result.message;
    }
    this.setData({
      ready:true, route, ...state, durationText:route ? duration(route.totalMinutes) : '',
      cover:coverOf(route), coverFailed:false, photoLabel:routePhoto(route)?.label || '',
      areaText:primaryArea(route?.profile?.area), difficulty:difficultyOf(route)
    });
  },
  pointPhotoError(e) {
    const index = this.data.route?.stops.findIndex(stop => stop.pointId === e.currentTarget.dataset.id);
    if (index >= 0) this.setData({['route.stops[' + index + '].photo']:''});
  },
  coverError(){this.setData({coverFailed:true});},
  favorite() {
    if (!this.data.route) return;
    try {
      const saved = favorites.toggle(this.id);
      this.setData({saved, message:''});
      wx.showToast({title:saved ? '已收藏' : '已取消', icon:'none'});
    } catch (error) { this.setData({message:error.message || '收藏保存失败，请稍后重试'}); }
  },
  toggleSources(){this.setData({sourcesOpen:!this.data.sourcesOpen});},
  pointMap(e) {
    const id = e.currentTarget.dataset.id;
    if (this.data.route?.stops.some(stop => stop.pointId === id)) {
      pushOnce(this, wx, '/pages/map/map?id=' + this.id + '&point=' + id);
    }
  },
  map(){if(this.data.route) pushOnce(this, wx, '/pages/map/map?id=' + this.id);},
  checkin(){if(this.data.route) pushOnce(this, wx, '/pages/checkins/checkins?id=' + encodeURIComponent(this.id));},
  onShareAppMessage(){return shareRoute(this.data.route);},
  routes(){openMainTab('routes');}
}));
