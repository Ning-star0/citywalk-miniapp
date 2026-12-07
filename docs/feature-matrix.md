# 39项功能与填充位置

依据《城市微旅分工与功能清单.xlsx》的“功能清单”F1.1～F6.4，共6模块、39项。原表成员E处的“30个功能点”按旧概述处理。
角色按团队最新决定：A需求/验收，B数据，C仅地图，D仅设计，E架构及非地图开发，F测试/文档。
原表把架构说明交给C的部分改归E；地图供应商适配说明仍由C写。

“基础页面”指已有基础展示；“服务可用”指逻辑接口已有自动检查。两者都不等于微信工具/真机验收通过。
“待实现”仅有约定或填充位置。下表代码位置均相对miniprogram/；B的数据统一在data/source/citywalk.xml。

|编号|功能|实现主责/配合|填充位置|当前状态与验收要点|
|---|---|---|---|---|
|F1.1|六宫格片区入口|E / D、B|pages/home/；contracts/areas.js；services/discover.js|六片区宫格和横向Tab已接，空片区保留；额外片区独立Tab；关键词计数与路线库同源。新增界面待微信工具/真机验收|
|F1.2|首页搜索|E / B|pages/home/、pages/routes/、contracts/keywords.js|基础页面：首页与路线库共用搜索框，关键词在所选片区内二次过滤；口语词同义词扩写（美食→饮食）已接；未经真机验收|
|F1.3|主题快捷入口|E / D、B|pages/home/；contracts/constants.js|六类主题快捷入口已接；跳转路线库先清旧筛选再应用theme，profile.themes与自由tags语义不混用；平台待验收|
|F1.4|附近推荐|E / C、B|pages/home/；services/discover.js|本轮选做，不阻塞最低路线标记验收。部分：改为用户点击定位；未定位显示片区探索，有定位显示到近似片区中心的直线估算，非最近路线排序。平台权限仍待真机验证|
|F1.5|周末精选|E / B|pages/home/|已接已核验路线精选，按总耗时升序最多2条；没有时显示明确空态，不拿草案凑数；仍依赖B完整核验路线|
|F2.1|路线卡片|E / D、B|components/route-card/|名称/距离/总耗时/点位数/片区/主题/中文难度/收藏已有；profile.cover可用则展示，缺图或失败显示占位；D需提供真实授权封面素材|
|F2.2|片区筛选|E / B|pages/routes/；contracts/areas.js|基础页面：路线库片区Tab与商圈/地铁/主题/耗时独立取交集，跨片区路线同时命中两个Tab，Tab计数只随关键词变化；未经真机验收|
|F2.3|主题筛选|E / B|pages/routes/；services/catalog.js|基础页面；优先使用profile.themes，旧数据兼容tags；六类主题数据待B填充|
|F2.4|地铁站筛选|E / B、C|pages/routes/；services/catalog.js|本地筛选支持单站名，并兼容旧接驳整段描述；C已接地图页站名文本反查与结果打开；不创建地铁站marker，实际交互待F验收|
|F2.5|商圈筛选|E / B|pages/routes/；services/catalog.js|businessDistrict商圈独立控件已接，与片区/数据分组/地铁/主题/关键词取交集；缺省回退旧district，支持reset|
|F2.6|耗时筛选|E / B、A|pages/routes/|总耗时2/4/8小时内控件已接（120/240/480分钟）；半天/全天业务名称和阈值仍待A确认|
|F2.7|排序|E|pages/routes/；services/catalog.js|服务与页面升序控件已接入distance/duration/difficulty；缺难度放末尾，平台视觉待验收|
|F2.8|收藏路线|E|components/route-card/；services/favorites.js|详情/首页/列表收藏星标及我的收藏互通；先严格读缓存、持久化成功后更新UI，坏缓存/读写异常保留原记录；平台待验收|
|F3.1|路线概览|E / D、B|pages/detail/|详情封面、难度、距离/总耗时/点位数、接驳、适合人群与来源已展示；缺图清晰占位；新版视觉待D/F走查|
|F3.2|点位时间轴|E / D、B|pages/detail/|基础页面：按order列点位/前段步行/停留；首站前段时间0，样式待D交接|
|F3.3|点位卡片|E / D、B|pages/detail/|已展示类型、描述、每站停留与photoTags，数据真实性由B核验，平台与视觉待验收|
|F3.4|详情内地图预览|C地图视图 / E嵌入|services/map.js；pages/detail/|本轮选做，不阻塞最低路线标记验收。待实现。复用routeView；仅有独立地图页骨架，不把跳转地图当成内嵌预览|
|F3.5|导航到起点|C地图能力 / E入口|services/map.js；pages/detail/|本轮选做，不阻塞最低路线标记验收。待实现。优先profile.startPointId，明确地铁出口点；缺失不伪称已导航至出口|
|F3.6|打卡引导|E / B|pages/detail/、pages/checkins/|详情进入打卡页，按沿途点位展示任务、记录与取消、进度；可接真实照片上传，域名与平台能力仍待真机验收|
|F3.7|分享路线|E / F|pages/detail/|已接onShareAppMessage和分享按钮，路径保留routeId；未进行平台转发验证|
|F4.1|地图底图|C / E|pages/map/|C地图组件、失败提示/重试及数据空态已接；失败时保留列表。初始includePoints覆盖可落图点，实际底图与binderror回调仍需微信工具或设备验证。|
|F4.2|当前定位|C|services/map.js；pages/map/|本轮选做，不阻塞最低路线标记验收。待实现。定位只在用户操作后触发，成功返回GCJ-02；取消/失败明确返回结果|
|F4.3|点位落图|C / B|services/map.js；pages/map/|C路线/全城点位DTO已整合；当前21条可落图记录，31条有坐标中10条草案候选保持不落图；缺失信息清楚计数，平台待复测。|
|F4.4|按序连线|C / B|services/map.js；pages/map/|地图编号保留原stop.order，已标起终点；首末点缺坐标时不拿中间点代替。C最新顺序虚线已接，明确非真实步行规划；少于两个可落图点不连线，全城视图不跨路线连线。|
|F4.5|标记查看详情|C / E、B|pages/map/|标记点击详情与列表同入口已整合，非法marker/点位ID有结果；服务与页面行为测试通过，平台待复测。|
|F4.6|步行路线规划|C / E|services/map.js；拟建服务端地图适配|本轮选做，不阻塞最低路线标记验收。待实现。真实规划返回路径及耗时，超时/无路线可回退；地图密钥放服务端|
|F4.7|地铁站反查|C地图交互 / E索引、B关联|pages/map/；services/catalog.js|本轮选做能力已接：复用catalog.list的站名文本反查、草案提示与结果打开；未知站空列表，不生成站点坐标。实际交互待F验收|
|F4.8|附近POI检索|C / E|services/map.js；拟建服务端地图适配|本轮选做，不阻塞最低路线标记验收。待实现。与XML静态点位搜索区分；外部检索结果不自动标为已核验或写回XML|
|F4.9|导航跳转|C / E入口|services/map.js|本轮选做，不阻塞最低路线标记验收。仅已核验合法坐标可通过校验，实际导航stub；完成真实平台操作才返回OK|
|F4.10|地图列表联动|C / E|pages/map/|选做能力的状态联动已接：选列表或标记同步详情与中心，并清理初始边界。已补行为回归，实际地图聚焦仍待F验证。|
|F5.1|打卡任务列表|E / D、B|pages/checkins/|已展示点位、photoTags和完成状态，缺标签不编造任务；平台待验证|
|F5.2|拍照上传|E|features/photos/；server/|照片选择→设备凭证→真实multipart上传→打卡photoId保存已接；服务端HTTP已验证，AppID域名配置后仍需真机上传/预览/删除复测|
|F5.3|打卡记录|E|features/checkins/|本机保存routeId/pointId/createdAt及可选photoIds；读写/坏缓存失败不覆盖，删除照片有持久化重试队列；平台待验收|
|F5.4|打卡进度|E|features/checkins/；pages/checkins/|已接去重点位进度，取消后回退，读取异常不显示健康进度；平台待验证|
|F5.5|打卡分享卡片|E / D、F|pages/checkins/|Canvas生成900×1350 PNG已接真实打卡进度及可用照片，提供预览/保存；权限拒绝和真机效果待F验证、D确认版式|
|F6.1|我的打卡|E|pages/mine/；features/checkins/|已展示本机打卡记录并关联路线/点位名，下架项保留提示；平台待验证|
|F6.2|我的收藏|E|pages/mine/；services/favorites.js|我的收藏显示现有路线与下架占位，支持主动移除，目录更新不静默删ID；坏缓存提示保留原记录|
|F6.3|浏览历史|E|services/history.js；pages/detail/、pages/mine/|有效路线浏览历史按最近浏览去重并持久化，最多50条，非法ID不写入；平台待验证|
|F6.4|关于与数据说明|E / B、A、F|pages/mine/；docs/data-review.md|展示数据版本/数量/草案估算/设备存储范围；在线更新已接校验、ETag、回退与启动恢复；域名配置及真机待验收|


