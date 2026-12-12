const {openMainTab} = require('../../services/main-tabs');
const {shareRoute} = require('../../services/navigation');
const {withMotion} = require('../../services/motion');
const {coverOf} = require('../../services/route-presentation');
const repo = require('../../services/catalog');
const checkins = require('../../features/checkins/index.js');
const photos = require('../../features/photos/index.js');
const cards = require('../../features/share-card/index.js');

function confirmRemoval(title, content) {
  return new Promise(resolve => wx.showModal({
    title, content, confirmText:'删除', confirmColor:'#a74332',
    success:result => resolve(result.confirm), fail:() => resolve(false)
  }));
}

function sameIds(a, b) {
  return a.length === b.length && a.every((id, index) => b[index] === id);
}

// Send the directory only once per catalog version. Returning from an image
// viewer or toggling a check-in should leave the other rows and cover intact.
function journalPatch(page, initial) {
  const version = repo.generation();
  const rebuild = !!initial || version !== page.catalogGeneration;
  if (rebuild) {
    page.directory = repo.detail(page.id);
    page.catalogGeneration = version;
  }
  const route = page.directory;
  const patch = {};
  let records = [], error = '';
  try { records = checkins.list().filter(row => row.routeId === page.id); }
  catch (e) { error = e.message; }
  const byPoint = new Map(records.map(row => [row.pointId, row]));
  const stops = route?.stops || [];
  const done = stops.filter(stop => byPoint.has(stop.pointId)).map(stop => stop.pointId);
  const progress = route && !error ? {completed:done.length, total:stops.length, pointIds:done} : null;
  const before = page.data.progress;
  if (rebuild || !!before !== !!progress || (progress && !sameIds(before.pointIds, done))) {
    patch.progress = progress;
    patch.progressPercent = progress?.total ? Math.round(100 * done.length / stops.length) : 0;
    patch.posterPath = '';
  }
  if (error) patch.message = error;
  else if (page.readError && page.data.message === page.readError) patch.message = '';
  page.readError = error;

  if (rebuild) {
    patch.ready = true;
    patch.route = route ? {id:route.id, name:route.name} : null;
    patch.cover = coverOf(route);
    patch.tasks = stops.map(({pointId, order, point}) => ({
      pointId, order, name:point.name, photoTags:point.photoTags || [],
      photoIds:byPoint.get(pointId)?.photoIds || [], completed:byPoint.has(pointId)
    }));
    const target = stops.find(stop => stop.pointId === initial?.point);
    if (initial) page.scrollOnReady = target?.pointId;
    if (initial || !stops.some(stop => stop.pointId === page.data.expandedId)) {
      patch.expandedId = (target || stops.find(stop => !byPoint.has(stop.pointId)) || stops[0])?.pointId || '';
    }
  } else {
    page.data.tasks.forEach((task, index) => {
      const record = byPoint.get(task.pointId);
      const ids = record?.photoIds || [];
      if (task.completed !== !!record) patch['tasks[' + index + '].completed'] = !!record;
      if (!sameIds(task.photoIds, ids)) {
        patch['tasks[' + index + '].photoIds'] = ids;
        patch.posterPath = '';
      }
    });
  }
  return patch;
}

