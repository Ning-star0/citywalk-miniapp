const { openMainTab } = require('../../services/main-tabs');
const guide = require('../../services/guide-agent');
const CLOSE_DURATION_MS = 235; // Allow a frame after the 200ms exit before dropping the chat.
Component({
 properties:{embedded:{type:Boolean,value:false},routeId:{type:String,value:''},raised:{type:Boolean,value:false}},
 data:{closing:false,visible:false,input:'',query:'',reply:'',routes:[],action:null,personal:false,busy:false,mode:'',history:[],anchor:'',suggestions:['推荐夜景路线','继续上次的路线','查看我的收藏']},
 lifetimes:{detached(){this.ticket=(this.ticket||0)+1;this.cancelClose();}},
 pageLifetimes:{
  hide(){
   if (!this.data.visible) return;
   this.cancelClose();
   this.resetChat({visible:false,closing:false});
   this.triggerEvent('visibility',{open:false});
  }
 },
 methods:{
  resetChat(state = {}) {
   this.resumePlan=null;
   this.ticket=(this.ticket||0)+1;
   this.session='walk-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
   this.setData({personal:false,busy:false,input:'',query:'',reply:'',action:null,routes:[],mode:'',history:[],anchor:'',...state});
  },
  personalChange(e){
   const enabled=!!e.detail.value;
   if(enabled && this.resumePlan && this.data.visible && !this.data.closing){
    const resume=this.resumePlan;this.resumePlan=null;
    const r=resume();this.setData({personal:true,reply:r.text,routes:r.routes||[],action:r.action||null});return;
   }
   this.resetChat({personal:enabled});
  },
  cancelClose() {
   if (this.closeTimer && typeof clearTimeout === 'function') clearTimeout(this.closeTimer);
   this.closeTimer = null;
  },
  open() {
   if (this.data.visible && !this.data.closing) return;
   this.cancelClose();
   this.resetChat({visible:true,closing:false});
   this.triggerEvent('visibility', {open:true});
  },
  close(after) {
   if (!this.data.visible || this.data.closing) return;
   this.ticket=(this.ticket||0)+1;
   this.setData({closing:true});
   const finish = () => {
    this.closeTimer = null;
    this.resetChat({visible:false,closing:false});
    this.triggerEvent('visibility', {open:false});
    if (typeof after === 'function') after();
   };
   if (typeof setTimeout === 'function') this.closeTimer = setTimeout(finish, CLOSE_DURATION_MS);
   else finish();
  },
  dismissGesture(){this.close();},
  stop(){}, typing(e){this.setData({input:e.detail.value});},
  quick(e){this.respond(e.currentTarget.dataset.query);},
  send(){if(this.data.input.trim())this.respond(this.data.input);},
  async respond(query){
   const q=String(query||'').trim().slice(0,280);
   if(!q||this.data.busy||this.data.closing)return;
   const ticket=this.ticket=(this.ticket||0)+1;
   const current=()=>this.ticket===ticket && this.data.visible && !this.data.closing;
   this.resumePlan=null;
   const previous=this.data.query, lastIds=this.data.routes.map(r=>r.id);
   const history=this.data.reply?[...this.data.history,{id:ticket,q:previous,a:this.data.reply}].slice(-3):this.data.history;
   this.setData({busy:true,query:q,input:'',history,reply:'',action:null,routes:[],mode:'',anchor:''});
   try{
    const r=await guide.answer(q,{previous,lastIds,routeId:this.properties.routeId,personal:this.data.personal,session:this.session,current});
    if(current()&&r){this.resumePlan=r.resume||null;this.setData({busy:false,reply:r.text,routes:r.routes||[],action:r.action||null,mode:r.mode,anchor:'guide-latest'});}
   }catch(_){if(current())this.setData({reply:'这次没有查到结果，请重试。'});}
   finally{if(current()&&this.data.busy)this.setData({busy:false});}
  },
  openRoute(e){const id=e.currentTarget.dataset.id;this.close(()=>wx.navigateTo({url:'/pages/detail/detail?id='+encodeURIComponent(id)}));},
  follow(){const action=this.data.action;if(!action)return;this.close(()=>{
   if(action.kind==='routes'||action.kind==='mine'){
    if(action.filter)getApp().globalData.pendingFilter=action.filter;
    if(action.tab)getApp().globalData.pendingMineTab=action.tab;
    openMainTab(action.kind);
   }
   else if(action.kind==='map')wx.navigateTo({url:'/pages/map/map'+(action.id?'?id='+encodeURIComponent(action.id)+(action.point?'&point='+encodeURIComponent(action.point):''):'')});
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
