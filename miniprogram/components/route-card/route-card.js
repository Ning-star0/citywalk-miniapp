// D维护展示；E订阅open事件。组件不进行页面跳转。
Component({properties:{route:{type:Object,value:null}},methods:{
  open(){if(this.data.route)this.triggerEvent('open',{id:this.data.route.id});}
}});
