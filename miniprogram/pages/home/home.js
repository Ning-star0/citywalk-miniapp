// E统筹业务、组件与公共服务；D只交设计；C只负责地图。
const repo=require('../../services/catalog'),config=require('../../config');
Page({
 data:{city:'',version:'',routes:[],districts:[]},
 onShow(){const meta=repo.metadata();this.setData({city:meta.city,version:meta.datasetVersion,
  routes:repo.list({includeDrafts:config.includeDrafts}),districts:repo.facets({includeDrafts:config.includeDrafts}).districts.filter(d=>d!=='全部')});},
 open(e){wx.navigateTo({url:'/pages/detail/detail?id='+e.detail.id});},
 district(e){getApp().globalData.pendingFilter={district:e.currentTarget.dataset.value};wx.switchTab({url:'/pages/routes/routes'});},
 routes(){wx.switchTab({url:'/pages/routes/routes'});}
});
