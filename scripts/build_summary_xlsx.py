# -*- coding: utf-8 -*-
"""由已校验的 catalog.json 与 data/ 辅助 CSV 生成汇总 Excel（6 子表）。

主源：data/generated/catalog.json（由 scripts/build_catalog.py 从 XML 构建）。
点位主/副主题、开放/停留提示仅存于 data/点位明细.csv，按点位编号关联，避免与路线主题混用。
"""
import csv, json, os
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.utils import get_column_letter

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SCRIPT_DIR)
DATA = os.path.join(ROOT, "data")

cat = json.load(open(os.path.join(DATA, "generated", "catalog.json"), encoding="utf-8"))

def read_csv(name):
    with open(os.path.join(DATA, name), encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))

point_csv = {r["点位编号"]: r for r in read_csv("点位明细.csv")}
theme_csv = {r["主题标签"]: r for r in read_csv("主题分类表.csv")}
audit_csv = {r["点位编号"]: r for r in read_csv("走查回填表.csv")}

thin = Side(style="thin", color="BFBFBF")
border = Border(left=thin, right=thin, top=thin, bottom=thin)
hfill = PatternFill("solid", fgColor="2F5597")
hfont = Font(bold=True, color="FFFFFF", size=11)
wrap = Alignment(wrap_text=True, vertical="center", horizontal="left")
center = Alignment(wrap_text=True, vertical="center", horizontal="center")
ok_fill = PatternFill("solid", fgColor="E2EFDA")
pend_fill = PatternFill("solid", fgColor="FFF2CC")

wb = Workbook(); wb.remove(wb.active)

def add_sheet(title, header, rows, widths, center_cols=(), status_col=None):
    ws = wb.create_sheet(title); ws.append(header)
    for r in rows: ws.append(r)
    for c, h in enumerate(header, 1):
        cell = ws.cell(1, c); cell.fill = hfill; cell.font = hfont; cell.alignment = center; cell.border = border
    for r in range(2, ws.max_row + 1):
        for c in range(1, ws.max_column + 1):
            cell = ws.cell(r, c); cell.border = border
            cell.alignment = center if c in center_cols else wrap
        if status_col:
            sv = ws.cell(r, status_col).value
            ws.cell(r, status_col).fill = ok_fill if sv == "verified" else pend_fill
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A2"; ws.row_dimensions[1].height = 28

# ---------- 点位明细（顺序与点位明细.csv 一致） ----------
pheader = ["点位编号","状态","所属路线","序号","片区","点位名称","类型","地址","纬度","经度",
           "开放/停留提示","建议停留(分钟)","主主题","副主题","打卡标签(photoTags)","介绍","备注/notice","来源标题","来源URL","核验日期"]
prows = []
for pid, pr in point_csv.items():
    p = next(x for x in cat["points"] if x["id"] == pid)
    prows.append([pr["点位编号"], pr["状态"], pr["所属路线"], pr["序号"], pr["片区"],
                  p["name"], p["category"], p["address"], pr["纬度"], pr["经度"],
                  pr["开放/停留提示"], pr["建议停留(分钟)"], pr["主主题"], pr["副主题"],
                  pr["打卡标签(photoTags)"], p["description"], p["notice"],
                  pr["来源标题"], pr["来源URL"], pr["核验日期"]])
add_sheet("点位明细", pheader, prows,
          [10,9,10,6,17,18,13,24,9,9,18,9,8,8,18,30,18,18,22,11],
          center_cols=(2,3,4,9,10,12,13,14,20), status_col=2)

# ---------- 路线攻略 ----------
rheader = ["路线编号","状态","路线名称","商圈(district)","片区(area)","地铁接驳","主题themes","自由tags",
           "难度","建议时段","适合人群","起点点位","点位数","里程km","步行分钟","停留分钟","总分钟","路线亮点","来源URL"]
rrows = []
for r in cat["routes"]:
    pf = r["profile"]
    rrows.append([r["id"], r["status"], r["name"], r["district"], pf["area"], r["metroStation"],
                  "、".join(pf["themes"]), "、".join(r["tags"]), pf["difficulty"], pf["bestTime"],
                  "、".join(pf["audiences"]), pf["startPointId"], len(r["stops"]), r["distanceKm"],
                  r["walkingMinutes"], r["stayingMinutes"], r["totalMinutes"], r["summary"],
                  r["sources"][0]["url"] if r["sources"] else ""])
add_sheet("路线攻略", rheader, rrows,
          [10,8,17,16,17,18,15,13,8,11,15,11,7,8,9,9,8,30,20],
          center_cols=(1,2,7,9,13,14,15,16,17))

