# D · 设计交付

角色 D 的设计工作区。只放设计材料，不放 WXSS / 组件 JS / 页面业务代码。

**当前基准**：`preview/e-pr7-pr9` `f64d563`（PR #18）。`prototype/` 与 `spec-v1.md` 是 12-06 的 v1 历史稿，保留对照；v1.1 之后以本页与 `spec-v1.1.md` 为准。

## 交付索引

| 文件 | 说明 |
|---|---|
| [spec-v1.1.md](spec-v1.1.md) | 当前 token、字号/触控、六片区、状态、浮层与分享卡规则 |
| [review/2026-12-10-visual-review.md](review/2026-12-10-visual-review.md) | 第一轮视觉复核：六页 + 精灵 + 分享卡 + 小屏静态审查，问题 R01–R15 |
| [review/assets/](review/assets/) | 复核用原生截图（来源/日期见 assets/README） |
| [share-card/README.md](share-card/README.md) | 9:16 旅程卡、无照片版、分享面板、收藏星标规范 |
| [share-card/share-card-9x16.png](share-card/share-card-9x16.png) | 主稿 1080×1920 |
| [share-card/share-card-9x16-no-photo.png](share-card/share-card-9x16-no-photo.png) | 无照片品牌版 |
| [share-card/share-panel-375.png](share-card/share-panel-375.png) | 分享面板 375×812 |
| [prototype/](prototype/) | v1 六页低保真原型（历史），当前实页以联调版为准 |
| [spec-v1.md](spec-v1.md) | v1 规范（历史），冲突处以 v1.1 为准 |

## 状态（对应 D01–D03）

| 任务 | 状态 | 说明 |
|---|---|---|
| D01 六页原型与交互 | 第一版已交，待修订 | v1 为历史；当前六页由 E 实现，D 以复核问题表交接 |
| D02 视觉规范与素材 | v1.1 已交，待落地 | token/组件/分享卡/小屏规则；正式封面与图标素材仍缺 |
| D03 两轮视觉走查 | 第一轮完成，第二轮待做 | 第一轮基于 12-08 原生截图 + `f64d563` 代码；320 原生截图、修复后复查未做 |

功能覆盖：六页主流程、六片区、收藏、打卡记录/上传/进度/旅程卡、地图、我的、精灵、分享面板。**入口或版式存在不等于功能完成**，以 `docs/feature-matrix.md` 与实机结果为准。

## 怎么看

- 复核报告先看 §5 问题表；分享卡看 PNG/SVG；规范看 v1.1。
- v1 原型：浏览器打开 `prototype/index.html`；单屏 `?screen=home|routes|detail|map|checkins|mine`。
- 320 小屏：v1.1 §2 有换算规则；复核报告 §4 有静态审查，**尚无 320 原生截图**。

## 边界

- 不修改 `miniprogram/` 业务代码；原型 HTML/CSS 仅用于设计评审。
- 不改 `docs/interfaces.md` 的导出名、字段、缓存键；需要改契约先提 Issue 给 E。
- 不写“已核验/已完成”，不伪造走查记录；未实现项保持待实现。

## 下一步

1. E/C 修复核 R01/R03/R04/R05/R09/R12，D 复查。
2. F/E 补 320×568 与上传失败/相册拒绝截图，D 更新复核报告第二轮。
3. 正式封面/图标素材与来源补齐；二维码由 A 提供后替换占位。
4. 提交本人设计 PR（Refs #14），PR 里写明改了什么、怎么验证、未完成项。
