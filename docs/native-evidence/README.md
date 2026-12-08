# 微信原生模拟器证据

2026-12-08，官方工具2.02.2609250、基础库3.18.2、真实AppID，域名校验开启。截图由官方 simulator_screenshot 采集；results.json保留关键返回值。

home、detail、map-final、guide-final、checkins、poster、mine、map-empty分别对应首页、详情、真实腾讯底图、助手、打卡、Canvas卡片、我的、缺坐标空态。

照片选择使用生成的测试图片替代相册操作，wx.uploadFile、wx.downloadFile和服务器删除均真实执行，测试照片已删除。poster截图中的文字画面是测试图片，不是旅游照片。界面场景摄影的授权见../media-sources.md。

真机相册/相机、保存到相册、微信实际转发和微信地图步行操作仍需本人手机确认。截图中的34条IDE警告未能从日志接口导出对应明细，不宣称零警告。新增模块在编辑期间发生过热重载未注册错误；完整编译后模块加载正常，fresh-compile-console只记录系统基础库信息。
