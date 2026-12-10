// Share one pending page transition per component. Native completion releases it on success or failure.
function pushOnce(owner,wx,url) {
 if(owner.pendingNavigation)return;
 const request={url,complete(){if(owner.pendingNavigation===request)owner.pendingNavigation=null;}};
 owner.pendingNavigation=request;
 try{wx.navigateTo(request);}catch(e){request.complete();throw e;}
}
module.exports={pushOnce};
