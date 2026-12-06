# D · 设计交付（v1）

角色 D 的设计工作区。**只放设计材料，不放 WXSS / 组件 JS / 页面业务代码**；通用页面由 E 实现，地图外观由 C 实现。

## 这一版有什么

| 文件 | 说明 |
|---|---|
| [spec-v1.md](spec-v1.md) | 视觉基础（颜色/字号/间距/圆角）、组件清单与状态、六页说明、状态矩阵、交接与未完成项 |
| [prototype/index.html](prototype/index.html) | 六页可滚动原型：首页、路线列表、详情、地图、打卡、我的；按 F 编号标注功能点 |
| [prototype/states.html](prototype/states.html) | 8 个通用状态：加载、空结果、错误、草案、缺封面、缺坐标、权限拒绝、未实现/保存失败 |
| [prototype/style.css](prototype/style.css) | 原型样式；色值与 `miniprogram/styles/tokens.wxss` 对齐，新增值见 spec §2.1 |
| [prototype/shots/](prototype/shots/) | 六页单屏（750×1624）、六页总览（2440×950）、状态板（2608×1240） |

## 怎么看

- 直接双击 `prototype/index.html`，横向查看六页；页面内可上下滚动。
- 单屏截图模式：`prototype/index.html?screen=home`（可选 `home` / `routes` / `detail` / `map` / `checkins` / `mine`）。
- 状态板：`prototype/states.html`。
- 原型里的文案、数据都来自当前仓库（3 个点位、2 条 draft 路线），**不是已核验数据**。

## 对应任务与功能

| 任务 | 本版覆盖 | 还缺 |
|---|---|---|
| D01 六页原型与交互 | 六页主流程、加载/空/错误/草案/权限/未实现状态 | 收藏星标、分享面板、部分交互细节 |
| D02 视觉规范与素材 | 颜色/字号/间距/圆角、组件清单、缺图与缺坐标样式 | 正式封面与图标素材、素材来源记录 |
| D03 两轮视觉走查 | 走查清单口径（spec §5、§7） | 等 C03/E03 可运行页面后做真实截图与复查 |

功能点覆盖：F1.1–F1.5、F2.1–F2.7、F3.1–F3.7、F4.1–F4.7、F5.1–F5.5、F6.1–F6.4 的视觉与交互位。**入口或版式存在不等于功能完成**，状态按 `docs/feature-matrix.md` 的实际实现为准。

## 边界

- 不修改 `miniprogram/` 下的业务代码；原型 HTML/CSS 仅用于设计评审与截图，不并入小程序包。
- 不改 `docs/interfaces.md` 的导出名、字段或缓存键；需要改契约先提 Issue 给 E。
- 不写“已核验”“已完成”或虚构的走查记录；未实现项保持“待实现”。

## 下一步

1. 本目录不参与小程序编译；提交前在 WSL 或 CI 跑一次 `npm run check`，PR 里写实际结果。
2. 在 Issue 认领并贴出 `prototype/shots/overview.png` 与本 README。
3. 等 C/E 页面可运行后，按 spec §8 做第一轮走查，问题登记到 `docs/evidence/`，修复后复查。
