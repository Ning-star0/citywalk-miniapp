# 团队接口契约 v1

## 统一结果
操作返回 `{ok:boolean,code:string,message:string,data?:object}`。
成功必须等真实操作完成后返回OK；未实现返回NOT_IMPLEMENTED。
常见失败：INVALID_DATA、INVALID_POINT、INVALID_ROUTE、NOT_CONFIGURED、NETWORK_ERROR、TIMEOUT、DOMAIN_NOT_ALLOWED、STORAGE_ERROR。
页面展示message，不能仅因为Promise resolve就弹出“成功”。

## 数据服务 services/catalog.js（E维护）
- list({keyword,district,area,businessDistrict,metroStation,theme,maxMinutes,sortBy,includeDrafts}) → Route[]。
- detail(routeId) → ExpandedRoute|null；每个stop新增point。
- facets({includeDrafts}) → {districts:string[],areas:string[],businessDistricts:string[],metros:string[],themes:string[]}，首项均为全部。
- metadata() → {city,datasetVersion,routeCount,pointCount}。
- snapshot() → 完整Catalog副本。
- replace(catalog) → Result。先验证完整数据再一次替换内存索引，失败无变化。
- 兼容旧catalog和pointById只读访问，返回副本。页面不得写入共享数据。
- list所有条件取交集，maxMinutes<=0表示不限，耗时指步行+停留。
- replace只管内存；更新模块负责先持久化、再调用replace，保证失败回退。
- 收藏ID不随数据替换而删除；我的收藏显示下架占位及原ID，用户可主动移除。

## 片区与搜索词契约（E维护）
- `contracts/areas.js`：`AREA_ORDER` 是六个规范片区名，六片区使用这些规范值，未登记片区也保留独立Tab。`parseAreas` 兼容别名（如「老城核心」「喷水池」）、全/半角括号、半角破折号，以及「老城核心（喷水池）/甲秀楼—青云市集」这类跨片区写法，返回规范名数组；未登记名称原样保留，不静默归并。`matchArea` 被 `list(area)` 与 `facets().areas` 共用，禁止再写 `r.profile.area === area` 直接比较。
- `contracts/keywords.js`：`expandKeyword` 把「美食」「带娃」「拍照」等口语词扩成同义词组（如美食→饮食/小吃/餐饮），`list(keyword)` 组内任一命中即算匹配。只做明确近义扩写，不做拼音或模糊匹配。
- `services/discover.js`：展示层纯函数（不读写wx，可单测）——`filterRoutes`（片区硬过滤＋关键词二次过滤）、`groupByArea`/`countByArea`、`areaTabs`（Tab 与计数）、`buildSections`（片区探索或附近片区／老城必逛／夜景美食，跨块按 id 去重）、`nearestArea`（haversine，缺坐标返回 null，不伪造距离）。


## Catalog和实体
根：schemaVersion=1、datasetVersion、city=贵阳、updatedAt、points[]、routes[]。
数据字段与XML转换保持一致，详见xml-contract.md。
Route：id/status/name/district/metroStation/summary/distanceKm/distanceKind/tags/stops/notice/sources及walkingMinutes/stayingMinutes/totalMinutes。
Stop：order/pointId/stayMinutes/walkMinutesFromPrevious。
Point：id/status/name/category/address/description/coordinates/notice/sources。
coordinates=null或{system:'gcj02',latitude,longitude}。
sources为{title,url,checkedAt}数组。verified的来源/坐标/引用必须满足规则。
schemaVersion是结构主版本；datasetVersion是内容版本，不是可直接用大小号比较的数字。

## 地图 services/map.js（C）
- routeView(routeId) → Result，data={routeId,name,markers,center,includePoints,totalCount,mappedCount,unmappedCount,polyline,routePlanningImplemented}。
- center为{latitude,longitude}|null，缺坐标时页面显示占位说明，不编造位置。
- marker.id为本次视图数字ID，pointId才是业务ID；不得将两者混用。
- openPoint(pointId) → Promise<Result>，仅verified+合法GCJ-02坐标可调用wx.openLocation；成功只表示打开地点，可在微信地图选择步行路线。
- 当前不返回步行规划线路，polyline=[]；不能用点位直线假充真实步行路线。
- 未来按地铁站反查应复用catalog.list({metroStation})，不要另写一份筛选逻辑。

## 收藏 services/favorites.js（已有）
list({strict=false}={}) → routeId[]；toggle(routeId) → boolean（收藏后的状态）。
list()保留旧兼容读取行为；页面使用list({strict:true})识别读取异常/坏缓存，抛STORAGE_ERROR而非伪装空收藏。toggle先严格读取再写入，失败不覆盖旧记录、不返回成功；不要求下架ID仍在catalog中，允许用户移除旧收藏。
读写异常由调用页面catch；旧boolean接口为兼容保留，不强行改成Result。

