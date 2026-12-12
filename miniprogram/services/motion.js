// Retained pages should resume in place, without replaying their entry motion.
function withMotion(definition) {
  const {onShow, onHide, onUnload} = definition;
  return {
    openGuide() {
      if (this.pageHidden || this.pageDisposed || this.pendingNavigation) return;
      this.selectComponent('#city-guide')?.open();
    },
    ...definition,
    data:{...definition.data, motionClass:'motion-page-enter'},
    onShow(...args) {
      if (this.shown && this.data.motionClass) this.setData({motionClass:''});
      this.shown = true;
      this.pageHidden = false;
      this.pendingNavigation = null;
      return onShow?.apply(this, args);
    },
    onHide(...args) {
      this.pageHidden = true;
      // Clear the marker offscreen to avoid a style write on return.
      if (this.data.motionClass) this.setData({motionClass:''});
      return onHide?.apply(this, args);
    },
    onUnload(...args) {
      this.pageDisposed = true;
      this.pendingNavigation = null;
      return onUnload?.apply(this, args);
    }
  };
}
module.exports = {withMotion};
