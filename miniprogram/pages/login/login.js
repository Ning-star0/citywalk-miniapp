const account=require('../../services/account');
Page({
 data:{busy:false,message:'',signed:false,checking:false,privacy:false},
 async onLoad(options={}){
  this.fromMine=options.from==='mine';this.live=true;
  const cached=account.current();
  if(!cached){if(!this.fromMine&&account.guest())this.enter();return;}
  this.setData({checking:true});
  const r=await account.verify();
  if(!this.live)return;
  this.setData({checking:false,signed:r.ok,message:r.ok||r.status===401?'':'暂时无法验证登录状态，你可以先逛逛。'});
  if(r.ok&&!this.fromMine)this.enter();
 },
 onUnload(){this.live=false;},
 enter(){
  if(this.fromMine && getCurrentPages().length>1)wx.navigateBack({delta:1});
  else wx.reLaunch({url:'/pages/home/home'});
 },
 async signIn(){
  if(this.data.busy||this.data.checking)return;
  this.setData({busy:true,message:''});const r=await account.login();
  if(!this.live)return;
  this.setData({busy:false,message:r.ok?'':r.message||'登录失败，请重试'});
  if(r.ok){wx.showToast({title:'已登录',icon:'success'});this.enter();}
 },
 browse(){if(this.data.busy)return;account.rememberGuest();this.enter();},
 togglePrivacy(){this.setData({privacy:!this.data.privacy});},
 async signOut(){
  if(this.data.busy)return;this.setData({busy:true,message:''});
  const r=await account.logout();if(!this.live)return;
  this.setData({busy:false,signed:!r.ok,message:r.ok?'':r.message||'退出失败，请重试'});
  if(r.ok){wx.showToast({title:'已退出登录',icon:'none'});this.enter();}
 }
});
