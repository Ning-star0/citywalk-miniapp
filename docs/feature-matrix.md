# 39项功能与填充位置

> **2026-12-07 14:05 范围更新**：课堂演示以线上资料整理和地图路线标记为准，无需现场走查/照片，不设 12 个 verified 或完整全 verified 路线门槛。地图最低交付为路线名称、起终点与沿途顺序标记；导航/实时定位/真实规划/附近 POI 等为选做。详见 `docs/requirements.md`。

依据《城市微旅分工与功能清单.xlsx》的“功能清单”F1.1～F6.4，共6模块、39项。原表成员E处的“30个功能点”按旧概述处理。
角色按团队最新决定：A需求/验收，B数据，C仅地图，D仅设计，E架构及非地图开发，F测试/文档。
原表把架构说明交给C的部分改归E；地图供应商适配说明仍由C写。

“基础页面”指已有基础展示；“服务可用”指逻辑接口已有自动检查。两者都不等于微信工具/真机验收通过。
“待实现”仅有约定或填充位置。下表代码位置均相对miniprogram/；B的数据统一在data/source/citywalk.xml。

|编号|功能|实现主责/配合|填充位置|当前状态与验收要点|
|---|---|---|---|---|
|F1.1|六宫格片区入口|E / D、B|pages/home/；services/catalog.js|部分：现为旧商圈标签；改用facets().areas，由B提供6个真实片区，点击传area；PR #9 已补未登记片区 Tab（465d29e）|
|F1.2|首页搜索|E / B|pages/home/、pages/routes/|PR #9 已于 78d85216 获 A 角色重新批准（CI validate 通过，owner 待修项继续跟进）：检索索引补沿途点位名（8203317），并在 465d29e 补齐 businessDistrict、保留原始 area，与 catalog.list 口径对齐，已补首页/列表一致性回归。路线名、点位名、地铁站均可命中|
|F1.3|主题快捷入口|E / D、B|pages/home/；contracts/constants.js|待实现入口；profile.themes固定饮食/观光/夜景/亲子/文艺/滨河，不把自由tags自动改成主题|
|F1.4|附近推荐|E / C、B|pages/home/；services/map.js|PR #9 已于 78d85216 获 A 角色重新批准（首轮修复 8203317、复审修复 465d29e，CI validate 通过，owner 待修项继续跟进）：定位改按钮手动触发，onShow 不自动请求；未定位标「片区探索」不暗示 proximity，已定位标注直线估算距离。C提供定位结果，E按已核验路线起点计算接近程度；拒绝定位可继续浏览|
|F1.5|周末精选|E / B|pages/home/|待实现。基于已核验路线与总耗时选择最多2条，数量不足不凑数|
|F2.1|路线卡片|E / D、B|components/route-card/|基础页面：名称/距离/时长已有；封面、主题、难度与缺图状态待接profile|
|F2.2|片区筛选|E / B|pages/routes/；services/catalog.js|area服务可用，页面仍用旧district；接入后与商圈条件独立取交集|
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
|F3.6|打卡引导|E / B|pages/detail/、pages/checkins/|详情已可进入独立打卡页；任务读取photoTags；本机打卡记录已持久化，照片上传待服务端|
|F3.7|分享路线|E / F|pages/detail/|待实现。分享路径保留routeId，接收人打开同一路线；下架时有空状态|
|F4.1|地图底图|C / E|pages/map/|基础容器已有；当前无已核验坐标，未进行平台验证。C接入地图并验证加载失败|
|F4.2|当前定位|C|services/map.js；pages/map/|待实现。定位只在用户操作后触发，成功返回GCJ-02；取消/失败明确返回结果|
|F4.3|点位落图|C / B|services/map.js；pages/map/|routeView已能生成已核验点marker；全量59点视图待实现，缺坐标 draft 点在地图侧需有提示|
|F4.4|按序连线|C / B|services/map.js；pages/map/|待实现。顺序示意线应明确标注；不能用直线表示实际步行路径|
|F4.5|标记查看详情|C / E、B|pages/map/|待实现。marker数字ID映射回pointId，展示正确介绍，避免跨路线误选|
|F4.6|步行路线规划|C / E|services/map.js；拟建服务端地图适配|待实现。真实规划返回路径及耗时，超时/无路线可回退；地图密钥放服务端|
|F4.7|地铁站反查|C地图交互 / E索引、B关联|pages/map/；services/catalog.js|本地metroStation筛选已有，地图点站入口待实现；不存在的站返回空列表|
|F4.8|附近POI检索|C / E|services/map.js；拟建服务端地图适配|待实现。与XML静态点位搜索区分；外部检索结果不自动标为已核验或写回XML|
|F4.9|导航跳转|C / E入口|services/map.js|仅已核验合法坐标可通过校验，实际导航stub；完成真实平台操作才返回OK|
|F4.10|地图列表联动|C / E|pages/map/|待实现。列表选择聚焦对应marker，点marker选中同一点，缺坐标点有提示|
|F5.1|打卡任务列表|E / D、B|pages/checkins/|基础页面已注册：沿途点位与photoTags可展示；无标签提示待补，不伪造任务|
|F5.2|拍照上传|E|features/checkins/；拟建照片服务|待实现。选图不等于上传；服务端 /photos 未部署，落盘成功才保存photoId，当前保留明确未实现提示|
|F5.3|打卡记录|E|features/checkins/|已实现本机持久化：routeId/pointId/createdAt 写入本机存储，重复toggle取消，写入失败不污染缓存；照片随服务端上传后以photoId关联|
|F5.4|打卡进度|E|features/checkins/；pages/checkins/|已按有效点位任务去重统计本机已完成数；未打卡不虚构进度|
|F5.5|打卡分享卡片|E / D、F|pages/checkins/|已实现转发分享卡片（路径保留routeId）与打卡卡片预览（真实路线/点位/进度）；存相册与图片导出待权限处理和D版式交接|
|F6.1|我的打卡|E|pages/mine/；features/checkins/|已展示本机打卡记录（路线名/点位/时间），可打开对应路线；照片展示待服务端上传|
|F6.2|我的收藏|E|pages/mine/；services/favorites.js|基础页面与本地持久化已有；下架收藏ID不静默删除，展示策略待补|
|F6.3|浏览历史|E|拟建services/history.js；pages/detail/、pages/mine/|待实现。有效路线打开后去重记录；重开小程序可恢复，非法ID不写入|
|F6.4|关于与数据说明|E / B、A、F|pages/mine/；docs/data-review.md|页面待实现。显示版本/来源/估算说明/核验状态，与实际XML和证据一致|

