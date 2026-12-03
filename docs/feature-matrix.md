# 39项功能与填充位置

依据《城市微旅分工与功能清单.xlsx》的“功能清单”F1.1～F6.4，共6模块、39项。原表成员E处的“30个功能点”按旧概述处理。
角色按团队最新决定：A需求/验收，B数据，C仅地图，D仅设计，E架构及非地图开发，F测试/文档。
原表把架构说明交给C的部分改归E；地图供应商适配说明仍由C写。

“基础页面”指已有基础展示；“服务可用”指逻辑接口已有自动检查。两者都不等于微信工具/真机验收通过。
“待实现”仅有约定或填充位置。下表代码位置均相对miniprogram/；B的数据统一在data/source/citywalk.xml。

|编号|功能|实现主责/配合|填充位置|当前状态与验收要点|
|---|---|---|---|---|
|F1.1|六宫格片区入口|E / D、B|pages/home/；contracts/areas.js；services/discover.js|基础页面：首页为吸顶搜索框＋片区横向Tab（六片区＋全部＋未归档），Tab 计数随关键词变化，点击片区在本页过滤并传area给路线库；未经微信工具/真机验收|
|F1.2|首页搜索|E / B|pages/home/、pages/routes/、contracts/keywords.js|基础页面：首页与路线库共用搜索框，关键词在所选片区内二次过滤；口语词同义词扩写（美食→饮食）已接；未经真机验收|
|F1.3|主题快捷入口|E / D、B|pages/home/；contracts/constants.js|待实现入口；profile.themes固定饮食/观光/夜景/亲子/文艺/滨河，不把自由tags自动改成主题|
|F1.4|附近推荐|E / C、B|pages/home/；services/discover.js|部分：「离我最近」分块按片区中心点估算最近片区并显示距离；中心点是近似值，需C用真实定位/踩点校准；拒绝定位降级为首片区，可继续浏览|
|F1.5|周末精选|E / B|pages/home/|待实现。基于已核验路线与总耗时选择最多2条，数量不足不凑数|
|F2.1|路线卡片|E / D、B|components/route-card/|基础页面：名称/距离/时长/片区徽标/主题标签已有；封面与难度待接profile，缺图状态待D确认|
|F2.2|片区筛选|E / B|pages/routes/；contracts/areas.js|基础页面：路线库片区Tab与商圈/地铁/主题/耗时独立取交集，跨片区路线同时命中两个Tab，Tab计数只随关键词变化；未经真机验收|
|F2.3|主题筛选|E / B|pages/routes/；services/catalog.js|基础页面；优先使用profile.themes，旧数据兼容tags；六类主题数据待B填充|
|F2.4|地铁站筛选|E / B、C|pages/routes/；services/catalog.js|基础页面与本地筛选已有；B维护关联，C地图点站复用同一查询，不另建筛选接口|
|F2.5|商圈筛选|E / B|pages/routes/；services/catalog.js|businessDistrict服务可用，独立控件待接；静态关联由本地索引提供，C不承担全局接口|
|F2.6|耗时筛选|E / B、A|pages/routes/|总耗时上限已有；2小时/半天/全天控件和阈值待A确认。总耗时含步行与停留|
|F2.7|排序|E|pages/routes/；services/catalog.js|distance/duration/difficulty升序服务可用，页面待接；distance指路线长度，缺难度放末尾|
|F2.8|收藏路线|E|components/route-card/；services/favorites.js|详情收藏与本地持久化已有，列表星标待接；存储失败不显示成功|
|F3.1|路线概览|E / D、B|pages/detail/|基础页面：距离及三种耗时已有；难度、最佳时段、人群待接profile|
|F3.2|点位时间轴|E / D、B|pages/detail/|基础页面：按order列点位/前段步行/停留；首站前段时间0，样式待D交接|
|F3.3|点位卡片|E / D、B|pages/detail/|基础描述已有；类型/亮点/photoTags待接，停留时间取route.stop而非覆盖Point|
|F3.4|详情内地图预览|C地图视图 / E嵌入|services/map.js；pages/detail/|待实现。复用routeView；仅有独立地图页骨架，不把跳转地图当成内嵌预览|
|F3.5|导航到起点|C地图能力 / E入口|services/map.js；pages/detail/|待实现。优先profile.startPointId，明确地铁出口点；缺失不伪称已导航至出口|
|F3.6|打卡引导|E / B|pages/detail/、pages/checkins/|详情已可进入独立打卡页；任务读取photoTags，保存仍为stub|
|F3.7|分享路线|E / F|pages/detail/|待实现。分享路径保留routeId，接收人打开同一路线；下架时有空状态|
|F4.1|地图底图|C / E|pages/map/|基础容器已有；当前无已核验坐标，未进行平台验证。C接入地图并验证加载失败|
|F4.2|当前定位|C|services/map.js；pages/map/|待实现。定位只在用户操作后触发，成功返回GCJ-02；取消/失败明确返回结果|
|F4.3|点位落图|C / B|services/map.js；pages/map/|routeView已能生成已核验点marker；全量59点视图待实现，59是目标而非现有数量|
|F4.4|按序连线|C / B|services/map.js；pages/map/|待实现。顺序示意线应明确标注；不能用直线表示实际步行路径|
|F4.5|标记查看详情|C / E、B|pages/map/|待实现。marker数字ID映射回pointId，展示正确介绍，避免跨路线误选|
|F4.6|步行路线规划|C / E|services/map.js；拟建服务端地图适配|待实现。真实规划返回路径及耗时，超时/无路线可回退；地图密钥放服务端|
|F4.7|地铁站反查|C地图交互 / E索引、B关联|pages/map/；services/catalog.js|本地metroStation筛选已有，地图点站入口待实现；不存在的站返回空列表|
|F4.8|附近POI检索|C / E|services/map.js；拟建服务端地图适配|待实现。与XML静态点位搜索区分；外部检索结果不自动标为已核验或写回XML|
|F4.9|导航跳转|C / E入口|services/map.js|仅已核验合法坐标可通过校验，实际导航stub；完成真实平台操作才返回OK|
|F4.10|地图列表联动|C / E|pages/map/|待实现。列表选择聚焦对应marker，点marker选中同一点，缺坐标点有提示|
|F5.1|打卡任务列表|E / D、B|pages/checkins/|基础页面已注册：沿途点位与photoTags可展示；无标签提示待补，不伪造任务|
|F5.2|拍照上传|E|features/checkins/；拟建照片服务|待实现。选图不等于上传；取消、失败保留原记录，服务端落盘成功才保存photoId|
|F5.3|打卡记录|E|features/checkins/|待实现。routeId/pointId/时间/照片持久化；目前toggle明确NOT_IMPLEMENTED|
|F5.4|打卡进度|E|features/checkins/；pages/checkins/|待实现。已完成数按有效任务去重，未实现时不显示“已完成0/8”这类虚构结果|
|F5.5|打卡分享卡片|E / D、F|pages/checkins/|待实现。卡片使用真实记录，D提供版式，拒绝相册权限有清楚提示|
|F6.1|我的打卡|E|pages/mine/；features/checkins/|stub空记录，不代表验收通过；实现后显示时间/点位/照片并可打开路线|
|F6.2|我的收藏|E|pages/mine/；services/favorites.js|基础页面与本地持久化已有；下架收藏ID不静默删除，展示策略待补|
|F6.3|浏览历史|E|拟建services/history.js；pages/detail/、pages/mine/|待实现。有效路线打开后去重记录；重开小程序可恢复，非法ID不写入|
|F6.4|关于与数据说明|E / B、A、F|pages/mine/；docs/data-review.md|页面待实现。显示版本/来源/估算说明/核验状态，与实际XML和证据一致|

## 交付顺序
1. B补来源和坐标，先形成完整已核验路线；D交六页原型（原表漏列了个人中心）。
2. E接首页/列表/详情/打卡/个人中心；C在同一契约下独立实现地图十项。
3. 先联通：首页→筛选→详情→地图→收藏→打卡→我的记录。附近推荐、外部POI、分享在各自依赖就绪后接入。
4. F按编号保存实际测试结果，A逐项验收。未实现项不能因为有入口或stub就标为完成。

## 规模与贡献
8条路线、59个独立点位、51个路线相邻路段、至少12个已核验点位是目标，不是当前数据量。
相邻路段数=Σ(每条路线的stop数-1)；点位被多路线复用时不能直接以独立点位数59减8推得51。
至少12个已核验点位仍须组成可用路线；当前发布命令拒绝目录内任何draft，B/E需共同准备全已核验发布数据，不能只达到12就放开门禁。
每位成员至少3次真实commit、至少1个被合并的PR；D提交设计材料也计入贡献，不要求D写业务代码。
