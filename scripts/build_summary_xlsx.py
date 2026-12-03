# -*- coding: utf-8 -*-
"""由已校验的 catalog.json 生成汇总 Excel（6 子表）。"""
import csv, json, os
from openpyxl import Workbook
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.utils import get_column_letter

BASE = os.path.dirname(os.path.abspath(__file__))
cat = json.load(open(os.path.join(BASE, "catalog.json"), encoding="utf-8"))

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

# 点位行（关联路线与停留）
route_of = {}
stop_of = {}
for r in cat["routes"]:
    for s in r["stops"]:
        route_of[s["pointId"]] = r["id"]
        stop_of[s["pointId"]] = s

pheader = ["点位编号","状态","所属路线","序号","片区","点位名称","类型","地址","纬度","经度",
           "开放/停留提示","建议停留(分钟)","主主题","副主题","打卡标签","介绍","备注","来源标题","来源URL","核验日期"]
prows = []
for p in cat["points"]:
    s = stop_of.get(p["id"], {})
    pr = next(x for x in cat["routes"] if x["id"] == route_of.get(p["id"], "")) if p["id"] in route_of else None
    co = p["coordinates"] or {}
    prof = pr["profile"] if pr else {}
    themes = prof.get("themes", [])
    pro = themes[0] if themes else ""
    sub = themes[1] if len(themes) > 1 else "—"
    prows.append([p["id"], p["status"], route_of.get(p["id"], ""), s.get("order", ""),
                  prof.get("area", "") if pr else "", p["name"], p["category"], p["address"],
                  co.get("latitude", ""), co.get("longitude", ""), p["notice"], s.get("stayMinutes", ""),
                  pro, sub, "、".join(p["photoTags"]), p["description"], p["notice"],
                  p["sources"][0]["title"] if p["sources"] else "", p["sources"][0]["url"] if p["sources"] else "",
                  p["sources"][0]["checkedAt"] if p["sources"] else ""])
add_sheet("点位明细", pheader, prows,
          [10,9,10,6,17,18,13,24,9,9,18,9,8,8,18,30,18,18,22,11],
          center_cols=(2,3,4,9,10,12,13,14,20), status_col=2)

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

# 路段行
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

# 主题分类
themes = ["饮食","观光","夜景","亲子","文艺","滨河"]
tdesc = {"饮食":"美食街巷、夜市市集、本地小吃与夜宵聚集","观光":"地标古建、公园山水、城市广场等常规观光",
         "夜景":"傍晚至夜间灯光、倒影、天际线与夜市氛围","亲子":"动物场馆、游乐草坪、博物馆科普等亲子友好",
         "文艺":"历史街区、文物旧址、博物馆、文创小店等人文","滨河":"河流、湖泊、湿地与环湖沿河绿道亲水"}
pheader_t = ["主题标签","说明","包含路线","包含点位"]
trows = []
for t in themes:
    rids = sorted({r["id"] for r in cat["routes"] if t in r["profile"]["themes"]})
    pids = sorted({p["id"] for p in cat["points"] if t in (prows[[x[0] for x in prows].index(p["id"])][12], prows[[x[0] for x in prows].index(p["id"])][13])})
    trows.append([t, tdesc[t], "、".join(rids), "、".join(pids)])
add_sheet("主题分类表", pheader_t, trows, [10,34,18,60], center_cols=(1,))

# 走查回填
vheader = ["点位编号","点位名称","状态","待核验项","回填结果","核验人","核验日期"]
vrows = []
for p in cat["points"]:
    if p["status"] == "verified":
        vrows.append([p["id"], p["name"], "verified", "—", "已核对公开地图与官方开放信息，坐标/来源一致", "B 数据组",
                      p["sources"][0]["checkedAt"] if p["sources"] else ""])
    else:
        vrows.append([p["id"], p["name"], "draft", "坐标/开放时间/门票/接驳现场复核", "待现场走查回填", "", ""])
add_sheet("走查回填表", vheader, vrows, [10,18,9,22,26,9,12], center_cols=(1,3,6,7), status_col=3)

# 说明
ws = wb.create_sheet("数据说明")
notes = [
    ["项目", "内容"],
    ["数据集名称", "贵阳城市微旅 Citywalk 数据集（任务 B · 数据，对齐仓库契约 v1）"],
    ["版本 / 日期", f"datasetVersion={cat['datasetVersion']}；updatedAt={cat['updatedAt']}；schemaVersion=1；city=贵阳"],
    ["数据口径", f"路线 {len(cat['routes'])} 条、点位 {len(cat['points'])} 个、路段 {len(srows)} 段；verified {sum(1 for p in cat['points'] if p['status']=='verified')}、draft {sum(1 for p in cat['points'] if p['status']=='draft')}"],
    ["坐标口径", "GCJ-02；仅 verified 点位带完整坐标，draft 坐标留空待走查校准"],
    ["已修复问题", "1) gyp_033 经纬度误填相同值，纬度已改回贵阳正常纬度；2) gyp_023 麒麟洞被囚人物更正为杨虎城将军（非张学良）；3) 自检函数无用三元代码已删除"],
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

wb.save(os.path.join(BASE, "B-citywalk数据集汇总.xlsx"))
print("汇总 Excel 已生成：点位", len(prows), "路线", len(rrows), "路段", len(srows))