## 打卡 features/checkins/index.js（本机持久化已接入）
- list() → Checkin[]。
- toggle({routeId,pointId:null|string}) → Result。
- Checkin={id,routeId,pointId:null|string,createdAt:ISO8601字符串,photoIds?:string[]}，兼容旧记录，照片最多3张。
- routeId必须存在；pointId非空时必须属于该路线。路线打卡与单点打卡使用不同键。
- 同一对象重复toggle代表取消；创建时固定createdAt，不在读取时改写。
- 失败不修改缓存；写入完成才返回ok:true。
- 当前implemented=true；toggle成功data={checked:boolean,record:Checkin}。
- progress(routeId) → Result，成功data={completed,total,pointIds:[]}；只统计该路线有效单点打卡，路线级记录不算全部点位完成。
- list读取失败或格式损坏时抛STORAGE_ERROR，页面显示异常；toggle/progress返回失败Result，不覆盖原记录。
- 不随目录更新删除下架记录；列表可显示已下架路线/点位。
- attachPhoto({routeId,pointId,photoId}) → Result；在真实上传后保存引用，必要时创建单点打卡，不改旧createdAt。
- removePhoto({routeId,pointId,photoId}) → Result；保留打卡，只移除照片引用并加入待清理队列。
- 取消有照片的打卡同样先持久化清理队列，再改记录；队列失败不删除记录。清理器不会删除仍被记录引用的照片。

## 更新 features/update/index.js（E负责架构与实现统筹）
refresh() → Promise<Result>；成功data={datasetVersion,routeCount,pointCount}。
配置→超时请求→响应状态→validate→版本策略→缓存写入→replace。
不支持结构版本、JSON解析失败、数据校验失败、缓存失败均保留旧数据。
不得把服务端任意内容写入缓存后才验证。首次离线仍能使用随包数据。
当前implemented=true。使用config.catalogUrl真实GET请求；支持ETag/304。缓存键不变，值为{catalog,etag,fetchedAt}，兼容旧Catalog值。
restore() → Result；App.onLaunch恢复经校验的离线缓存。日期较旧的在线数据不替换当前数据；datasetVersion是不可排序的内容标识。同日不同版本允许更新；完整性使用ETag判断，不擅自比较版本号大小。

## 组件 components/route-card（D交设计，E统筹编码）
输入：route:Route|null、variant:string（grid为横向推荐卡）、saved:boolean（默认false）。
输出：open与favorite事件，detail均为{id:routeId}；原open接口兼容。
组件只展示并发事件，不调用navigateTo、不写收藏；收藏按钮catchtap避免冒泡打开详情。页面通过bind:open / bind:favorite绑定处理函数，持久化成功后再刷新saved。
封面仅展示HTTPS或/assets下图片；缺图、非法路径或加载失败显示“封面待补”，不伪造照片；难度按easy/medium/hard显示中文，缺失明确待补。

## 首页到路线库的筛选传递
getApp().globalData.pendingFilter可带keyword、area、district、businessDistrict、metroStation、theme、maxMinutes、sortBy和reset:boolean。路线库onShow消费后删除；reset=true先清空旧筛选，再应用有类型匹配的字段，避免隐藏条件遗留。
原district/area/keyword入口仍兼容；businessDistrict与旧district独立取交集。
耗时控件明确为2/4/8小时内（120/240/480分钟），包括步行与停留。“半天/全天”业务定义仍待A确认。
首页六宫格使用AREA_ORDER的六个值，空片区仍有入口；额外片区保留独立Tab。主题快捷入口使用THEMES。周末精选仅用catalog.list({sortBy:'duration'})的已核验路线，最多两条，不以草案补足。

## 变更规则
任何人不得自行改导出名、缓存键、字段含义；先提契约Issue，由E审核。
不要将旧issue编号A01误解为“你是组长”；角色按本轮A～F表执行。

## 表格扩展（已支持的数据层）
Point.photoTags缺省[]；Route.profile缺省null，结构与填写顺序见data-profile.md。
profile={area,businessDistrict,cover,difficulty,bestTime,audiences:[],themes:[],startPointId}，文本/起点可null，difficulty为easy/medium/hard或null。
area不回退到旧district；businessDistrict缺省时回退旧district。theme优先profile.themes，空数组才兼容tags。
sortBy支持distance/duration/difficulty升序；缺难度置末，平局按ID，未指定保持源顺序。数据替换仍先完整校验。

## 地图待补与已有在线能力
C的最低交付为routeView对应的路线点位与顺序标记。allPointsView()已接；locate()、planWalking({routeId})、searchNearby({keyword,location})列为后续选做，异步能力仍应返回Promise<Result>。
照片和更新已有真实HTTP实现，见../server/README.md；地图最低能力已整合，原生平台待验收。照片文件和用户记录不写入catalog/XML。
features/photos：upload({routeId,pointId})、download(photoId)、remove(photoId)、drainGarbage()均返回Promise<Result>。upload负责选图→设备授权→multipart→保存打卡引用，失败尝试回收服务器文件；download返回临时filePath。删除队列失败保留任务，返回打卡页后继续重试。
features/share-card：model(routeId)→Result，generate(routeId,page)→Promise<Result>（data.filePath为PNG），save(filePath)→Promise<Result>。必须至少有一个有效单点打卡；只显示实际进度，草案标识保留；微信转发路线路径与PNG图片分享分别处理。
现有toggle只代表本机记录持久化，不代表跨设备云端同步。

