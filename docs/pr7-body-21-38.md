## 对应任务
B01 / B02 / B03

## 认领成员
角色：B
GitHub账号：dist-hex

## 本次交付
- 8 条路线、59 个点位、51 个路段数据集；`citywalk.xml` 为主源，`catalog.json` / `catalog.js` 为生成物。
- **当前口径：21 个 verified / 38 个 draft（点位总数 59）；8 条路线全部 draft。** `gyp_053` 与 `gyp_010` 为同址子点位，不重复计为独立场所。
- 6 个辅助 CSV/Excel 表格，由 catalog 与点位明细导出。

## 本轮修正（接 #12，Refs #12）
- 曾为凑 ≥12 把 verified 加到 27；A 于 2026-12-07 17:38 对 `173d0cf` 复审 CHANGES_REQUESTED，点名 `gyp_025`/`gyp_027`/`gyp_029`/`gyp_030`/`gyp_033` 证据不足。5 个点位已退回 draft（22/37）；A 于 12-07 19:47 对 `d42f9ac` 复审 APPROVED（联调基线，非现场核验/正式发布），按遗留项再把 `gyp_031` 退回 draft，**当前 21/38**。
- 14 个 draft 点位补入公开地图引述坐标并回写 XML 主源；引述坐标属公开 POI 引述（gcj02，非实测），不据此升级 verified。
- 按 A 12-07 审批邮件第 2 条，17 个 verified 的 notice 由「已核验（核验人：dist-hex）」订正为「公开地图引述核对（非现场实测，待现场复核）」，不再写已核验；这些点位均有具体高德 POI 来源，未擅自降级，21/38 口径不变。
- `gyp_053`/`gyp_059` 补同址子点位边界说明；`gyp_038`→`gyp_039` 路段耗时标注待复核。
- 修复汇总 Excel「开放/停留提示」误填备注、点位主/副主题误取路线主题的问题，统一 Excel/CSV 主题口径。
- `build_contract_dataset.py` 标注为一次性初始导入器并隔离产物目录；新增 `export_aux_csv.py` 与 `data:export` 导出链。
- 业务提交（打卡/更新代码）已拆至 `draft/checkins-update-b`，本 PR 仅保留数据交付与校验脚本；未硬改任何 status 绕过发布门禁。

## 验证
- [x] `npm run data:check` 通过；Node 测试 20 项、Python 测试 20 项通过，CI validate 成功。
- [x] 修改 XML 后已重新构建 catalog.json / catalog.js 并同批提交，XML/JSON/JS/CSV/走查表口径一致：21 verified / 38 draft，8 路线全 draft。
- [x] `npm run data:release` 因存在 draft 失败属预期，未绕过门禁；未修改未约定的公共接口或提交凭据。

## 尚未完成（待办）
- 按 2026-12-07 14:05 更新的验收范围（见 `docs/requirements.md`）：**不再要求实地走查、现场照片、12 个 verified 或完整全 verified 路线**；线上公开地图/具体 POI/公告核对可作为依据，耗时标估算。
- 优先线上补齐路线起终点与关键点位的来源、GCJ-02 坐标依据、核对人和核对日期；记录见 `docs/线上资料核对表.模板.csv`。线上无法确认的内容保持待核验，缺坐标不编造落点。
- 8 条路线仍为 draft；课堂演示可用明确标注的草案数据，`data:release` 作为独立严格发布检查，不作为本轮前置条件。
- 9736063 附带的业务代码缓存覆盖/接口不兼容属于独立阻塞，仍需拆分或修复；片区/地铁标准、正式发布数据目录需与 E 协调确认。范围变化不把未核对的来源或坐标自动认证为正确。
