const update=require('./features/update/index.js');
App({globalData:{city:'贵阳'},onLaunch(){this.globalData.cacheRestore=update.restore();}});
