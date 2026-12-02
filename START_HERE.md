# 团队从这里开始

这是可联调的v0.2团队框架。当前真实数据仍为3个点位、2条draft路线；8条路线/59个点位是计划规模，不是现有成果。

## 先做三件事
1. 运行 `npm run check`，确认数据和接口测试通过。
2. 读[分工](docs/team-tasks.md)，按A～F选择自己的模块。Ning-star0是C技术负责人，不是A组长。
3. 从最新main建立个人分支，只修改自己负责的目录；提交PR让C做技术审阅、A做需求验收。

## 七步主流程
首页发现 → 条件筛选 → 路线详情 → 路线地图 → 收藏 → 打卡 → 我的记录。
当前地图、打卡和在线更新只接好入口，返回明确的待实现状态；其余基础流程可用草案联调。

## 每个人填哪里
|角色|先读|主要填充位置|
|---|---|---|
|A 组长/需求/验收|[A任务卡](docs/modules/A.md)|docs/requirements.md、docs/evidence/|
|B 数据负责人|[B任务卡](docs/modules/B.md)|data/source/citywalk.xml、docs/data-review.md|
|C 你：整体架构|[C任务卡](docs/modules/C.md)|contracts/、services/、地图/更新接口与集成规范|
|D 设计/组件|[D任务卡](docs/modules/D.md)|styles/、components/、docs/design.md|
|E 业务开发|[E任务卡](docs/modules/E.md)|pages/home、routes、detail、mine、features/checkins/|
|F 测试/文档/演示|[F任务卡](docs/modules/F.md)|tests/、docs/test-plan.md、docs/evidence/|

以上代码目录均相对miniprogram。完整接口见[接口契约](docs/interfaces.md)。
优先使用现有服务，不在页面重新解析XML、不复制一份数据、不自建另一套ID。

## 一个填充示例
E实现打卡时，只替换features/checkins/index.js中的list/toggle，保持导出名与返回结构。
详情页已调用toggle，“我的”已调用list，所以不需要改动地图模块。
F按同一接口测试重启恢复、取消、配额失败；C审阅是否符合契约。

## 如何运行
微信开发者工具导入仓库根目录，在本机填写自己的AppID。当前游客配置只用于联调。
Node.js 20+、Python 3.9+和xmllint用于命令行检查；不需要npm第三方依赖。
本次没有执行微信开发者工具编译或真机验证。地图/在线更新实现任务待A协调认领，C审接口，F验收。
