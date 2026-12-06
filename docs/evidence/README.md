# 验收证据目录
本目录初始为空记录，不代表任何测试或会议已经完成。
每个实现者提交模块说明、运行步骤与截图；F统稿，A确认业务验收。
## 会议记录模板
日期、参与者、讨论项、决定、负责人、下一步；仅在会议实际发生后新增纪要。
## 证据索引
|任务|提交/PR|验证环境|操作步骤|截图或录屏|结果|审核人|
|---|---|---|---|---|---|---|
|F01 自动化检查（本机）|本地分支，未提 PR|Windows，Node 20 系 / Python3|`node --test tests/*.test.cjs`；`python3 scripts/validate_order.py`；`python3 scripts/validate_contract.py`；`python3 -m unittest discover -s tests -p "test_*.py"`|命令行输出（无截图）|Node 20/20 通过；顺序与契约自检通过；Python 18/18 通过（xmllint 缺失时已回退 lxml 按同一份 XSD 校验）|待 A/F 复核|
|B 数据集交付|PR #7（接 issue #12）|Windows，Node 20 系 / Python3|重生成 XML/catalog.json/catalog.js 与 5 份 CSV、汇总 XLSX；跑两个 validate 脚本与 Node 测试|命令行输出（无截图）|8 路线 / 59 点位 / 51 路段；verified 5 / draft 54；@Chen-322 以 A 角色批准数据集交付；gyp_035、gyp_059 来源与坐标依据按 #12 待补齐，未验证项不视为完成|待 A/F 复核|
|首页/筛选/推荐分块流|PR #9（F1.1/F1.2/F1.4/F2.1/F2.2）|—|owner 评审 3 条线程；@Chen-322 A 角色业务验收|GitHub 评审记录（邮件转述 + 评论 7457631745）|A 批准页面与逻辑层交付；三条线程已在 commit `8203317` 修复并 resolve：① 定位改按钮手动触发；② 检索索引补点位名并补一致性回归；③ 未定位改「片区探索」。PR9 工作树 Node 30/30 通过；地图实现与真机验证不在该 PR 范围|待 owner 复核|

不要为了满足“7份纪要”“15页PPT”而虚构过程或成果。
