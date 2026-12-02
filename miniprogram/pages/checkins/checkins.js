// E填充F5；D交互设计。当前只展示数据任务，不保存或上传照片。
const repo=require('../../services/catalog'),checkins=require('../../features/checkins');
Page({
 data:{route:null,tasks:[],message:'打卡保存、照片上传、进度与分享待实现'},
 onLoad(options){this.id=options.id;this.refresh();},
 onShow(){if(this.id)this.refresh();},
 refresh(){
  const route=repo.detail(this.id);
  this.setData({route,tasks:route?route.stops.map(s=>({
   pointId:s.pointId,name:s.point.name,photoTags:s.point.photoTags||[]
  })):[]});
 },
 record(e){
  const pointId=e.currentTarget.dataset.id;
  if(!this.data.route||!this.data.tasks.some(t=>t.pointId===pointId))return;
  const result=checkins.toggle({routeId:this.id,pointId});
  this.setData({message:result.message});
 },
 routes(){wx.switchTab({url:'/pages/routes/routes'});}
});
