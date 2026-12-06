const repo=require('../../services/catalog'),favorites=require('../../services/favorites'),checkins=require('../../features/checkins/index.js'),update=require('../../features/update/index.js'),history=require('../../services/history');
Page({
 data:{routes:[],checkins:[],history:[],metadata:null,message:'',busy:false},
 onShow(){this.refresh();},
 refresh(){
  const messages=[];let records=[],visits=[];
  try{records=checkins.list();}catch(e){messages.push(e.message);}
  try{visits=history.list();}catch(e){messages.push(e.message);}
  this.setData({routes:favorites.list().map(id=>repo.detail(id)).filter(Boolean),metadata:repo.metadata(),
   checkins:records.map(r=>{const route=repo.detail(r.routeId),stop=route&&route.stops.find(s=>s.pointId===r.pointId);return {...r,routeName:route?route.name:'已下架路线',pointName:r.pointId?(stop?stop.point.name:'已下架点位'):'路线打卡'};}),
   history:visits.map(r=>{const route=repo.detail(r.routeId);return {...r,name:route?route.name:'已下架路线'};}),message:messages.join('；')});
 },
 open(e){const id=e.detail&&e.detail.id||e.currentTarget&&e.currentTarget.dataset.id;if(!repo.detail(id)){wx.showToast({title:'这条路线已下架',icon:'none'});return;}wx.navigateTo({url:'/pages/detail/detail?id='+encodeURIComponent(id)});},
 async update(){if(this.data.busy)return;this.setData({busy:true});try{const result=await update.refresh();if(result.ok)this.refresh();this.setData({message:result.message});}catch(_){this.setData({message:'更新失败，已保留原数据'});}finally{this.setData({busy:false});}}
});
