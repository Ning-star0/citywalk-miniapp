# E在线能力交接记录

历史基线日期：2026-12-06；最新同步见文末。公开服务前缀：`https://me.aurorastar.cn/citywalk/api/v1`。

## F反馈的微信启动阻断修正

F在PR #19提供914ef8c的模拟器复现：微信只查找`features/update.js`，不会使用Node的目录index回退，导致App启动失败。已将App入口、打卡/我的页面、照片/分享卡模块共9处目录引用改为显式`index.js`。

新增文件式模块加载回归：修复前重现同一`features/update.js is not defined`，修复后App冷启动和六页模块加载通过；完整检查现为Python25+Node46=71项。此回归模拟微信文件解析规则，不能替代F在同一开发者工具/真机重新编译、冷启动与主流程取证。下文70项和公网记录是修正前功能基线的历史证据，保留不改写。

## 已实现

- 点位照片：选图→动态设备凭证→真实multipart上传→保存打卡引用；授权下载预览、删除、失败补偿与离线待删除队列。最多3张/点，5MB/张；不跨设备同步。
- 打卡卡片：以实际记录/进度绘制Canvas PNG，可预览和保存相册；附可用上传照片；草案标签保留。路线微信转发路径另行提供。
- 在线目录：GET/ETag/304、完整校验、旧日期拒绝、先缓存再替换、启动时恢复合法缓存。更新失败保留当前数据。
- 服务：独立citywalk用户，127.0.0.1:8793，systemd自启；仅反向代理专用API路径。SQLite/图片位于私有目录，凭证摘要存库，图片重编码清除EXIF，单设备32MB/总256MB。

## 验证证据

完整`npm run check`使用Python虚拟环境依赖；Python 25项 + Node 45项 = 70项。
`tests/test_server.py`在本机临时端口执行真实HTTP；客户端单测使用wx替身。

`python server/smoke.py --base https://me.aurorastar.cn/citywalk/api/v1`已对公网HTTPS完成：health、catalog、ETag 304、multipart上传、原设备JPEG下载、无授权401、跨设备读取/删除404、重新编码及无EXIF、坏文件415、超5MB 413、删除后404。测试图片已全部删除，未输出凭证。

线上目录版本`2026-12-06.2-review`，8路线/59点位/51路段；5个由B标记verified、54draft，全部路线draft。线上catalog SHA-256为`b04eea29554978dfaadc157be13ea8ff82daf92bf0b0a51895f1b34dc1ce7634`。具体来源复核见联调分支`docs/data-review-latest.md`。

部署后服务active，重启次数0；原`/var/www/me/index.html`与`/opt/shiguang/static/poems.json`前后SHA-256一致。站点备份`/etc/nginx/sites-available/me.aurorastar.cn.citywalk-backup-20261206T115459Z`。未升级系统Python。

## F平台验收与其他成员

使用PR #18联调分支`preview/e-pr7-pr9`（含B数据与E功能），导入根目录project.config.json；PR #17为E功能审阅分支，随包仍为主分支的2条示例数据。

2026-12-07 已核对真实AppID与三类合法域名保存成功，见[账号接入](wechat-account.md)。F（AvenBai）需确认当前微信成员权限与实际功能隐私声明，再使用同一AppID验证开发者工具编译、真机选择/拒绝权限/上传/重开/下载/删除、Canvas导出与保存相册、实际转发、在线更新与断网恢复，记录提交号/工具版本/设备与截图。当前没有将这些平台步骤写为已验收。

C先完成路线标记，导航/规划/POI选做；D继续界面视觉检查，B线上复核来源与坐标，无需实地走查，A（Chen-322）统筹验收，F整理报告/录屏。小程序发布二维码依赖真实AppID及平台流程，服务器已上线不等于小程序已发布。

## 2026-12-07 B/C最新整合

本轮PR #18整合B 0a33402、C c616746，保留真实AppID和现有E功能。当前为8路线/59记录/51路段，21条提供者标记verified、38draft，31条有坐标；21条满足现有地图落图门槛，8条路线仍draft。旧5/54统计仅为上文历史证据。

完整检查100项（Python25 + Node75）通过；含真实HTTP服务端测试与wx替身客户端测试，不替代微信工具/设备证据。在线目录版本2026-12-07.1-integration，本地/线上SHA-256均为4c6e8c38009ff174c443189d194a268ce6a4955f47b27173872b13797d337066；health200、catalog200、ETag条件请求304。本次仅原子同步目录并保留备份，不重启业务服务；首页与诗词文件哈希核对未变。照片上传等历史公网验证未冒充本轮平台复测。

F请取最新PR #18联调提交，复测路线选择、原站序/真实端点、列表和标记聚焦、虚线说明、底图失败/重试，以及照片/卡片/更新/断网与重启。无坐标的gyr_008显示明确空态；B可继续线上补来源与坐标，无需实地行走。
