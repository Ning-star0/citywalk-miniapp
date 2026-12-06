# -*- coding: utf-8 -*-
"""从 data/generated/catalog.json 导出 5 个辅助 CSV。

主源：catalog.json（由 scripts/build_catalog.py 从 data/source/citywalk.xml 构建）。
点位主/副主题、开放/停留提示仅存于 data/点位明细.csv，按点位编号保留；
其余状态、坐标、介绍、备注、标签、来源、路线/路段字段一律以 catalog 为准。

用法：python scripts/export_aux_csv.py
"""
import csv, json, os

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(SCRIPT_DIR)
DATA = os.path.join(ROOT, "data")

cat = json.load(open(os.path.join(DATA, "generated", "catalog.json"), encoding="utf-8"))
points = {p["id"]: p for p in cat["points"]}
routes = cat["routes"]


def read_csv(name):
    with open(os.path.join(DATA, name), encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def write_csv(name, fieldnames, rows):
    with open(os.path.join(DATA, name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fieldnames, lineterminator="\n")
        w.writeheader(); w.writerows(rows)


def src(p, key, default=""):
    if not p.get("sources"):
        return default
    return p["sources"][0].get(key, default)


# 读旧点位明细，保留 CSV 独有列
old_rows = read_csv("点位明细.csv")
old_by_id = {r["点位编号"]: r for r in old_rows}

# ---------- 1) 点位明细 ----------
point_rows = []
for r in routes:
    area = r["profile"].get("area", "")
    for st in r["stops"]:
        pid = st["pointId"]
        p = points[pid]
        old = old_by_id.get(pid, {})
        coord = p.get("coordinates") or {}
        point_rows.append({
            "点位编号": pid,
            "状态": p["status"],
            "所属路线": r["id"],
            "序号": str(st["order"]),
            "片区": area,
            "点位名称": p["name"],
            "类型": p["category"],
            "地址": p["address"],
            "纬度": str(coord.get("latitude", "")) if coord else "",
            "经度": str(coord.get("longitude", "")) if coord else "",
            "开放/停留提示": old.get("开放/停留提示", ""),
            "建议停留(分钟)": str(st["stayMinutes"]),
            "主主题": old.get("主主题", ""),
            "副主题": old.get("副主题", ""),
            "打卡标签(photoTags)": "、".join(p.get("photoTags", [])),
            "介绍": p["description"],
            "备注/notice": p["notice"],
            "来源标题": src(p, "title"),
            "来源URL": src(p, "url"),
            "核验日期": src(p, "checkedAt"),
        })
write_csv("点位明细.csv", list(point_rows[0].keys()), point_rows)

# ---------- 2) 路线攻略 ----------
route_rows = []
for r in routes:
    prof = r["profile"]
    route_rows.append({
        "路线编号": r["id"],
        "状态": r["status"],
        "路线名称": r["name"],
        "商圈(district)": r["district"],
        "片区(area)": prof.get("area", ""),
        "地铁接驳": r["metroStation"],
        "主题themes": "、".join(prof.get("themes", [])),
        "自由tags": "、".join(r.get("tags", [])),
        "难度": prof.get("difficulty", ""),
        "建议时段": prof.get("bestTime", ""),
        "适合人群": "、".join(prof.get("audiences", [])),
        "起点点位": prof.get("startPointId", ""),
        "点位数": str(len(r["stops"])),
        "里程km": str(r["distanceKm"]),
        "步行分钟": str(r["walkingMinutes"]),
        "停留分钟": str(r["stayingMinutes"]),
        "总分钟": str(r["totalMinutes"]),
        "路线亮点summary": r["summary"],
        "来源URL": src(r, "url"),
    })
write_csv("路线攻略.csv", list(route_rows[0].keys()), route_rows)

# ---------- 3) 路段连接表 ----------
leg_rows = []
n = 0
for r in routes:
    stops = r["stops"]
    for i in range(1, len(stops)):
        n += 1
        a, b = stops[i - 1], stops[i]
        leg_rows.append({
            "路段编号": f"S{n:02d}",
            "路线编号": r["id"],
            "路段序号": str(i),
            "起点点位": points[a["pointId"]]["name"],
            "终点点位": points[b["pointId"]]["name"],
            "起点编号": a["pointId"],
            "终点编号": b["pointId"],
            "前站步行(分钟)": str(b["walkMinutesFromPrevious"]),
        })
write_csv("路段连接表.csv", list(leg_rows[0].keys()), leg_rows)

# ---------- 4) 主题分类表 ----------
old_theme = {r["主题标签"]: r["说明"] for r in read_csv("主题分类表.csv")}
THEME_DESC = {
    "饮食": "美食街巷、夜市市集、本地小吃与夜宵聚集",
    "观光": "城市地标、公园景区、历史人文与观景节点",
    "夜景": "夜间灯光、滨河夜景、夜市与城市夜景机位",
    "亲子": "亲子科普、儿童友好、家庭休闲与轻量互动",
    "文艺": "文创园区、书店咖啡、博物馆与艺术空间",
    "滨河": "沿河步道、滨水绿地与河滨慢行线路",
}
theme_routes = {t: [] for t in THEME_DESC}
theme_points = {t: [] for t in THEME_DESC}
for r in routes:
    for t in r["profile"].get("themes", []):
        theme_routes[t].append(r["id"])
for row in point_rows:
    for t in {row["主主题"], row["副主题"]} - {"", "—"}:
        theme_points[t].append(row["点位编号"])

theme_rows = []
for t, desc in THEME_DESC.items():
    theme_rows.append({
        "主题标签": t,
        "说明": old_theme.get(t, desc),
        "包含路线": "、".join(theme_routes[t]),
        "包含点位": "、".join(theme_points[t]),
    })
write_csv("主题分类表.csv", list(theme_rows[0].keys()), theme_rows)

# ---------- 5) 走查回填表 ----------
audit_rows = []
for p in cat["points"]:
    if p["status"] == "verified":
        audit_rows.append({
            "点位编号": p["id"], "点位名称": p["name"], "状态": "verified",
            "待核验项": "—",
            "回填结果": "已核对公开地图与官方开放信息，坐标/来源一致",
            "核验人": "邓慢", "核验日期": src(p, "checkedAt"),
        })
    else:
        audit_rows.append({
            "点位编号": p["id"], "点位名称": p["name"], "状态": "draft",
            "待核验项": "坐标/开放时间/门票/接驳现场复核",
            "回填结果": "待现场走查回填", "核验人": "", "核验日期": "",
        })
write_csv("走查回填表.csv", list(audit_rows[0].keys()), audit_rows)

print("辅助 CSV 已导出：点位", len(point_rows), "路线", len(route_rows),
      "路段", len(leg_rows), "主题", len(theme_rows), "走查", len(audit_rows))
