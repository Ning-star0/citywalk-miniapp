const {pushOnce}=require('../../services/navigation');
const { openMainTab } = require('../../services/main-tabs');
const {withMotion}=require('../../services/motion');
const {coverOf,difficultyOf,noticeOf}=require('../../services/route-presentation');
const {routePhoto,pointPhoto,duration}=require('../../services/visuals');
const {primaryArea}=require('../../contracts/areas');
const repo=require('../../services/catalog'),favorites=require('../../services/favorites'),history=require('../../services/history');
Page(withMotion({
  openGuide(){this.selectComponent('#city-guide')?.open();},
 data:{ready:false,route:null,saved:false,message:'',cover:'',coverFailed:false,areaText:'',difficulty:'',photoLabel:'', sourcesOpen:false},
 onLoad(options){this.id=options.id;this.refresh();this.justLoaded=true;if(this.data.route){const result=history.record(this.id);if(!result.ok)this.setData({message:result.message});}},
 onShow(){if(this.justLoaded){this.justLoaded=false;return;}
  if(this.catalogGeneration!==repo.generation()){this.refresh();return;}
  try{const saved=favorites.list({strict:true}).includes(this.id);if(saved!==this.data.saved||this.data.message)this.setData({saved,message:''});}
  catch(e){this.setData({message:e.message});}
 },
 refresh(){this.catalogGeneration=repo.generation();const route=repo.detail(this.id);if(route){route.noticeDisplay=noticeOf(route.notice);route.stops.forEach(stop=>{stop.point.noticeDisplay=noticeOf(stop.point.notice);const photo=pointPhoto(stop.pointId);stop.photo=photo?photo.path:'';stop.photoLabel=photo?photo.label:'';});}let saved=false,message='';try{saved=!!route&&favorites.list({strict:true}).includes(route.id);}catch(error){message=error.message;}this.setData({ready:true,route,saved,message,durationText:route?duration(route.totalMinutes):'',cover:coverOf(route),coverFailed:false,photoLabel:(routePhoto(route)||{}).label||'',areaText:primaryArea(route&&route.profile&&route.profile.area),difficulty:difficultyOf(route)});},
 pointPhotoError(e){
  const index=this.data.route.stops.findIndex(stop=>stop.pointId===e.currentTarget.dataset.id);
  if(index>=0)this.setData({['route.stops['+index+'].photo']:''});
 },
 coverError(){this.setData({coverFailed:true});},
 favorite(){if(!this.data.route)return;try{this.setData({saved:favorites.toggle(this.id)});wx.showToast({title:this.data.saved?'已收藏':'已取消',icon:'none'});}catch(error){this.setData({message:error.message||'收藏保存失败，请稍后重试'});}},
 toggleSources(){this.setData({sourcesOpen: !this.data.sourcesOpen});},
 pointMap(e){
  const id=e.currentTarget.dataset.id;
  if(this.data.route?.stops.some(stop=>stop.pointId===id)) pushOnce(this,wx,'/pages/map/map?id='+this.id+'&point='+id);
 },
 map(){pushOnce(this,wx,'/pages/map/map?id='+this.id);},
 checkin(){if(this.data.route)pushOnce(this,wx,'/pages/checkins/checkins?id='+encodeURIComponent(this.id));},
 onShareAppMessage(){return this.data.route?{title:this.data.route.name,path:'/pages/detail/detail?id='+encodeURIComponent(this.id)}:{title:'贵阳城市微旅',path:'/pages/home/home'};},
 routes(){openMainTab('routes');}
}));
