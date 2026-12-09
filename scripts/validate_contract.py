# -*- coding: utf-8 -*-
"""本地契约自检：XML 良构 + 对齐 build_catalog 规则校验。"""
import json, re, sys, os
import xml.etree.ElementTree as ET
from urllib.parse import urlparse

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
xml_path = os.path.join(ROOT, "data", "source", "citywalk.xml")
cat_path = os.path.join(ROOT, "data", "generated", "catalog.json")

tree = ET.parse(xml_path)
root = tree.getroot()
assert root.get("schemaVersion") == "1"
assert root.get("city") == "贵阳"

points = {p.get("id"): p for p in root.findall("points/point")}
routes = root.findall("routes/route")
errors = []

for pid, p in points.items():
    if not re.fullmatch(r"gyp_[0-9]{3,6}", pid): errors.append("ID前缀 " + pid)
    src = p.findall("sources/source")
    if p.get("status") == "verified":
        if not src: errors.append("verified 缺来源 " + pid)
        c = p.find("coordinates")
        if c is None: errors.append("verified 缺坐标 " + pid)
        else:
            lat = float(c.findtext("latitude")); lon = float(c.findtext("longitude"))
            if not (-90 <= lat <= 90 and -180 <= lon <= 180): errors.append("坐标越界 " + pid)
            if c.get("system") != "gcj02": errors.append("坐标系错误 " + pid)
    for s in src:
        u = urlparse(s.get("url"))
        if u.scheme not in ("http", "https") or not u.netloc: errors.append("来源URL非法 " + pid)

for r in routes:
    rid = r.get("id")
    if not re.fullmatch(r"gyr_[0-9]{3,6}", rid): errors.append("ID前缀 " + rid)
    stops = r.findall("stops/stop")
    if [int(s.get("order")) for s in stops] != list(range(1, len(stops)+1)): errors.append("站序 " + rid)
    if int(stops[0].get("walkMinutesFromPrevious")) != 0: errors.append("首站非0 " + rid)
    refs = [s.get("pointRef") for s in stops]
    if len(refs) != len(set(refs)): errors.append("重复点位 " + rid)
    if any(x not in points for x in refs): errors.append("引用缺失 " + rid)
    if r.get("status") == "verified":
        if any(points[x].get("status") != "verified" for x in refs):
            errors.append("verified 路线引用草案点位 " + rid)
        start = r.findtext("profile/startPointRef")
        if start and points[start].get("status") != "verified":
            errors.append("verified 路线起点未核验 " + rid)
    total = sum(int(s.get("stayMinutes")) + int(s.get("walkMinutesFromPrevious")) for s in stops)
    if total > 1440: errors.append("总超时 " + rid)
    prof = r.find("profile")
    if prof is not None:
        themes = [t.text for t in prof.findall("themes/theme")]
        if len(themes) != len(set(themes)): errors.append("主题重复 " + rid)
        start = prof.findtext("startPointRef")
        if start and start not in points: errors.append("起点缺失 " + rid)

# 校验 catalog.json 与 XML 一致
cat = json.load(open(cat_path, encoding="utf-8"))
assert len(cat["points"]) == len(points) == 59
assert len(cat["routes"]) == len(routes) == 8
seg = sum(len(r["stops"]) - 1 for r in cat["routes"])
assert seg == 51, seg
for r in cat["routes"]:
    w = sum(s["walkMinutesFromPrevious"] for s in r["stops"])
    st = sum(s["stayMinutes"] for s in r["stops"])
    assert r["walkingMinutes"] == w and r["stayingMinutes"] == st and r["totalMinutes"] == w + st
    assert r["distanceKind"] == "estimate"

if errors:
    print("未通过："); [print(" -", e) for e in errors]; sys.exit(1)

v = sum(1 for p in points.values() if p.get("status") == "verified")
print(f"契约自检通过：{len(routes)} 路线 / {len(points)} 点位 / {seg} 路段 / verified {v} / draft {len(points)-v}")
print("catalog.json 派生分钟数一致，坐标与来源合法。")
