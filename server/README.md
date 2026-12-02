# 后续服务器接口边界（设计稿，尚未实现）

当前小程序随包读取XML生成的数据，静态检索/收藏不需要服务器。此目录尚无HTTP服务，不表示已有部署。
后续可在已选择的me.aurorastar.cn下独立挂载/citywalk/api/v1，不替换该域名现有项目。
E负责服务器框架与公共结果，C负责地图供应商适配；部署与平台配置在真实实现后单独验证。

## 目标接口
统一JSON结果采用docs/interfaces.md中的Result；文件上传本体除外，响应仍为Result。

|接口|输入|成功结果data|责任/失败行为|
|---|---|---|---|
|GET /catalog|无|Catalog|E；由XML构建生成，版本/内容先校验；离线保留随包或已验证缓存|
|POST /maps/walking|routeId|routeId、segments[]，每段含fromPointId/toPointId/coordinates[]/distanceMeters/durationSeconds|C适配、E承载；校验routeId及已核验坐标；无路线/超时不得返回示意直线冒充规划|
|POST /maps/pois|keyword、location{latitude,longitude}、radiusMeters|items[]，含providerId/name/address/coordinates|C适配、E承载；服务端限制搜索范围/请求频率，外部结果不自动进入已核验XML数据|
|POST /photos|授权请求、multipart照片文件|photoId、受控访问地址|E；校验实际类型/大小后持久化，不信任扩展名；落盘失败不返回成功|
|DELETE /photos/:photoId|授权请求|photoId|E；仅允许操作自己的照片，失败保留原打卡引用|

表内路径相对/citywalk/api/v1。鉴权、上传限制、第三方地图供应商尚未选定/实现，因此暂不绑定某一运行时或假装可用。
小程序当前不调用这些URL；接入时E需一起提交部署、缓存回退、错误映射及测试。

## 个人记录
首版收藏、历史、打卡记录采用本地存储，图片原文件如需“上传”则存服务器，用photoId关联。
不声称记录跨设备同步；以后需要同步时再设计授权用户与记录API。
Checkin目标字段为id/routeId/pointId/createdAt/photoIds[]，保存成功后才更新进度；旧toggle目前只是NOT_IMPLEMENTED占位。
地图定位由C在小程序获得，E推荐模块可按已核验起点计算附近路线；它不属于服务端浏览历史或公共XML。
密钥/私有照片/用户凭据不提交仓库，不能把服务器Key嵌入客户端作为上线配置。
