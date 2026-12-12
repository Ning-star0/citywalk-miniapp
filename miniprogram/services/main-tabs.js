let revision = 0;
let journalRevision = 0;
function invalidatePanels(scope) {
  if (scope !== 'journal') revision++;
  journalRevision++;
}

const tabs = [
  { id: 'home', label: '发现', icon: 'compass' },
  { id: 'routes', label: '路线', icon: 'route' },
  { id: 'mine', label: '我的', icon: 'user' }
];

// Taps and completed drags use one navigation command. Animation frames stay in
// the view layer. A late gesture cannot override a newer tap or deep link.
function mainPage(initialTab) {
  const initialIndex = Math.max(0, tabs.findIndex(tab => tab.id === initialTab));
  return {
    data: { tabs, current:initialIndex, serial:0, across:false },
    onShow() {
      this.prepareTab(this.data.current);
    },
    onHide() {
      this.selectComponent('#main-' + tabs[this.data.current].id)?.onDeactivate?.();
    },
    prepareTab(index) {
      const target = this.selectComponent('#main-' + tabs[index].id);
      if (target && target.panelReady) target.activate(true);
    },
    openGuide() { this.selectComponent('#city-guide')?.open(); },
    selectTab(e) {
      this.showMainTab(e.detail?.id || e.currentTarget.dataset.id);
    },
    commitSwipe({from, to, serial}) {
      if (serial !== this.data.serial || from !== this.data.current) return;
      if (!Number.isInteger(to) || !tabs[to] || to === from) return;
      if (Math.abs(to-from) > 1 && !this.data.across) return;
      this.showMainTab(tabs[to].id);
    },
    showMainTab(id) {
      const current = tabs.findIndex(tab => tab.id === id);
      if (current < 0) return;
      this.prepareTab(current);
      const across = Math.abs(current - this.data.current) === 2;
      this.setData({current, across, serial:this.data.serial + 1});
    }
  };
}

function tabPanel({ data, onLoad, onShow, onUnload, ...methods }, pendingKey) {
  return {
    options: { styleIsolation: 'apply-shared' },
    properties: { active: Boolean },
    data,
    observers: {
      active(active) {
        if (!this.panelReady) return;
        if (active) this.activate(true);
        else this.onDeactivate?.();
      }
    },
    lifetimes: {
      attached() {
        if (onLoad) onLoad.call(this);
        this.panelReady = true;
        // Keep all three panels populated for early swipes and two-tab jumps.
        if (this.properties?.active === false && typeof wx !== 'undefined' && wx.nextTick) {
          wx.nextTick(() => {
            if (this.panelReady && !(pendingKey && getApp().globalData[pendingKey])) this.activate(true);
          });
        } else this.activate(true);
      },
      detached() {
        this.panelReady = false;
        if (onUnload) onUnload.call(this);
      }
    },
    methods: {
      ...methods,
      // Nested horizontal scroll views own their initial touch.
      keepHorizontal() {},
      activate(reuse = false) {
        const pending = pendingKey && getApp().globalData[pendingKey];
        const version = pendingKey === 'pendingMineTab' ? journalRevision : revision;
        if (reuse && this.renderedRevision === version && !pending) return;
        onShow.call(this);
        this.renderedRevision = version;
      }
    }
  };
}

function openMainTab(id) {
  if (!tabs.some(tab => tab.id === id)) return;
  const pages = getCurrentPages();
  const index = pages.findIndex(page => typeof page.showMainTab === 'function');
  if (index < 0) {
    wx.reLaunch({ url: '/pages/' + id + '/' + id });
    return;
  }
  pages[index].showMainTab(id);
  const delta = pages.length - index - 1;
  if (delta > 0) wx.navigateBack({ delta });
}

module.exports = { mainPage, tabPanel, openMainTab, invalidatePanels };
