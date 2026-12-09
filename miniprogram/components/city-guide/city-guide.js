const { openMainTab } = require('../../services/main-tabs');
const guide = require('../../services/guide');
const CLOSE_DURATION_MS = 200; // Keep in sync with the exit animation in city-guide.wxss.
Component({
 properties:{routeId:{type:String,value:''},raised:{type:Boolean,value:false}},
 data:{closing:false,visible:false,input:'',query:'',reply:'',routes:[],action:null,suggestions:['看夜景','亲子路线','使用地图','上传照片']},
 lifetimes:{detached(){this.cancelClose();}},
 pageLifetimes:{hide(){this.cancelClose();this.setData({visible:false,closing:false});this.triggerEvent('visibility',{open:false});}},
 methods:{
  cancelClose() {
   if (this.closeTimer && typeof clearTimeout === 'function') clearTimeout(this.closeTimer);
   this.closeTimer = null;
  },
  open() {
   this.cancelClose();
   this.setData({visible:true, closing:false});
   this.triggerEvent('visibility', {open:true});
  },
  close(after) {
   if (!this.data.visible || this.data.closing) return;
   this.setData({closing:true});
   const finish = () => {
    this.closeTimer = null;
    this.setData({visible:false, closing:false});
    this.triggerEvent('visibility', {open:false});
    if (typeof after === 'function') after();
   };
   if (typeof setTimeout === 'function') this.closeTimer = setTimeout(finish, CLOSE_DURATION_MS);
   else finish();
  },
  stop(){}, typing(e){this.setData({input:e.detail.value});},
  quick(e){this.respond(e.currentTarget.dataset.query);},
  send(){if(this.data.input.trim())this.respond(this.data.input);},
  respond(query){const result=guide.answer(query,{routeId:this.properties.routeId});this.setData({query:String(query||'').slice(0,120),input:'',reply:result.text,routes:result.routes||[],action:result.action||null});},
  openRoute(e){const id=e.currentTarget.dataset.id;this.close(()=>wx.navigateTo({url:'/pages/detail/detail?id='+encodeURIComponent(id)}));},
  follow(){const action=this.data.action;if(!action)return;this.close(()=>{
   if(action.kind==='routes'||action.kind==='mine'){
    if(action.filter)getApp().globalData.pendingFilter=action.filter;
    if(action.tab)getApp().globalData.pendingMineTab=action.tab;
    openMainTab(action.kind);
   }
   else if(action.kind==='map')wx.navigateTo({url:'/pages/map/map'+(action.id?'?id='+encodeURIComponent(action.id):'')});
   else if(action.kind==='checkin'){
    const pages=typeof getCurrentPages==='function'?getCurrentPages():[];
    const current=pages[pages.length-1];
    if(current && current.route==='pages/checkins/checkins' && current.id===action.id){
     if(action.section==='share')wx.pageScrollTo({selector:'#journey-card',duration:230});
    }else wx.navigateTo({url:'/pages/checkins/checkins?id='+encodeURIComponent(action.id)+(action.section==='share'?'&section=share':'')});
   }
   });
  }
 }
});
