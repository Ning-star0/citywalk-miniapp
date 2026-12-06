// 本地点位打卡与进度；照片上传尚未接入。
const repo=require('../../services/catalog'),checkins=require('../../features/checkins');
Page({
 data:{route:null,tasks:[],progress:null,message:''},
 onLoad(options){this.id=options.id;this.refresh();},
 onShow(){if(this.id)this.refresh();},
 refresh(){
  const route=repo.detail(this.id);
  const result=route?checkins.progress(this.id):null;
  const done=new Set(result&&result.ok?result.data.pointIds:[]);
  this.setData({route,progress:result&&result.ok?result.data:null,
   tasks:route?route.stops.map(s=>({pointId:s.pointId,name:s.point.name,photoTags:s.point.photoTags||[],completed:done.has(s.pointId)})):[]});
  if(result&&!result.ok)this.setData({message:result.message});
 },
 record(e){
  const pointId=e.currentTarget.dataset.id;
  if(!this.data.route||!this.data.tasks.some(t=>t.pointId===pointId))return;
  const result=checkins.toggle({routeId:this.id,pointId});
  if(result.ok)this.refresh();
  this.setData({message:result.message});
 },
 routes(){wx.switchTab({url:'/pages/routes/routes'});}
});
