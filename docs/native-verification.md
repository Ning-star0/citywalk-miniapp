# 微信原生编译与验收状态

2026-12-08，针对实景UI提交053958f对应源码检查。

已安装微信官方稳定版macOS ARM64工具2.02.2609250，位置为 ~/Applications/wechatwebdevtools.app。官方PKG与应用签名均通过校验，签名方为Tencent Technology (Shanghai) Company Limited，PKG获Apple公证信任。来源：[微信官方下载](https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html)。

使用该安装包自带编译器直接编译当前miniprogram目录：
- WXML：8个文件，wcc退出码0。
- WXSS：10个文件，wcsc -lc退出码0。
- 这是原生语法编译检查，不能代替IDE模拟器启动或真机操作。此前npm run check的110项及CI #114仍为独立验证结果，不把文件数累加成测试数。

项目根目录的project.config.json已配置真实AppID wx768aee6d63f8f3f8，miniprogramRoot为miniprogram/。

当前工具首次启动初始化完成，CLI服务端口默认关闭；登录、导入后完整运行、原生地图、相册/上传、Canvas和实际分享仍待完成。扫码登录必须由AppID管理员本人确认，不索取密码或扫码结果中的令牌，也不把未执行步骤写为通过。

无需到路线现场。站内多点规划没有地图服务Key，按用户确认先打开微信内置地图选择步行路线。