const idle = {busy:false, operation:''};
Page(withMotion({
  data:{
    ...idle, ready:false, route:null, tasks:[], progress:null, message:'',
    expandedId:'', feedbackId:'', posterVisible:false, posterPath:'', cover:'', progressPercent:0
  },
  onLoad(options) {
    this.id = options.id;
    this.justLoaded = true;
    this.refresh(options);
    this.showShareOnReady = !this.scrollOnReady && options.section === 'share';
  },
  onShow() {
    if (!this.id) return;
    if (!this.justLoaded) this.refresh();
    this.justLoaded = false;
    if (!this.data.busy) this.cleanup();
  },
  onReady() {
    if (this.showShareOnReady) wx.pageScrollTo({selector:'#journey-card', duration:240});
    else if (this.scrollOnReady) wx.pageScrollTo({selector:'#stop-' + this.scrollOnReady, offsetTop:-12, duration:240});
  },
  expand(e) {
    const id = e.currentTarget.dataset.id;
    if (!this.data.busy) this.setData({expandedId:this.data.expandedId === id ? '' : id});
  },
  refresh(initial) {
    const patch = journalPatch(this, initial);
    if (Object.keys(patch).length) this.setData(patch);
  },
  applyResult(result, feedbackId) {
    if (this.pageDisposed) return;
    this.cleaning = null;
    this.setData({...idle, feedbackId, message:result.message, ...(result.ok ? journalPatch(this) : {})});
  },
  async record(e) {
    if (this.data.busy) return;
    const pointId = e.currentTarget.dataset.id;
    const task = this.data.tasks.find(t => t.pointId === pointId);
    if (!this.data.route || !task) return;
    if (task.photoIds.length) {
      this.setData({busy:true});
      const confirmed = await confirmRemoval('取消这站打卡？','这会同时删除该站的 ' + task.photoIds.length + ' 张照片。');
      if (this.pageDisposed) return;
      if (!confirmed) { this.setData(idle); return; }
    }
    const result = checkins.toggle({routeId:this.id, pointId});
    this.applyResult(result, pointId);
    if (result.ok && !result.data.checked) this.cleanup();
  },
  async cleanup() {
    const task = this.cleaning = {};
    const result = await photos.drainGarbage();
    if (this.pageDisposed || this.cleaning !== task || this.data.busy) return;
    if (!result.ok) this.setData({message:result.message});
  },
  async upload(e) {
    if (this.data.busy) return;
    const pointId = e.currentTarget.dataset.id;
    this.cleaning = null;
    this.setData({busy:true, operation:'upload', feedbackId:pointId, message:''});
    let result;
    try { result = await photos.upload({routeId:this.id, pointId}); }
    catch (_) { result = {ok:false, message:'照片上传失败，请重试'}; }
    this.applyResult(result, pointId);
  },
  async previewPhoto(e) {
    if (this.data.busy) return;
    this.cleaning = null;
    this.setData({busy:true, operation:'preview', feedbackId:e.currentTarget.dataset.id, message:''});
    let message = '';
    try {
      const result = await photos.download(e.currentTarget.dataset.photo);
      if (this.pageDisposed || this.pageHidden) return;
      if (result.ok) wx.previewImage({urls:[result.data.filePath]});
      else message = result.message;
    } catch (_) { message = '无法预览照片，请重试'; }
    finally { if (!this.pageDisposed) this.setData({...idle, message}); }
  },
  async removePhoto(e) {
    if (this.data.busy) return;
    this.cleaning = null;
    const {id:pointId, photo:photoId} = e.currentTarget.dataset;
    this.setData({busy:true, operation:'remove', feedbackId:pointId, message:''});
    const confirmed = await confirmRemoval('删除这张照片？','打卡记录会保留。');
    if (this.pageDisposed) return;
    if (!confirmed) { this.setData(idle); return; }
    const result = checkins.removePhoto({routeId:this.id, pointId, photoId});
    this.applyResult(result, pointId);
    if (result.ok) this.cleanup();
  },
  async shareCard() {
    if (this.data.busy) return;
    this.cleaning = null;
    const ready = cards.model(this.id);
    if (!ready.ok) { this.setData({feedbackId:'share', message:ready.message}); return; }
    await new Promise(resolve => this.setData({
      feedbackId:'share', message:'', busy:true, operation:'share', posterVisible:true
    }, resolve));
    if (this.pageDisposed) return;
    let result;
    try { result = await cards.generate(this.id, this); }
    catch (_) { result = {ok:false, message:'卡片生成失败，请重试'}; }
    if (this.pageDisposed) return;
    const path = result.ok ? result.data.filePath : '';
    this.setData({...idle, message:result.message, posterVisible:false, posterPath:path}, () => {
      if (path && !this.pageDisposed && !this.pageHidden && this.data.posterPath === path && wx.pageScrollTo) {
        wx.pageScrollTo({selector:'#journey-poster', duration:240});
      }
    });
  },
  previewCard(){if(this.data.posterPath) wx.previewImage({urls:[this.data.posterPath]});},
  async saveCard() {
    if (this.data.busy) return;
    this.cleaning = null;
    this.setData({busy:true, operation:'save', feedbackId:'share', message:''});
    const result = await cards.save(this.data.posterPath);
    if (!this.pageDisposed) this.setData({...idle, message:result.message});
  },
  onShareAppMessage(){return shareRoute(this.data.route);},
  routes(){openMainTab('routes');}
}));
