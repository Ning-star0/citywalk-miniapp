// 组件只展示和发事件，收藏写入/跳转由页面负责。
const {primaryArea}=require('../../contracts/areas');
const {coverOf,difficultyOf}=require('../../services/route-presentation');
const themesOf=r=>r&&r.profile&&Array.isArray(r.profile.themes)&&r.profile.themes.length?r.profile.themes:(r&&r.tags)||[];
Component({
 properties:{route:{type:Object,value:null},variant:{type:String,value:''},saved:{type:Boolean,value:false}},
 data:{areaText:'',themeText:'',draft:false,cover:'',coverFailed:false,difficulty:'难度待补'},
 observers:{route(route){this.setData({areaText:route?primaryArea(route.profile&&route.profile.area):'',themeText:themesOf(route).slice(0,3).join(' · '),draft:!!route&&route.status==='draft',cover:coverOf(route),coverFailed:false,difficulty:difficultyOf(route)});}},
 methods:{
  open(){if(this.data.route)this.triggerEvent('open',{id:this.data.route.id});},
  favorite(){if(this.data.route)this.triggerEvent('favorite',{id:this.data.route.id});},
  coverError(){this.setData({coverFailed:true});}
 }
});
