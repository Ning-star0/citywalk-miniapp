const repo=require('../../services/catalog'),favorites=require('../../services/favorites'),checkins=require('../../features/checkins'),update=require('../../features/update');
Page({
 data:{routes:[],checkins:[],message:'',busy:false},
 onShow(){this.refresh();},
 refresh(){this.setData({routes:favorites.list().map(id=>repo.detail(id)).filter(Boolean),checkins:checkins.list()});},
 open(e){wx.navigateTo({url:'/pages/detail/detail?id='+e.detail.id});},
 async update(){if(this.data.busy)return;this.setData({busy:true});try{const result=await update.refresh();this.setData({message:result.message});if(result.ok)this.refresh();}catch(_){this.setData({message:'更新失败，已保留原数据'});}finally{this.setData({busy:false});}}
});
