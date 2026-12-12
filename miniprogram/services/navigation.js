// A native completion may arrive after a new page has been shown or after a
// failed request was retried. Only the request that owns the lock may clear it.
function pushOnce(owner, wx, url) {
  if (owner.pendingNavigation || owner.pageHidden || owner.pageDisposed) return;
  const release = () => {
    if (owner.pendingNavigation === request) owner.pendingNavigation = null;
  };
  const request = {url, fail:release, complete:release};
  owner.pendingNavigation = request;
  try { wx.navigateTo(request); }
  catch (error) { release(); throw error; }
}

function shareRoute(route) {
  return route
    ? {title:route.name, path:'/pages/detail/detail?id=' + encodeURIComponent(route.id)}
    : {title:'贵阳城市微旅', path:'/pages/home/home'};
}

module.exports = {pushOnce, shareRoute};
