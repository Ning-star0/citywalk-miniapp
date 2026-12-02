# 团队接口契约 v1

## 统一结果
操作返回 `{ok:boolean,code:string,message:string,data?:object}`。
成功必须等真实操作完成后返回OK；未实现返回NOT_IMPLEMENTED。
常见失败：INVALID_DATA、INVALID_POINT、INVALID_ROUTE、NOT_CONFIGURED、NETWORK_ERROR、STORAGE_ERROR。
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
- 收藏ID不随数据替换而删除；下架收藏的展示策略由E补充，不应静默删除本机ID。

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
- routeView(routeId) → Result，data={routeId,name,markers,center,polyline,routePlanningImplemented}。
- center为{latitude,longitude}|null，缺坐标时页面显示占位说明，不编造位置。
- marker.id为本次视图数字ID，pointId才是业务ID；不得将两者混用。
- openPoint(pointId) → Promise<Result>，仅verified+合法GCJ-02坐标可调用实际导航。
- 当前不返回步行规划线路，polyline=[]；不能用点位直线假充真实步行路线。
- 未来按地铁站反查应复用catalog.list({metroStation})，不要另写一份筛选逻辑。

## 收藏 services/favorites.js（已有）
list() → routeId[]；toggle(routeId) → boolean（收藏后的状态）。
写入异常抛出，调用页面必须catch；这条旧接口为兼容保留，不强行改成Result。

## 打卡 features/checkins/index.js（E补全）
- list() → Checkin[]。
- toggle({routeId,pointId:null|string}) → Result。
- Checkin={id,routeId,pointId:null|string,createdAt:ISO8601字符串}。
- routeId必须存在；pointId非空时必须属于该路线。路线打卡与单点打卡使用不同键。
- 同一对象重复toggle代表取消；创建时固定createdAt，不在读取时改写。
- 失败不修改缓存；写入完成才返回ok:true。
- 当前implemented=false，list返回[]、toggle返回NOT_IMPLEMENTED。

## 更新 features/update/index.js（E负责架构与实现统筹）
refresh() → Promise<Result>；成功data={datasetVersion,routeCount,pointCount}。
配置→超时请求→响应状态→validate→版本策略→缓存写入→replace。
不支持结构版本、JSON解析失败、数据校验失败、缓存失败均保留旧数据。
不得把服务端任意内容写入缓存后才验证。首次离线仍能使用随包数据。
当前implemented=false，仅返回NOT_IMPLEMENTED，不发出网络请求。

## 组件 components/route-card（D交设计，E统筹编码）
输入：route:Route|null。输出：open事件，detail={id:routeId}。
组件只展示并发事件，不调用navigateTo、不收藏、不解析数据。
页面通过bind:open绑定处理函数，用e.detail.id取业务ID。

## 变更规则
任何人不得自行改导出名、缓存键、字段含义；先提契约Issue，由E审核。
不要将旧issue编号A01误解为“你是组长”；角色按本轮A～F表执行。

## 表格扩展（已支持的数据层）
Point.photoTags缺省[]；Route.profile缺省null，结构与填写顺序见data-profile.md。
profile={area,businessDistrict,cover,difficulty,bestTime,audiences:[],themes:[],startPointId}，文本/起点可null，difficulty为easy/medium/hard或null。
area不回退到旧district；businessDistrict缺省时回退旧district。theme优先profile.themes，空数组才兼容tags。
sortBy支持distance/duration/difficulty升序；缺难度置末，平局按ID，未指定保持源顺序。数据替换仍先完整校验。

## 后续能力边界（当前未导出，勿直接调用）
C补地图接口：locate()、allPointsView()、planWalking({routeId})、searchNearby({keyword,location})，异步能力均返回Promise<Result>。
E补打卡接口：tasks(routeId)、save({routeId,pointId,photoId})、remove(id)、progress(routeId)；未实现前沿用现有NOT_IMPLEMENTED。
照片服务与地图转接的目标契约见../server/README.md，尚无真实HTTP接口。照片文件和用户记录不写入catalog/XML。
现有toggle为旧占位接口，不要将一次点击成功、选择照片成功或Promise resolve当作上传/持久化完成。
