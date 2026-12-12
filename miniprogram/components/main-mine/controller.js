const {pushOnce}=require('../../services/navigation');
const account=require('../../services/account');
const {card}=require('../../services/route-presentation');
const {media}=require('../../services/visuals');
const repo=require('../../services/catalog'),favorites=require('../../services/favorites'),checkins=require('../../features/checkins/index.js'),update=require('../../features/update/index.js'),history=require('../../services/history');
function localDate(value) {
 const date = new Date(value);
 if (!Number.isFinite(date.getTime())) return '';
 const time = [date.getHours(),date.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
 return (date.getMonth()+1)+'月'+date.getDate()+'日 '+time;
}
module.exports = (wx, getApp) => ({
 data:{signed:false,mineTab:'saved',creditsOpen:false,aboutOpen:false,media:[],routes:[],checkins:[],history:[],metadata:null,message:'',busy:false,favoritesUnavailable:false},
 onShow(){
  const state=getApp().globalData;
  let mineTab = this.data.mineTab;
  if(['saved','checkins','history'].includes(state.pendingMineTab)){
   mineTab=state.pendingMineTab;
   delete state.pendingMineTab;
  }
  this.refresh(mineTab);
 },
 refresh(mineTab=this.data.mineTab){
  const messages=[];let records=[],visits=[],saved=[],favoritesUnavailable=false;
  try{records=checkins.list();}catch(e){messages.push(e.message);}
  try{visits=history.list();}catch(e){messages.push(e.message);}
  try{saved=favorites.list({strict:true});}catch(e){messages.push(e.message);favoritesUnavailable=true;}
  const byRoute=new Map();const detail=id=>{if(!byRoute.has(id))byRoute.set(id,repo.detail(id));return byRoute.get(id);};
  this.setData({mineTab,signed:!!account.current(),routes:saved.map(id=>{const route=detail(id);return route?card(route,true):{id,unavailable:true};}),favoritesUnavailable,metadata:repo.metadata(),
   checkins:records.map(r=>{const route=detail(r.routeId),stop=route&&route.stops.find(s=>s.pointId===r.pointId);return {...r,dateLabel:localDate(r.createdAt),routeName:route?route.name:'已下架路线',pointName:r.pointId?(stop?stop.point.name:'已下架点位'):'路线打卡'};}),
   history:visits.map(r=>{const route=detail(r.routeId);return {...r,dateLabel:localDate(r.viewedAt),name:route?route.name:'已下架路线'};}),message:messages.join('；')});
 },
 accountPage(){pushOnce(this,wx,'/pages/login/login?from=mine');},
 favorite(e){const id=e.detail&&e.detail.id||e.currentTarget&&e.currentTarget.dataset.id;try{favorites.toggle(id);this.refresh();}catch(error){this.setData({message:error.message||'收藏保存失败，请稍后重试'});}},
 open(e){const id=e.detail&&e.detail.id||e.currentTarget&&e.currentTarget.dataset.id;if(!repo.detail(id)){wx.showToast({title:'这条路线已下架',icon:'none'});return;}pushOnce(this,wx,'/pages/detail/detail?id='+encodeURIComponent(id));},
 openRecord(e){
  const {id,point}=e.currentTarget.dataset;
  if(!repo.detail(id)){wx.showToast({title:'这条路线已下架',icon:'none'});return;}
  pushOnce(this,wx,'/pages/checkins/checkins?id='+encodeURIComponent(id)+(point?'&point='+encodeURIComponent(point):''));
 },
 changeTab(e){const value=e.currentTarget.dataset.tab;if(value!==this.data.mineTab && ['saved','checkins','history'].includes(value))this.setData({mineTab:value});},
 browse(){this.triggerEvent('tabselect', {id: 'routes'});},
 toggleAbout(){this.setData({aboutOpen:!this.data.aboutOpen});},
 toggleCredits(){this.setData({creditsOpen:!this.data.creditsOpen,...(!this.data.media.length?{media}:{})});},
 copyCredit(e){const {id,kind}=e.currentTarget.dataset;const item=media.find(m=>m.id===id);if(item&&['source','licenseUrl'].includes(kind))wx.setClipboardData({data:item[kind]});},
 async update(){if(this.data.busy)return;this.setData({busy:true});try{const result=await update.refresh();if(result.ok)this.refresh();this.setData({message:result.message});}catch(_){this.setData({message:'更新失败，已保留原数据'});}finally{this.setData({busy:false});}}
});
