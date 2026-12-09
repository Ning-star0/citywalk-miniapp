const { openMainTab } = require('../../services/main-tabs');
const {withMotion}=require('../../services/motion');
const {coverOf}=require('../../services/route-presentation');
const repo=require('../../services/catalog'),checkins=require('../../features/checkins/index.js'),photos=require('../../features/photos/index.js'),cards=require('../../features/share-card/index.js');
Page(withMotion({
 data:{route:null,tasks:[],progress:null,message:'',busy:false,posterVisible:false,posterPath:'',cover:'',progressPercent:0},
 onLoad(options){this.alive=true;this.id=options.id;this.refresh();},
 onShow(){if(this.id){this.refresh();this.cleanup();}},
 onUnload(){this.alive=false;},
 refresh(){
  const route=repo.detail(this.id);
  const result=route?checkins.progress(this.id):null;
  const done=new Set(result&&result.ok?result.data.pointIds:[]);
  let records=[];try{records=checkins.list();}catch(_){}
  this.setData({route,cover:coverOf(route),progressPercent:result&&result.ok&&result.data.total?Math.round(result.data.completed/result.data.total*100):0,progress:result&&result.ok?result.data:null,
   tasks:route?route.stops.map(s=>{const record=records.find(r=>r.routeId===route.id&&r.pointId===s.pointId);return {order:s.order,pointId:s.pointId,name:s.point.name,photoTags:s.point.photoTags||[],photoIds:record&&record.photoIds||[],completed:done.has(s.pointId)};}):[]});
  if(result&&!result.ok)this.setData({message:result.message});
 },
 record(e){
  if(this.data.busy)return;
  const pointId=e.currentTarget.dataset.id;
  if(!this.data.route||!this.data.tasks.some(t=>t.pointId===pointId))return;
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
  this.setData({busy:true});
  try{
   const result=await photos.upload({routeId:this.id,pointId:e.currentTarget.dataset.id});
   if(this.alive){if(result.ok){this.setData({posterPath:''});this.refresh();}this.setData({message:result.message});}
  }finally{if(this.alive)this.setData({busy:false});}
 },
 async previewPhoto(e){
  if(this.data.busy)return;
  this.setData({busy:true});
  try{
   const result=await photos.download(e.currentTarget.dataset.photo);
   if(this.alive){if(result.ok)wx.previewImage({urls:[result.data.filePath]});else this.setData({message:result.message});}
  }finally{if(this.alive)this.setData({busy:false});}
 },
 async removePhoto(e){
  if(this.data.busy)return;
  const result=checkins.removePhoto({routeId:this.id,pointId:e.currentTarget.dataset.id,photoId:e.currentTarget.dataset.photo});
  this.setData({message:result.message,posterPath:''});
  if(result.ok){this.refresh();this.setData({busy:true});try{const cleaned=await photos.drainGarbage();if(this.alive)this.setData({message:cleaned.ok?'照片已删除':cleaned.message});}finally{if(this.alive)this.setData({busy:false});}}
 },
 async shareCard(){
  if(this.data.busy)return;
  const ready=cards.model(this.id);
  if(!ready.ok){this.setData({message:ready.message});return;}
  this.setData({busy:true});
  try{
   await new Promise(resolve=>this.setData({posterVisible:true},resolve));
   const result=await cards.generate(this.id,this);
   if(this.alive)this.setData({message:result.message,posterPath:result.ok?result.data.filePath:''});
  }finally{if(this.alive)this.setData({busy:false,posterVisible:false});}
 },
 previewCard(){if(this.data.posterPath)wx.previewImage({urls:[this.data.posterPath]});},
 async saveCard(){if(this.data.busy)return;this.setData({busy:true});try{const result=await cards.save(this.data.posterPath);if(this.alive)this.setData({message:result.message});}finally{if(this.alive)this.setData({busy:false});}},
 onShareAppMessage(){return this.data.route?{title:this.data.route.name,path:'/pages/detail/detail?id='+encodeURIComponent(this.id)}:{title:'贵阳城市微旅',path:'/pages/home/home'};},
 routes(){openMainTab('routes');}
}));
