const account = require('../../services/account');

Page({
  data:{ready:false, busy:false, message:'', signed:false, checking:false, privacy:false},
  async onLoad(options = {}) {
    this.fromMine = options.from === 'mine';
    this.live = true;
    if (!account.current()) {
      if (!this.fromMine && account.guest()) this.enter();
      else this.setData({ready:true});
      return;
    }
    const attempt = this.request = {};
    this.setData({checking:true});
    let result;
    try { result = await account.verify(); }
    catch (_) { result = {ok:false}; }
    if (!this.live || this.request !== attempt) return;
    if (result.ok && !this.fromMine) { this.enter(); return; }
    this.setData({
      ready:true, checking:false, signed:result.ok,
      message:result.ok || result.status === 401 ? '' : '暂时无法验证登录状态，你可以先逛逛。'
    });
  },
  onUnload() { this.live = false; this.request = null; },
  enter() {
    if (!this.live || this.leaving) return;
    this.leaving = true;
    const attempt = this.request = {};
    const fail = () => {
      if (!this.live || this.request !== attempt) return;
      this.request = null;
      this.leaving = false;
      this.setData({ready:true, busy:false, checking:false, signed:!!account.current(), message:'页面未打开，请重试。'});
    };
    try {
      if (this.fromMine && getCurrentPages().length > 1) wx.navigateBack({delta:1, fail});
      else wx.reLaunch({url:'/pages/home/home', fail});
    } catch (_) { fail(); }
  },
  async changeSession(signIn) {
    if (!this.live || this.leaving || this.data.busy || this.data.checking) return;
    const attempt = this.request = {};
    this.setData({busy:true, message:''});
    let result;
    try { result = await (signIn ? account.login() : account.logout()); }
    catch (_) { result = {ok:false}; }
    if (!this.live || this.request !== attempt) return;
    if (result.ok) {
      wx.showToast(signIn ? {title:'已登录', icon:'success'} : {title:'已退出登录', icon:'none'});
      this.enter();
      return;
    }
    this.setData({busy:false, message:result.message || (signIn ? '登录失败，请重试' : '退出失败，请重试')});
  },
  signIn(){return this.changeSession(true);},
  signOut(){return this.changeSession(false);},
  browse(){
    if (!this.live || this.leaving || this.data.busy) return;
    account.rememberGuest();
    this.enter();
  },
  togglePrivacy(){this.setData({privacy:!this.data.privacy});}
});
