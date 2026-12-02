const repo=require('../../services/catalog'),favorites=require('../../services/favorites'),checkins=require('../../features/checkins');
Page({
 data:{route:null,saved:false,message:''},
 onLoad(options){this.id=options.id;this.refresh();},
 onShow(){if(this.id)this.refresh();},
 refresh(){const route=repo.detail(this.id);this.setData({route,saved:!!route&&favorites.list().includes(route.id)});},
 favorite(){if(!this.data.route)return;try{this.setData({saved:favorites.toggle(this.id)});wx.showToast({title:this.data.saved?'已收藏':'已取消',icon:'none'});}catch(_){wx.showToast({title:'保存失败，请检查存储空间',icon:'none'});}},
 map(){wx.navigateTo({url:'/pages/map/map?id='+this.id});},
 checkin(){const result=checkins.toggle({routeId:this.id});this.setData({message:result.message});},
 routes(){wx.switchTab({url:'/pages/routes/routes'});}
});