## 交付顺序
1. B补来源和坐标，先形成完整已核验路线；D交六页原型（原表漏列了个人中心）。
2. E接首页/列表/详情/打卡/个人中心；C在同一契约下独立实现地图十项。
3. 先联通：首页→筛选→详情→地图→收藏→打卡→我的记录。附近推荐、外部POI、分享在各自依赖就绪后接入。
4. F按编号保存实际测试结果，A逐项验收。未实现项不能因为有入口或stub就标为完成。

## 规模与贡献
当前数据集：8条路线、59个独立点位、51个路线相邻路段；5个点位已核验（gyp_010、016、026、028、053），无完整已核验路线，其余 54 点位与 8 条路线仍为 draft。
相邻路段数=Σ(每条路线的stop数-1)；点位被多路线复用时不能直接以独立点位数59减8推得51。
发布门禁保留：`--release` 拒绝任何 draft；B/E 需继续补齐全已核验发布数据，不能只达到已核验点位数就放开门禁。

## PR 审批记录（2026-12-06）
- PR #7（B 数据集交付）：099266c 数据修正获 owner 确认（5 verified / 54 draft、8 路线仍 draft，CI #58 成功），@Chen-322 21:27 重新批准数据方向；但 9736063 混入的业务实现触发两条 P1（读取失败覆盖历史、v1 接口不兼容），owner 21:39 复审为 CHANGES_REQUESTED。业务提交已拆至 `draft/checkins-update-b`；随后 `a572fc1`/`173d0cf` 把 verified 加到 27 凑数，A 于 2026-12-07 17:38 复审 CHANGES_REQUESTED（点名 gyp_029/033/030/027/025 证据不足、不得为凑 ≥12 改 status）。本轮已将 5 点位退回 draft，A 于 12-07 19:47 对 `d42f9ac` 复审 APPROVED（联调基线、非现场核验/正式发布）；按遗留项把 gyp_031（兰花广场，相对估算+区域泛称、无现场核验）退回 draft，当时 **21 verified / 38 draft、8 路线全 draft**（2026-12-09 补齐 21 个缺坐标点位、升级 13 个有独立 POI 依据的点位后现为 **34 verified / 25 draft**，地图可落图 34/59、gyr_008 由 0/5 补至 3/5），XML/JSON/JS/CSV/走查表口径一致；≥12 有证据点位与完整核验路线仍为待办，无现场 GPS/照片核验记录。
- PR #9（F1.1/F1.2/F1.4/F2.1/F2.2 片区 Tab 双重筛选与推荐分块流）：@Chen-322 以 A 角色（需求/业务验收）对本轮新提交 `78d85216` 重新批准页面与逻辑层交付；首轮三条 CHANGES_REQUESTED 线程已在 `8203317` 修复并 resolve（手动定位、检索补点位名索引、未定位改「片区探索」），复审两条 P2 已在 `465d29e` 修复（检索字段对齐 `catalog.list`、未登记片区补 Tab），`78d8521` 使 build_catalog 在 xmllint 缺失时回退 lxml，CI validate 已通过。地图实现与真实平台验证不在本 PR 范围，仍以 E/C/F 实际证据为准；owner 于 2026-12-06 21:55 对 `78d85216` 复审 APPROVED（53 项检查、CI #63、92 个查询差异 0），批准范围仅为发现/检索/片区逻辑与基础页面，合并须保留 E 联调增量。明细见 [数据核验登记](data-review.md#pr-审批与遗留记录2026-12-06)。
2026-12-07 联调状态：据 B 成员 @dist-hex 汇报，保留数据修正并从 PR #7 拆出竞争的打卡/更新代码，12 个 verified 与完整全 verified 路线门槛已于 14:05 取消，改为线上资料核对（#12）；#9 搜索修正已复审通过。E #17 `b273a34`、全量联调 #18 `f0c796b`（`preview/e-pr7-pr9`），AppID `wx768aee6d63f8f3f8` 与三类合法域名已配置，F 真机复测与 A/F 最终验收未完成。
每位成员至少3次真实commit、至少1个被合并的PR；D提交设计材料也计入贡献，不要求D写业务代码。
