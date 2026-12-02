const repo=require('../../services/catalog'),config=require('../../config');
Page({
 data:{keyword:'',district:'全部',metroStation:'全部',theme:'全部',maxMinutes:0,includeDrafts:config.includeDrafts,
  districts:[],metros:[],themes:[],durations:[{label:'全部耗时',value:0},{label:'90分钟内',value:90},{label:'120分钟内',value:120}],results:[]},
 onShow(){const pending=getApp().globalData.pendingFilter;if(pending){this.setData({district:pending.district||'全部'});delete getApp().globalData.pendingFilter;}this.refresh();},
 refresh(){this.setData({...repo.facets({includeDrafts:this.data.includeDrafts}),results:repo.list(this.data)});},
 search(e){this.setData({keyword:e.detail.value});this.refresh();},
 filter(e){const {key,value}=e.currentTarget.dataset;if(!['district','metroStation','theme','maxMinutes'].includes(key))return;this.setData({[key]:value});this.refresh();},
 reset(){this.setData({keyword:'',district:'全部',metroStation:'全部',theme:'全部',maxMinutes:0});this.refresh();},
 open(e){wx.navigateTo({url:'/pages/detail/detail?id='+e.detail.id});}
});
