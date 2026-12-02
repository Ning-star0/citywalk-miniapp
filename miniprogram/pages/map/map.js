const maps=require('../../services/map'), repo=require('../../services/catalog');
Page({
  data:{view:null,stops:[],message:''},
  onLoad(options){const result=maps.routeView(options.id);if(!result.ok){this.setData({message:result.message});return;}
    this.setData({view:result.data,stops:repo.detail(options.id).stops});},
  async navigate(e){try{const result=await maps.openPoint(e.currentTarget.dataset.id);this.setData({message:result.message});}
    catch(_){this.setData({message:'导航失败，请稍后重试'});}}
});
