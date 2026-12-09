# 贵阳城市微旅

XML驱动的轻量级Citywalk微信小程序，v0.3团队填充框架。先读[START_HERE](START_HERE.md)。

## 本次提供
- XML/XSD → JSON/JS构建链，数据版本1保持兼容。
- 首页、列表、详情、地图、打卡、我的六类页面与七步主流程入口。
- 统一数据服务、运行时校验、ID索引、返回副本及替换接口。
- 可复用路线卡片、样式变量。
- 参照表格的39项功能映射、可选XML扩展、独立片区/商圈筛选和排序服务；部分页面尚未接入。
- 照片与地图后续服务的边界见server/README.md；E 联调版已接入 `https://me.aurorastar.cn/citywalk/api/v1`，本数据分支未包含该业务实现。
- 地图、打卡、更新的稳定接口与诚实stub。
- A～F六角色任务卡、18项待认领任务、PR模板和CI。

## 状态
当前数据集：8条路线、59点位、51路段；5点位已核验（gyp_010/016/026/028/053），无完整已核验路线，54点位与8条路线仍为 draft。
地图导航、照片上传、外部 POI 检索等能力未完成，不能作为已实现功能验收；本机打卡记录、打卡进度与分享卡片已实现。
当前小程序未在微信开发者工具或真机上验证，不以Node测试代替平台验证。

## 技术与命令
```sh
npm run data:build
npm run check
npm run data:release
```
最后一个命令在当前draft数据下应失败，这是发布门禁，不是故障。
Node.js 20+、Python 3.9+（xmllint 可选，缺失时回退 lxml 校验；无第三方npm依赖）。
本数据分支默认随包数据；E 联调版已配置公开 AppID `wx768aee6d63f8f3f8` 与三类合法域名，服务器地址 `https://me.aurorastar.cn/citywalk/api/v1`。配置完成不等于平台/真机验收通过。

## 文档
- [架构与模块边界](docs/architecture.md)
- [公共接口与DTO](docs/interfaces.md)
- [XML规范](docs/xml-contract.md)
- [39项功能及负责人](docs/feature-matrix.md)
- [片区/商圈/主题/拍照任务数据](docs/data-profile.md)
- [六人分工](docs/team-tasks.md)
- [GitHub协作](CONTRIBUTING.md)
- [模块验收](docs/acceptance.md)

仓库：[Ning-star0/citywalk-miniapp](https://github.com/Ning-star0/citywalk-miniapp)。
A为组长，E（Ning-star0）为架构/核心开发负责人。GitHub仓库所有者与小组组长不等同。
