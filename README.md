# 贵阳城市微旅

XML驱动的轻量级Citywalk微信小程序，v0.4 E主流程集成。先读[START_HERE](START_HERE.md)。

## 本次提供
- XML/XSD → JSON/JS构建链，数据版本1保持兼容。
- 首页、列表、详情、地图、打卡、我的六类页面与七步主流程入口。
- 统一数据服务、运行时校验、ID索引、返回副本及替换接口。
- 可复用路线卡片、样式变量。
- 参照表格的39项功能映射、可选XML扩展、独立片区/商圈筛选和排序服务；部分页面尚未接入。
- 照片与在线目录接口见server/README.md；Python轻量服务与独立部署配置已提供。
- 本机打卡、照片上传/删除、分享卡片、在线更新、进度和历史已接入，失败不伪报成功。
- A～F六角色任务卡、18项待认领任务、PR模板和CI。

## 状态
当前随包数据以data/source/citywalk.xml为准；PR #7的8路线/59条记录仍在内容审核，不能当作全已核验发布数据。
本机打卡、取消、进度、我的记录、历史、列表排序、照片上传/删除、Canvas打卡卡片与在线目录更新已接入。C先交地图路线标记，真实导航/规划选做；微信工具/真机验收由F执行，逻辑测试不能替代平台验证。
数据PR的8路线/59记录/51路段可在独立预览分支联调；不因此解除draft发布门禁。
真实AppID已在官方微信工具运行。原生模拟器已验证筛选、收藏、打卡、Canvas旅程卡、真实照片HTTP链路及在线更新；相册选择、保存、实际分享与微信地图步行仍需手机确认。

## 技术与命令
```sh
npm run data:build
npm run check
npm run data:release
```
最后一个命令在当前draft数据下应失败，这是发布门禁，不是故障。
Node.js 20+、Python 3.10+、xmllint；无第三方npm依赖。运行完整检查前先执行 `python3 -m pip install -r server/requirements.txt`（建议虚拟环境），照片HTTP测试会在回环地址使用临时端口。
默认随包数据，支持通过配置的HTTPS接口检查在线更新；独立Citywalk服务已部署。账号与合法域名配置见[微信账号接入](docs/wechat-account.md)。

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
A（Chen-322）为组长/需求/业务验收负责人，F（AvenBai）负责测试/文档/演示，E（Ning-star0）为架构/核心开发负责人。GitHub仓库所有者与小组组长不等同。

E接入、复现与F验收步骤见[主流程联调说明](docs/e-integration.md)。

## 导入微信开发者工具

导入仓库根目录，项目已配置真实 AppID `wx768aee6d63f8f3f8`。全量数据使用 `preview/e-pr7-pr9`；成员需要对应微信开发者/体验者权限，域名校验保持开启。三类服务器合法域名已保存，真机复测步骤见[微信账号接入](docs/wechat-account.md)。

## 本轮路线验收

无需实地走查；线上资料和可追溯坐标支撑地图路线名称、起终点及顺序标记即可，距离/耗时标估算。导航/真实规划/附近POI选做，不以12个verified或全verified路线作为课堂演示门槛。详见[当前范围](docs/requirements.md)。

## 前端界面改版

六页图文界面与微旅精灵已接入，使用真实贵阳摄影，保持数据状态和原有业务。设计、文案原则与平台待验收项见[设计交接](docs/ui-design.md)，逐图来源见[图片许可](docs/media-sources.md)。执行 python3 preview/server.py --port 8789 可在本机浏览器交互预览；[浏览器截图](docs/ui-evidence/README.md)不替代微信验收。

[微信原生验收记录](docs/native-verification.md)：8个WXML与10个WXSS编译通过，111项检查通过，原生模拟器主流程及真实HTTP已验证；手机步骤保留待验收。

微旅精灵的工具、隐私边界与维护配置见[助手接入说明](docs/guide-agent.md)。
