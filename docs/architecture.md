# 架构与团队模块边界

## 角色边界
A负责需求和业务验收，B负责数据，C只负责地图，D只负责设计，E负责整体架构，F负责测试与文档。
E（Ning-star0）维护公共接口和技术集成，并统筹非地图功能的编码。
C不承担XML契约、全局服务、CI或全项目集成；D不承担页面/组件代码。

## 数据流
```mermaid
flowchart TD
  B[B：XML数据与来源] --> X[XSD与构建脚本]
  X --> V[E：运行时校验与数据服务]
  D[D：页面原型与视觉规范] -.设计交接.-> UI[E：组件与业务页面]
  D -.地图视觉规范.-> M[C：地图页和地图适配]
  V --> UI
  V --> M
  UI --> K[E统筹：打卡与更新]
  K --> V
  F[F：测试与证据] -.验证.-> UI
  F -.验证.-> M
  A[A：需求验收] -.验收.-> F
```

## 文件归属
- contracts/、services/catalog.js、services/favorites.js：E维护公共契约和服务。
- services/map.js、pages/map/：C实现地图业务，遵守E定义的接口。
- components/、styles/、五个非地图业务pages、features/：E统筹开发，按D交付的设计实现。
- docs/design.md与原型/视觉素材：D负责；不默认要求D写代码。
- data/source/：B填数据，E审契约，F检查来源证据。
- tests/和验收文档：F组织，模块实现者提交自己的测试与截图。
- 图标：D可交视觉稿，E实现通用图标，C负责地图专用素材接入。

## 接入规则
页面不解析XML，使用catalog服务；公共字段、函数、缓存键的变更先由E审核。
C的地图接口输出marker/center等DTO，导航仅对已核验GCJ-02坐标开放。
D只设计六类页面及状态，不决定数据字段或实现技术。
E负责公共数据校验、更新策略和集成；本机打卡、进度与历史已接入，网络更新、照片上传和地图导航仍待实现。
草案发布门禁保持不变，不能把框架或占位数据当成已完成能力。

## 对齐39项功能
详见feature-matrix.md，每项保留F编号。六页分别为home/routes/detail/map/checkins/mine；相册/分享为打卡能力，个人中心仍独立。
route.profile把area与businessDistrict分开，原district只保留旧商圈兼容；photoTags存公共拍照任务，不存用户照片。
六主题按表格固定为饮食/观光/夜景/亲子/文艺/滨河。扩展字段已经过XML和运行时校验，未填写的内容不编造。
C提供定位、地图视图、真实规划与POI适配；E复用本地catalog完成地铁/片区/商圈反查、推荐和业务入口。
服务器只承担后续照片上传与外部地图接口转接，离线浏览/静态检索/收藏不依赖它。当前server/仅接口设计，没有服务实现或线上部署。
