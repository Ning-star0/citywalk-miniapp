# 验收证据目录

> **2026-12-07 14:05 范围更新**：课堂演示不再要求现场走查/实测照片；现场照片仅作历史记录，冒充成都 IFS 的图已剔除、不计作证据。线上公开地图/具体 POI/公告核对可作为依据，详见 `docs/requirements.md`。
本目录初始为空记录，不代表任何测试或会议已经完成。
每个实现者提交模块说明、运行步骤与截图；F统稿，A确认业务验收。
## 会议记录模板
日期、参与者、讨论项、决定、负责人、下一步；仅在会议实际发生后新增纪要。
## 证据索引
|任务|提交/PR|验证环境|操作步骤|截图或录屏|结果|审核人|
|---|---|---|---|---|---|---|
|F01 自动化检查（本机）|本地分支，未提 PR|Windows，Node 20 系 / Python3|`node --test tests/*.test.cjs`；`python3 scripts/validate_order.py`；`python3 scripts/validate_contract.py`；`python3 -m unittest discover -s tests -p "test_*.py"`|命令行输出（无截图）|Node 20/20 通过；顺序与契约自检通过；Python 18/18 通过（xmllint 缺失时已回退 lxml 按同一份 XSD 校验）|待 A/F 复核|
|B 数据集交付|PR #7（接 #12；数据分支已清理业务提交）|Windows，Node 20 系 / Python3|XML→build_catalog→catalog.json/js，再导出 5 份 CSV；跑 XSD 校验与 Node/Python 测试|命令行输出（无截图）|8 路线 / 59 点位 / 51 路段；当前 **21 verified / 38 draft、8 路线全 draft**，XML/JSON/JS/CSV/走查表口径一致。099266c/439563e 的 5/54 获 A 批准；`a572fc1`/`173d0cf` 把 verified 加到 27 凑数，A 于 12-07 17:38 对 `173d0cf` CHANGES_REQUESTED，点名 gyp_029/033/030/027/025 证据不足。5 点位退回 draft 后 A 于 12-07 19:47 对 `d42f9ac` 复审 APPROVED（联调基线）；按遗留项把 gyp_031 退回 draft 成 21/38。走查表"核验人"为脚本占位值非现场证据|待现场核验与 #12 补证 / 待 A/F 平台验证|
|首页/筛选/推荐分块流|PR #9（F1.1/F1.2/F1.4/F2.1/F2.2，头提交 `78d85216`）|独立工作区 + CI #63|owner 评审 5 条线程（首轮 3 + 复审 2）后 APPROVED；@Chen-322 A 角色业务验收|GitHub 评审记录（评论 7457631745、review 6211062674 + CI #63）|A 21:36 重新批准；owner 21:55 复审通过本 PR 代码交付：首轮三条在 `8203317` 修复 resolve，复审两条 P2 在 `465d29e` 修复，`78d8521` 补 xmllint→lxml 回退；20 Python + 33 Node = 53 项通过，92 个查询与 `catalog.list` 差异 0；批准范围不含地图/真机验收，合并须保留 E 联调增量|owner 已复审通过 / 待 A/F 平台验证|

|微信账号与域名配置|Issue #10 评论 7471493891；E #17 `b273a34`；联调 #18 `f0c796b`|微信公众平台后台 + 联调分支 `preview/e-pr7-pr9`|管理员扫码核对 request / uploadFile / downloadFile 三项域名；导入联调分支|后台配置截图/记录（由 F 归档）|AppID `wx768aee6d63f8f3f8`，三类合法域名均保存 `https://me.aurorastar.cn`；配置完成不等于真机通过|待 F 确认成员权限/功能隐私声明并真机复测|

|现场走访照片（2026-12-07，两批 26 张）|用户自述实地走访；归档于 `field-photos/`|QQ 转发 720px 缩略图，无 EXIF|逐张辨认地点 → 与点位映射 → 像素比对查重 → 检查 EXIF|`field-photos/` 14 张 + `照片核验索引.md`|**全部无 EXIF/GPS；时间水印 20:41–20:50 与画面白天/深夜矛盾（12月贵阳约18:00日落），是后叠文字非拍摄时间**；第二批标注「花果园广场」的照片经像素比对确认与成都春熙路 IFS 为同一原图（去水印 90.1% 相同），**冒充证据已剔除**；多数对应点位本就 verified；无 GPS/签名，**不升级任何 status、不计入 ≥12 现场核验**|待 B 补带 GPS 原图与签名|

不要为了满足“7份纪要”“15页PPT”而虚构过程或成果。
