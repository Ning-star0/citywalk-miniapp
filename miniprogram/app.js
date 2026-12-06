const update=require('./features/update');
App({globalData:{city:'贵阳'},onLaunch(){this.globalData.cacheRestore=update.restore();}});
