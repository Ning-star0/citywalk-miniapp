// The native scroll view owns the animation, including interruption by touch.
// Measure relative to its viewport, so a partially scrolled page works too.
function verticalTarget(offset, viewport, anchor) {
  const y = offset.scrollTop;
  const max = Number.isFinite(offset.scrollHeight) && offset.scrollHeight > 0 && Number.isFinite(viewport.height)
    ? Math.max(0, offset.scrollHeight - viewport.height)
    : Infinity;
  const top = Math.max(0, Math.min(max, y + anchor.top - viewport.top - 12));
  const distance = Math.abs(top - y);
  return {top, animated:true, duration:Math.round(Math.min(540, 250 + distance * .4))};
}

function revealTab(panel, tabs, offset, strip, label) {
  if (!tabs?.node?.scrollTo || !offset || !strip || !label) return;
  let delta = 0;
  if (label.right > strip.right) delta = label.right - strip.right + 16;
  else if (label.left < strip.left) delta = label.left - strip.left - 16;
  // A previous reveal can still be moving while this label is fully visible.
  // Retarget it before it carries the latest selection out of the viewport.
  const prior = panel.stripMotion;
  const now = Date.now();
  if (!delta) {
    if (!prior || prior.until < now) return;
    const shift = prior.left - offset.scrollLeft;
    if (label.left-shift >= strip.left && label.right-shift <= strip.right) return;
    delta = (label.left + label.right - strip.left - strip.right) / 2;
  }
  const left = Math.max(0, offset.scrollLeft + delta);
  panel.stripMotion = {left, until:now + 520};
  try { tabs.node.scrollTo({left, animated:true, duration:230}); }
  catch (_) { /* The strip can be detached during the native query. */ }
}

function selectLabel(q, id) {
  q.select('.areatabs').node();
  q.select('.areatabs').scrollOffset();
  q.select('.areatabs').boundingClientRect();
  q.select('#'+id).boundingClientRect();
}

function revealActiveTab(panel, wx) {
  if (!wx.createSelectorQuery) return;
  const id = panel.data.activeTabId;
  const q = wx.createSelectorQuery().in(panel);
  selectLabel(q, id);
  q.exec(parts => {
    if (!panel.unloaded && panel.data.activeTabId === id) revealTab(panel, ...parts);
  });
}

function focusInspiration(panel, ticket, wx) {
  const valid = () => !panel.unloaded && panel.jumpTicket === ticket && panel.data.mode === 'browse';
  const fallback = () => {
    if (valid()) panel.setData({jumpTarget:'route-inspiration'});
  };
  if (!valid()) return;
  if (!wx.createSelectorQuery) return fallback();
  const q = wx.createSelectorQuery().in(panel);
  q.select('.main-tab-scroll').node();
  q.select('.main-tab-scroll').scrollOffset();
  q.select('.main-tab-scroll').boundingClientRect();
  q.select('#route-inspiration').boundingClientRect();
  selectLabel(q, panel.data.activeTabId);
  q.exec(([scroll, offset, viewport, anchor, tabs, x, strip, label]) => {
    if (!valid()) return;
    if (!scroll?.node?.scrollTo || !offset || !viewport || !anchor) return fallback();
    const target = verticalTarget(offset, viewport, anchor);
    try {
      if (Math.abs(target.top - offset.scrollTop) > 1) scroll.node.scrollTo(target);
    } catch (_) { return fallback(); }
    revealTab(panel, tabs,x,strip,label);
  });
}

module.exports = {focusInspiration, revealActiveTab, verticalTarget};
