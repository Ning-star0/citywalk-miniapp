const {primaryArea}=require('../../contracts/areas');
const {coverOf,difficultyOf}=require('../../services/route-presentation');
const {routePhoto,duration}=require('../../services/visuals');
const themesOf=r=>r&&r.profile&&Array.isArray(r.profile.themes)&&r.profile.themes.length?r.profile.themes:(r&&r.tags)||[];
Component({
 properties:{groupedStatus:{type:Boolean,value:false},route:{type:Object,value:null},variant:{type:String,value:''},saved:{type:Boolean,value:false}},
 data:{areaText:'',themeText:'',draft:false,cover:'',coverFailed:false,difficulty:'难度待补',durationText:'',photoLabel:''},
 observers:{route(route){const photo=routePhoto(route),cover=coverOf(route);const values={areaText:route?primaryArea(route.profile&&route.profile.area):'',themeText:themesOf(route).slice(0,2).join(' / '),draft:!!route&&route.status==='draft',cover,coverFailed:cover===this.data.cover&&!!this.data.coverFailed,difficulty:difficultyOf(route),durationText:duration(route&&route.totalMinutes),photoLabel:photo?photo.label:''};
  const patch={};for(const key of Object.keys(values))if(this.data[key]!==values[key])patch[key]=values[key];
  if(Object.keys(patch).length)this.setData(patch);
 }},
 methods:{
  open(){if(this.data.route)this.triggerEvent('open',{id:this.data.route.id});},
  favorite(){if(this.data.route)this.triggerEvent('favorite',{id:this.data.route.id});},
  coverError(){this.setData({coverFailed:true});}
 }
});
