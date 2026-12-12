const { openMainTab } = require('../../services/main-tabs');
const {withMotion}=require('../../services/motion');
const {coverOf}=require('../../services/route-presentation');
const repo=require('../../services/catalog'),checkins=require('../../features/checkins/index.js'),photos=require('../../features/photos/index.js'),cards=require('../../features/share-card/index.js');
function confirmRemoval(title, content) {
 return new Promise(resolve => wx.showModal({
  title, content, confirmText: '删除', confirmColor: '#a74332',
  success: result => resolve(result.confirm), fail: () => resolve(false)
 }));
}
Page(withMotion({
  openGuide(){this.selectComponent('#city-guide')?.open();},
 data:{ready:false,route:null,tasks:[],progress:null,message:'',busy:false, operation:'', expandedId:'', feedbackId:'', posterVisible:false,posterPath:'',cover:'',progressPercent:0},
 onLoad(options){this.alive=true;this.justLoaded=true;this.id=options.id;
  this.refresh(options);
  this.showShareOnReady=!this.scrollOnReady && options.section==='share';
 },
 onShow(){if(this.id){if(!this.justLoaded)this.refresh();this.justLoaded=false;this.cleanup();}},
 onReady(){
  if(this.showShareOnReady) wx.pageScrollTo({selector:'#journey-card',duration:240});
  else if(this.scrollOnReady) wx.pageScrollTo({selector:'#stop-'+this.scrollOnReady,offsetTop:-12,duration:240});
 },
 expand(e){
  const id=e.currentTarget.dataset.id;
  if(!this.data.busy)this.setData({expandedId:this.data.expandedId===id?'':id});
 },
 onUnload(){this.alive=false;},
 refresh(initial){
  const route=repo.detail(this.id);
  let records=[],error='';
  try{records=checkins.list().filter(r=>r.routeId===this.id);}catch(e){error=e.message;}
  const byPoint=new Map(records.map(r=>[r.pointId,r]));
  const done=new Set(route?route.stops.filter(s=>byPoint.has(s.pointId)).map(s=>s.pointId):[]);
  const progress=route&&!error?{completed:done.size,total:route.stops.length,pointIds:[...done]}:null;
  const selection = {};
  if(initial && route) {
   const target = route.stops.find(s=>s.pointId===initial.point);
   this.scrollOnReady = target?.pointId;
   selection.expandedId = (target || route.stops.find(s=>!done.has(s.pointId)) || route.stops[0])?.pointId || '';
  }
  this.setData({...selection,ready:true,route:route?{id:route.id,name:route.name}:null,cover:coverOf(route),progressPercent:progress?.total?Math.round(progress.completed/progress.total*100):0,progress,...(error?{message:error}:{}),
   tasks:route?route.stops.map(s=>{const record=byPoint.get(s.pointId);return {order:s.order,pointId:s.pointId,name:s.point.name,photoTags:s.point.photoTags||[],photoIds:record&&record.photoIds||[],completed:done.has(s.pointId)};}):[]});

 },
 async record(e){
  if(this.data.busy)return;
  const pointId=e.currentTarget.dataset.id;
  const task = this.data.tasks.find(t=>t.pointId===pointId);
  if(!this.data.route || !task)return;
  if(task.photoIds.length){
   this.setData({busy:true});
   const confirmed=await confirmRemoval('取消这站打卡？','这会同时删除该站的 '+task.photoIds.length+' 张照片。');
   if(!this.alive)return;
   this.setData({busy:false});
   if(!confirmed)return;
  }
  this.setData({feedbackId:pointId});
  const result=checkins.toggle({routeId:this.id,pointId});
  if(result.ok){this.setData({posterPath:''});this.refresh();if(!result.data.checked)this.cleanup();}
  this.setData({message:result.message});
 },
 async cleanup(){
  const result=await photos.drainGarbage();
  if(this.alive&&!result.ok)this.setData({message:result.message});
 },
 async upload(e){
  if(this.data.busy)return;
  this.setData({busy:true, operation:'upload', feedbackId:e.currentTarget.dataset.id, message:''});
  try{
   const result=await photos.upload({routeId:this.id,pointId:e.currentTarget.dataset.id});
   if(this.alive){if(result.ok){this.setData({posterPath:''});this.refresh();}this.setData({message:result.message});}
  }finally{if(this.alive)this.setData({busy:false, operation:''});}
 },
 async previewPhoto(e){
  if(this.data.busy)return;
  this.setData({busy:true, operation:'preview', feedbackId:e.currentTarget.dataset.id, message:''});
  try{
   const result=await photos.download(e.currentTarget.dataset.photo);
   if(this.alive){if(result.ok)wx.previewImage({urls:[result.data.filePath]});else this.setData({message:result.message});}
  }finally{if(this.alive)this.setData({busy:false, operation:''});}
 },
 async removePhoto(e){
  if(this.data.busy)return;
  this.setData({busy:true, operation:'remove', feedbackId:e.currentTarget.dataset.id, message:''});
  const confirmed=await confirmRemoval('删除这张照片？','打卡记录会保留。');
  if(!this.alive)return;
  this.setData({busy:false, operation:''});
  if(!confirmed)return;
  const result=checkins.removePhoto({routeId:this.id,pointId:e.currentTarget.dataset.id,photoId:e.currentTarget.dataset.photo});
  this.setData({message:result.message,posterPath:''});
  if(result.ok){this.refresh();this.setData({busy:true});try{const cleaned=await photos.drainGarbage();if(this.alive)this.setData({message:cleaned.ok?'照片已删除':cleaned.message});}finally{if(this.alive)this.setData({busy:false, operation:''});}}
 },
 async shareCard(){
  if(this.data.busy)return;
  this.setData({feedbackId:'share', message:''});
  const ready=cards.model(this.id);
  if(!ready.ok){this.setData({message:ready.message});return;}
  this.setData({busy:true, operation:'share'});
  try{
   await new Promise(resolve=>this.setData({posterVisible:true},resolve));
   const result=await cards.generate(this.id,this);
   if(this.alive)this.setData({message:result.message,posterPath:result.ok?result.data.filePath:''},()=>{if(this.alive && result.ok && typeof wx.pageScrollTo==='function')wx.pageScrollTo({selector:'#journey-poster',duration:240});});
  }finally{if(this.alive)this.setData({busy:false,operation:'',posterVisible:false});}
 },
 previewCard(){if(this.data.posterPath)wx.previewImage({urls:[this.data.posterPath]});},
 async saveCard(){if(this.data.busy)return;this.setData({busy:true, operation:'save', feedbackId:'share', message:''});try{const result=await cards.save(this.data.posterPath);if(this.alive)this.setData({message:result.message});}finally{if(this.alive)this.setData({busy:false, operation:''});}},
 onShareAppMessage(){return this.data.route?{title:this.data.route.name,path:'/pages/detail/detail?id='+encodeURIComponent(this.id)}:{title:'贵阳城市微旅',path:'/pages/home/home'};},
 routes(){openMainTab('routes');}
}));
