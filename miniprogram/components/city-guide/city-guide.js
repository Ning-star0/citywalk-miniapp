const guide=require('../../services/guide');
Component({
 properties:{routeId:{type:String,value:''},raised:{type:Boolean,value:false}},
 data:{visible:false,input:'',query:'',reply:'',routes:[],action:null,suggestions:['看夜景','亲子路线','使用地图','上传照片']},
 methods:{
  open(){this.setData({visible:true});this.triggerEvent('visibility',{open:true});},
  close(){this.setData({visible:false});this.triggerEvent('visibility',{open:false});},
  stop(){}, typing(e){this.setData({input:e.detail.value});},
  quick(e){this.respond(e.currentTarget.dataset.query);},
  send(){this.respond(this.data.input);},
  respond(query){const result=guide.answer(query,{routeId:this.properties.routeId});this.setData({query:String(query||'').slice(0,120),input:'',reply:result.text,routes:result.routes||[],action:result.action||null});},
  openRoute(e){const id=e.currentTarget.dataset.id;this.close();wx.navigateTo({url:'/pages/detail/detail?id='+encodeURIComponent(id)});},
  follow(){const action=this.data.action;if(!action)return;this.close();
   if(action.kind==='routes'||action.kind==='mine')wx.switchTab({url:'/pages/'+action.kind+'/'+action.kind});
   else if(action.kind==='map')wx.navigateTo({url:'/pages/map/map'+(action.id?'?id='+encodeURIComponent(action.id):'')});
   else if(action.kind==='checkin')wx.navigateTo({url:'/pages/checkins/checkins?id='+encodeURIComponent(action.id)});
  }
 }
});
