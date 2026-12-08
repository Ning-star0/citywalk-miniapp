// Replay a short fade on tab return without timers or delaying page data.
function withMotion(definition){
 const show=definition.onShow;
 return {...definition,data:{...definition.data,motionClass:''},onShow(...args){
  const result=show&&show.apply(this,args);
  this.setData({motionClass:this.data.motionClass==='motion-page-a'?'motion-page-b':'motion-page-a'});
  return result;
 }};
}
module.exports={withMotion};
