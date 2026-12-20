# 贵阳城市微旅

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](./LICENSE)

XML驱动的轻量级Citywalk微信小程序，v0.3团队填充框架。先读[START_HERE](START_HERE.md)。

## 本次提供
- XML/XSD → JSON/JS构建链，数据版本1保持兼容。
- 首页、列表、详情、地图、打卡、我的六类页面与七步主流程入口。
- 统一数据服务、运行时校验、ID索引、返回副本及替换接口。
- 可复用路线卡片、样式变量。
- 参照表格的39项功能映射、可选XML扩展、独立片区/商圈筛选和排序服务；部分页面尚未接入。
- 照片与地图后续服务的边界见server/README.md；未部署该后端。
- 地图、打卡、更新的稳定接口与诚实stub。
- A～F六角色任务卡、18项待认领任务、PR模板和CI。

## 状态
真实源数据仍只有3个点位、2条draft路线。导航、打卡、在线更新未完成，不能作为已实现功能验收。
8条路线/59点位/51路段为候选目标；每条路线不共享点位时数量关系才为59-8=51。
当前小程序未在微信开发者工具或真机上验证，不以Node测试代替平台验证。

## 技术与命令
```sh
npm run data:build
npm run check
npm run data:release
```
最后一个命令在当前draft数据下应失败，这是发布门禁，不是故障。
Node.js 20+、Python 3.9+、xmllint；无第三方npm依赖。
默认随包数据，服务器数据地址为空，未部署新服务或改动已有诗词项目。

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

## 许可证

本项目有权授权的原创内容采用 [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE)。第三方代码、数据、素材保留各自原有条款，不在本次重新授权范围内。
