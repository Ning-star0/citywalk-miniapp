# -*- coding: utf-8 -*-
"""按 XSD 序列顺序复核元素顺序与必填项（无 xmllint 时的本地替代）。"""
import xml.etree.ElementTree as ET
import os, sys

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
root = ET.parse(os.path.join(ROOT, "data", "source", "citywalk.xml")).getroot()

point_order = ["name","category","address","description","coordinates","notice","sources","photoTags"]
route_order = ["name","district","metroStation","summary","distanceKm","tags","stops","notice","sources","profile"]
profile_order = ["area","businessDistrict","cover","difficulty","bestTime","audiences","themes","startPointRef"]
errors = []

def children(el): return [c.tag for c in list(el)]

for p in root.findall("points/point"):
    seq = children(p)
    if seq != [t for t in point_order if t in seq]:
        errors.append(f"point {p.get('id')} 元素顺序: {seq}")
    for req in ("name","category","address","description","notice"):
        if not (p.findtext(req) or "").strip(): errors.append(f"point {p.get('id')} 缺 {req}")

for r in root.findall("routes/route"):
    seq = children(r)
    if seq != [t for t in route_order if t in seq]:
        errors.append(f"route {r.get('id')} 元素顺序: {seq}")
    for req in ("name","district","metroStation","summary","notice"):
        if not (r.findtext(req) or "").strip(): errors.append(f"route {r.get('id')} 缺 {req}")
    prof = r.find("profile")
    if prof is not None:
        pseq = children(prof)
        if pseq != [t for t in profile_order if t in pseq]:
            errors.append(f"route {r.get('id')} profile 顺序: {pseq}")

if errors:
    print("顺序/必填复核未通过："); [print(" -", e) for e in errors]; sys.exit(1)
print("XSD 元素顺序与必填项复核通过。")
