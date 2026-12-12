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

function mainPage(initialTab) {
  const initialIndex = Math.max(0, tabs.findIndex(tab => tab.id === initialTab));
  return {
    data: { tabs, current: initialIndex, initialIndex, duration: 285 },
    onSwiperChange({detail}) {
      // Programmatic changes were already applied on tap. Ignore their echoes.
      const index = detail.current;
      if (detail.source === 'touch' && tabs[index] && index !== this.data.current) this.setData({current:index, duration:285});
    },
    onShow() {
      // The controller refreshes on activation. Refresh it again when returning
      // from a detail page, where favorites, check-ins or history may have changed.
      const active = this.selectComponent('#main-' + tabs[this.data.current].id);
      if (active && active.panelReady) active.activate(true);
    },
    openGuide() { this.selectComponent('#city-guide')?.open(); },
    selectTab(e) {
      this.showMainTab(e.detail?.id || e.currentTarget.dataset.id);
    },
    showMainTab(id) {
      const current = tabs.findIndex(tab => tab.id === id);
      if (current < 0) return;
      // Resolve a new filter or a changed journal before the destination slides in.
      const target = this.selectComponent && this.selectComponent('#main-' + id);
      if (target && target.panelReady) target.activate(true);
      if (current !== this.data.current) {
        const duration = Math.abs(current - this.data.current) === 2 ? 385 : 285;
        this.setData({duration, current});
      }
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
        if (active && this.panelReady) this.activate(true);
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
