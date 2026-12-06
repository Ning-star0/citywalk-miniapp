// D提供视觉设计，E统筹组件编码并订阅open事件。组件不进行页面跳转。
const { primaryArea } = require('../../contracts/areas');
const themesOf = route => route && route.profile && Array.isArray(route.profile.themes) && route.profile.themes.length
  ? route.profile.themes
  : (route && route.tags) || [];

Component({
  properties: {
    route: { type: Object, value: null },
    // '' 竖版整宽（路线库）；'grid' 固定宽度（首页横向推荐流）
    variant: { type: String, value: '' }
  },
  data: { areaText: '', themeText: '', draft: false },
  observers: {
    route(route) {
      this.setData({
        areaText: route ? primaryArea(route.profile && route.profile.area) : '',
        themeText: route ? themesOf(route).slice(0, 3).join(' · ') : '',
        draft: !!(route && route.status === 'draft')
      });
    }
  },
  methods: {
    open() { if (this.data.route) this.triggerEvent('open', { id: this.data.route.id }); }
  }
});