# ---------- 路段连接表 ----------
sheader = ["路段编号","路线编号","路段序号","起点点位","终点点位","起点编号","终点编号","前站步行(分钟)"]
srows = []
n = 0
for r in cat["routes"]:
    for i in range(len(r["stops"]) - 1):
        n += 1
        a, b = r["stops"][i], r["stops"][i+1]
        an = next(p["name"] for p in cat["points"] if p["id"] == a["pointId"])
        bn = next(p["name"] for p in cat["points"] if p["id"] == b["pointId"])
        srows.append([f"S{n:02d}", r["id"], i+1, an, bn, a["pointId"], b["pointId"], b["walkMinutesFromPrevious"]])
add_sheet("路段连接表", sheader, srows, [9,10,8,18,18,10,10,11], center_cols=(1,2,3,6,7,8))

# ---------- 主题分类表（点位口径取点位主/副主题，与主题分类表.csv 一致） ----------
themes = ["饮食","观光","夜景","亲子","文艺","滨河"]
pheader_t = ["主题标签","说明","包含路线","包含点位"]
trows = []
for t in themes:
    rids = sorted({r["id"] for r in cat["routes"] if t in r["profile"]["themes"]})
    pids = sorted({pid for pid, pr in point_csv.items() if t in (pr["主主题"], pr["副主题"])})
    desc = theme_csv.get(t, {}).get("说明", "")
    trows.append([t, desc, "、".join(rids), "、".join(pids)])
add_sheet("主题分类表", pheader_t, trows, [10,34,18,60], center_cols=(1,))

# ---------- 走查回填表（与走查回填表.csv 一致） ----------
vheader = ["点位编号","点位名称","状态","待核验项","回填结果","核验人","核验日期"]
vrows = []
for pid, av in audit_csv.items():
    vrows.append([av["点位编号"], av["点位名称"], av["状态"], av["待核验项"],
                  av["回填结果"], av["核验人"], av["核验日期"]])
add_sheet("走查回填表", vheader, vrows, [10,18,9,22,26,9,12], center_cols=(1,3,6,7), status_col=3)

# ---------- 数据说明 ----------
ws = wb.create_sheet("数据说明")
notes = [
    ["项目", "内容"],
    ["数据集名称", "贵阳城市微旅 Citywalk 数据集（任务 B · 数据，对齐仓库契约 v1）"],
    ["版本 / 日期", f"datasetVersion={cat['datasetVersion']}；updatedAt={cat['updatedAt']}；schemaVersion=1；city=贵阳"],
    ["数据口径", f"路线 {len(cat['routes'])} 条、点位 {len(cat['points'])} 个、路段 {len(srows)} 段；verified {sum(1 for p in cat['points'] if p['status']=='verified')}、draft {sum(1 for p in cat['points'] if p['status']=='draft')}"],
    ["坐标口径", f"GCJ-02；verified {sum(1 for p in cat['points'] if p['status']=='verified')} 个带坐标；draft 中 {sum(1 for p in cat['points'] if p['status']=='draft' and p.get('coordinates'))} 个带公开地图引述坐标（估算/未实测，待线上资料复核），其余 draft 坐标留空；坐标均为引述非现场实测"],
    ["主源与维护", "XML（data/source/citywalk.xml）为唯一主源；catalog.json/catalog.js 由 build_catalog.py 构建；辅助 CSV/本汇总表由对应脚本从 catalog 与点位明细导出"],
    ["数据来源", "高德公开 POI、公开 POI 库；贵州省/贵阳市政府、贵阳本地宝、贵阳网公开资料；携程/抖音公开攻略；未做定向爬虫"],
    ["价值与应用", "点位—路线—路段三级库，支撑六宫格、列表筛选、详情时间轴、地图落点连线、打卡任务；主题/难度/时段/地铁供筛选排序"],
    ["免责提示", "门票、开放时间、亮灯时间以官方最新公告为准；里程与耗时为估算(estimate)，仅供行程规划参考"],
]
for row in notes: ws.append(row)
ws.column_dimensions["A"].width = 16; ws.column_dimensions["B"].width = 100
for r in range(1, ws.max_row + 1):
    for c in (1, 2):
        ws.cell(r, c).border = border; ws.cell(r, c).alignment = wrap
    if r == 1:
        for c in (1, 2): ws.cell(r, c).fill = hfill; ws.cell(r, c).font = hfont

out = os.path.join(DATA, "citywalk数据集汇总.xlsx")
wb.save(out)
print("汇总 Excel 已生成：点位", len(prows), "路线", len(rrows), "路段", len(srows), "->", out)