## E主流程接入
- 首页和列表关键词查询、Tab计数均复用catalog.list；支持沿途点位名，不让两个页面产生不同搜索结果。
- 定位仅在用户点击按钮后请求；拒绝后普通浏览可用。附近片区公里数是到近似片区中心的直线估算，不是路线导航距离。
- contracts/metros.js提取接驳描述中的单站名；facets().metros返回单站，list({metroStation})兼容单站名和旧整段描述，不改变XML原文。
- services/history.js：list()→{routeId,viewedAt}[]；record(routeId)→Result，验证真实路线后按最近浏览去重，最多50条。键为citywalk:history:v1，失败保留原缓存。
- 收藏/打卡/历史在当前设备持久化，不跨设备同步。详情提供onShareAppMessage路径与原routeId；平台转发仍需微信工具/真机验证。

## 网络失败诊断
services/http.networkFailure(error)统一处理wx.request/uploadFile/downloadFile回调：url not in domain list为DOMAIN_NOT_ALLOWED、timeout为TIMEOUT，其他为NETWORK_ERROR。页面仅显示安全message，不回传设备凭证或底层请求对象。新增提示不能代替AppID管理员配置合法域名或F真机复测。

本轮地图/数据验收不要求实地考察；具体线上资料复核口径见requirements.md。此范围调整不擅改既有DTO、status或缓存契约。

## B/C本轮集成补充
- routeView(id)保留原返回字段，新增includePoints（初始缩放范围）及总数/落图数/未落图数。路线marker附原stop.order、isStart、isEnd、编号callout；数字marker.id仍仅在当前视图使用。
- allPointsView()→Result，返回同形状数据，routeId=null；点位详情pointDetail(pointId)→Result保留C原字段。仅verified且坐标合法者落图，候选坐标不批量升级状态。
- 列表/marker选点后对当前已落图点更新view.center、清除初始includePoints边界；缺坐标点仍可看资料，中心不改变。切路线清理选中态；起终点缺坐标明确标示，不能拿中间点代替。
- 页面展示兼容旧“待现场复核”任务文案为“待线上资料复核”，保持源XML/JSON原内容；“以现场公告为准”等实际开放提示保留。
- 地图路线切换、标记和详情均不调用定位；导航仍为选做。微信实际缩放/气泡/点击效果需F实测。

C后续提交的orderHint已集成：路线至少2个可落图点时返回{kind:"sequence-only",isWalkingRoute:false,points}，否则null；全城视图始终null。polyline仍只为真实步行规划保留且为空。页面单独把orderHint渲染为带说明的虚线，底图失败保留列表并可重试，不调用定位。

C02 routesByMetro(station,{includeDrafts=false})→Result，成功data={station,routes,includeDrafts}；路线条目只含routeId/name/status/metroStation/totalMinutes/distanceKm，不含站点坐标。空站名或全部返回INVALID_DATA，未知站返回空列表。地图页遵循config.includeDrafts显式传参并展示草案状态，结果可选中对应路线；不请求定位。

## 企业交付前端与真实地图（最新）

openPoint已接微信内置地图：缺坐标/草案返回INVALID_POINT；无微信接口返回NOT_SUPPORTED；取消或失败返回MAP_OPEN_FAILED；仅真实success回调返回OK与data={pointId,opened:true}。不隐式调用getLocation，不声称路线已规划。原orderHint仅保留兼容，不再在页面渲染；polyline没有真实规划结果时仍为空。此项覆盖上文旧顺序虚线展示说明。

services/visuals提供授权照片映射与时间展示；源目录不改写。services/guide.answer(query,{routeId})提供本地资料查询及功能引导，不冒充模型或实时地图服务。全局city-guide组件触发visibility事件；地图页在助手打开时隐藏原生map，关闭后恢复原状态，避免原生层遮挡。

## 微信登录

首次默认打开登录页，也可直接以游客身份浏览。分享链接保留原目标页。“我的”可再次登录或退出。登录不会上传或跨设备同步旅行记录。

- `POST /citywalk/api/v1/auth/wechat` 接收 `{"code":"wx.login 签发的临时凭证"}`。仅服务端可向微信换取应用内身份；成功返回 201，包含 7 天有效的应用令牌及毫秒时间戳 expiresAt。
- `GET /citywalk/api/v1/auth/session` 核验 Bearer 登录令牌。`DELETE` 撤销当前会话。登录令牌可调用精灵，不能用于获取设备私有照片。
- 未配置时返回 503，临时代码无效或会话过期返回 401。服务端配置位于 /etc/citywalk/wechat.env，通过 `sudo /opt/citywalk/current/configure-wechat-login` 不回显输入。不应将 AppSecret 存在客户端、个人聊天或仓库中。
