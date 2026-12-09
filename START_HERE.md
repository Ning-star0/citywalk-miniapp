# 团队从这里开始

v0.3按39项功能清单组织，是可联调框架，不是已完成产品。现有数据集为 8 条路线 / 59 点位 / 51 路段，其中 5 点位已核验（gyp_010/016/026/028/053），无完整已核验路线，其余 54 点位与 8 条路线为 draft。

## 最新职责
- A：组长、需求、进度、业务验收。
- B：数据整理和核验。
- C：只负责地图，包括地图页、标记、导航和地图异常处理。
- D：只负责设计，包括原型、视觉规范、素材与视觉走查；不承担组件或页面编码。
- E：整体架构、数据契约、公共服务与技术集成，并统筹非地图功能开发。
- F：测试、文档统稿、演示和汇报。

Ning-star0对应E架构负责人，不是A组长。所有任务以本表和各角色任务卡为准。

## 开工
1. 运行npm run check，读docs/interfaces.md。
2. 到docs/modules/A.md至F.md阅读自己的任务卡。
3. 从已确认的框架基线建立个人分支，按文件边界填充模块，交E技术审阅、A业务验收。

## 填哪里
|角色|主要位置|
|---|---|
|A|docs/requirements.md、docs/evidence/|
|B|data/source/citywalk.xml、docs/data-review.md|
|C|pages/map/、services/map.js、地图专用素材|
|D|docs/design.md、原型和视觉素材，不修改业务代码|
|E|contracts/、公共services/、五个非地图业务pages、components/、styles/、features/|
|F|tests/、docs/test-plan.md、实际验收证据|

代码目录相对miniprogram。D交设计规范，E实现通用样式和组件；C实现地图模块外观并遵守D的规范。
七步主流程：首页→筛选→详情→地图→收藏→打卡→我的记录。
地图导航、打卡、更新未实现时明确返回NOT_IMPLEMENTED，不假报成功。

## 运行
微信开发者工具导入仓库根目录，使用 `project.config.json` 中的公开 AppID `wx768aee6d63f8f3f8`；request / uploadFile / downloadFile 三类合法域名均已配置为 `https://me.aurorastar.cn`。Node.js 20+、Python 3.9+用于检查；xmllint 可选，缺失时回退 lxml 校验，无npm第三方依赖。
E 联调入口为 PR #18 的 `preview/e-pr7-pr9`；AppID 与域名配置完成不等于真机通过。C负责地图平台接入，E审阅架构，F仍需在同 AppID、开启域名校验时确认成员权限/功能隐私声明并完成真机复测。

## 按表格开工
先查[39项功能映射](docs/feature-matrix.md)，再查[可直接填写的XML扩展](docs/data-profile.md)。
共六类页面：首页、列表、详情、地图、打卡、个人中心。本机打卡记录、打卡进度与分享卡片已实现；E 联调版已接入照片上传/私有下载/删除与在线更新服务（`https://me.aurorastar.cn/citywalk/api/v1`），本数据分支未包含该业务实现。
每人至少3次有意义的commit、至少1个合并PR；分支保护是否生效由A/仓库管理员核实。
