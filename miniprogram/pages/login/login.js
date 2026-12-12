const account=require('../../services/account');
Page({
 data:{ready:false,busy:false,message:'',signed:false,checking:false,privacy:false},
 async onLoad(options={}){
  this.fromMine=options.from==='mine';this.live=true;
  const cached=account.current();
  if(!cached){
   if(!this.fromMine && account.guest()) this.enter();
   else this.setData({ready:true});
   return;
  }
  this.setData({checking:true});
  const r=await account.verify();
  if(!this.live||this.leaving)return;
  if(r.ok && !this.fromMine){this.enter();return;}
  this.setData({ready:true,checking:false,signed:r.ok,message:r.ok||r.status===401?'':'暂时无法验证登录状态，你可以先逛逛。'});
 },
 onUnload(){this.live=false;},
 enter(){
  if(this.leaving)return;this.leaving=true;
  const fail=()=>{this.leaving=false;if(this.live)this.setData({ready:true,busy:false,checking:false,signed:!!account.current(),message:'页面未打开，请重试。'});};
  if(this.fromMine && getCurrentPages().length>1)wx.navigateBack({delta:1,fail});
  else wx.reLaunch({url:'/pages/home/home',fail});
 },
 async signIn(){
  if(this.leaving||this.data.busy||this.data.checking)return;
  this.setData({busy:true,message:''});const r=await account.login();
  if(!this.live||this.leaving)return;
  if(r.ok){wx.showToast({title:'已登录',icon:'success'});this.enter();return;}
  this.setData({busy:false,message:r.message||'登录失败，请重试'});
 },
 browse(){if(this.leaving||this.data.busy)return;account.rememberGuest();this.enter();},
 togglePrivacy(){this.setData({privacy:!this.data.privacy});},
 async signOut(){
  if(this.leaving||this.data.busy)return;this.setData({busy:true,message:''});
  const r=await account.logout();if(!this.live||this.leaving)return;
  if(r.ok){wx.showToast({title:'已退出登录',icon:'none'});this.enter();return;}
  this.setData({busy:false,message:r.message||'退出失败，请重试'});
 }
});
