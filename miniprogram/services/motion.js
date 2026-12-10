// Retained pages keep their visual state when returning from a map, photo or child page.
function withMotion(definition){
 const show=definition.onShow;
 return {...definition,data:{...definition.data,motionClass:'motion-page-enter'},
  onShow(...args){
   if(this.shown && this.data.motionClass)this.setData({motionClass:''});
   this.shown=true;
   return show && show.apply(this,args);
  }};
}
module.exports={withMotion};