> 2026-12-07用户范围调整：无需实地走查；本轮地图最低要求为路线名称、起终点和沿途顺序标记。39项用于跟踪，真实定位/导航/规划/POI等高级地图能力选做。详细口径优先看requirements.md。

## 交付顺序
1. B通过线上资料补来源和坐标，先形成可演示的路线标记；D交六页原型（原表漏列了个人中心）。
2. E接首页/列表/详情/打卡/个人中心；C先按同一契约交路线标记，其他地图能力作为选做跟踪。
3. 先联通：首页→筛选→详情→地图→收藏→打卡→我的记录。附近推荐、外部POI、分享在各自依赖就绪后接入。
4. F按编号保存实际测试结果，A逐项验收。未实现项不能因为有入口或stub就标为完成。

## 规模与贡献
8条路线、59个点位、51个路线相邻路段是整理规模；当前数量以XML为准。取消至少12个verified与完整全verified路线作为课堂地图演示门槛。
相邻路段数=Σ(每条路线的stop数-1)；点位被多路线复用时不能直接以独立点位数59减8推得51。
课堂演示允许有明确状态提示的草案数据；来源/坐标可追溯，估算不写实测。严格data:release规则仅用于正式数据发布，不阻塞本轮演示。
每位成员至少3次真实commit、至少1个被合并的PR；D提交设计材料也计入贡献，不要求D写业务代码。
