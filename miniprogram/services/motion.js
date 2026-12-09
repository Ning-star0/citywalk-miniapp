// Two equivalent keyframe names let a retained page animate again on return.
function withMotion(definition) {
 const onShow = definition.onShow;
 const prefix = 'motion-page-';
 return {
  ...definition,
  data: {...definition.data, motionClass: ''},
  onShow(...args) {
   const result = onShow && onShow.apply(this, args);
   this.setData({motionClass: prefix + (this.data.motionClass === prefix + 'a' ? 'b' : 'a')});
   return result;
  }
 };
}
module.exports = {withMotion};
