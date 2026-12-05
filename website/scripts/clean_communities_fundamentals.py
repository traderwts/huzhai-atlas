# -*- coding: utf-8 -*-
"""Clean communities.json for 基本面分析: missing -> 无, strip boilerplate, sharpen judgment."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "communities.json"
OUT = SRC
REPORT = ROOT / "data" / "cleaning_report.json"

EMPTYISH = re.compile(
    r"("
    r"本轮未|"
    r"未见可核对|"
    r"不编造|"
    r"缺数据|"
    r"无法打开|"
    r"暂不当|"
    r"能力不编造|"
    r"本轮没有可采信|"
    r"本轮未打开|"
    r"本轮未读到|"
    r"本轮未见|"
    r"没有可采信|"
    r"未给出可核对|"
    r"不能写成已核实|"
    r"不作本期核实"
    r")"
)

DISCLAIMER_TAIL = re.compile(
    r"(这是已建档小区之间的相对比较.*$|不是投资建议.*$)",
    re.S,
)

FIELD_KEYS = [
    "listings",
    "transactions",
    "transit",
    "commute",
    "school",
    "parkingFee",
    "amenities",
    "environment",
    "propertyMgmt",
    "living",
    "retention",
    "year",
    "address",
    "unitTypes",
    "budget",
    "locationNote",
]


def mostly_empty(text: str) -> bool:
    t = (text or "").strip()
    if not t or t == "无":
        return True
    # short and only caution markers
    if len(t) < 40 and EMPTYISH.search(t):
        return True
    # almost entirely caution language
    hits = len(EMPTYISH.findall(t))
    if hits >= 2 and len(t) < 180:
        return True
    if hits >= 1 and re.fullmatch(r".{0,20}(本轮未|未见|不编造|缺数据).{0,80}", t):
        return True
    # propertyMgmt style: only company name + 不编造
    if "不编造" in t and "评分" in t and len(t) < 120:
        return True
    if t.startswith("物业公司本轮") or t.startswith("本轮未打开到可核对的业主"):
        return True
    return False


def strip_boilerplate(text: str) -> str:
    t = (text or "").strip()
    if not t:
        return "无"
    t = DISCLAIMER_TAIL.sub("", t).strip()
    # drop trailing caution sentences
    sentences = re.split(r"(?<=[。；])", t)
    kept = []
    for s in sentences:
        s = s.strip()
        if not s:
            continue
        if EMPTYISH.search(s) and len(s) < 90:
            continue
        if re.search(r"本轮未打开到可核对的业主物业评分", s):
            continue
        kept.append(s)
    t = "".join(kept).strip() or "无"
    # collapse repeated spaces
    t = re.sub(r"[ \t]+", " ", t)
    return t


def sharpen_summary(c: dict) -> str:
    summary = strip_boilerplate(c.get("summary") or "")
    pos = (c.get("positioning") or "").strip()
    path = c.get("path") or ""
    grade = c.get("grade") or ""
    pros = [p for p in (c.get("pros") or []) if p and p != "无"]
    cons = [x for x in (c.get("cons") or []) if x and x != "无"]
    tiers = c.get("tiers") or []

    # If summary is emptyish after strip, build 基本面判断
    if summary == "无" or mostly_empty(summary) or len(summary) < 28:
        bits = []
        if pos:
            bits.append(pos if pos.endswith("。") else pos + "。")
        bits.append(f"策略档：{path}；相对评级 {grade}。")
        if tiers:
            labels = "、".join(t.get("label", "") for t in tiers[:3] if t.get("label"))
            if labels:
                bits.append(f"预算内看{labels}。")
        if pros:
            bits.append("基本面优点：" + "；".join(pros[:2]) + "。")
        if cons:
            bits.append("主要代价：" + "；".join(cons[:2]) + "。")
        summary = "".join(bits)

    # Ensure it reads as 基本面判断 lead
    if not summary.startswith("基本面") and "策略档" not in summary[:20]:
        # keep as-is but trim caution leftovers
        summary = strip_boilerplate(summary)
    return summary if summary else "无"


def clean_list(items: list[str]) -> list[str]:
    out = []
    for item in items or []:
        t = strip_boilerplate(item)
        if t == "无" or mostly_empty(t):
            continue
        # drop pure caution bullets
        if EMPTYISH.search(t) and len(t) < 60:
            continue
        out.append(t)
    return out


def clean_one(c: dict) -> dict:
    c = dict(c)
    for key in FIELD_KEYS:
        raw = c.get(key) or ""
        if mostly_empty(raw):
            c[key] = "无"
        else:
            cleaned = strip_boilerplate(raw)
            c[key] = "无" if mostly_empty(cleaned) else cleaned

    # tiers: keep analytical text, mark empty
    new_tiers = []
    for tier in c.get("tiers") or []:
        text = strip_boilerplate(tier.get("text") or "")
        if mostly_empty(text):
            text = "无"
        new_tiers.append({"label": tier.get("label") or "", "text": text})
    c["tiers"] = new_tiers

    c["pros"] = clean_list(c.get("pros") or []) or ["待补基本面优点"]
    c["cons"] = clean_list(c.get("cons") or []) or ["待补主要代价"]
    c["summary"] = sharpen_summary(c)

    # location note: keep only if real location issue
    note = c.get("locationNote") or ""
    if mostly_empty(note) and "待核" not in note and "跨" not in note:
        if c.get("locationStatus") == "verified":
            c["locationNote"] = "无"
        else:
            c["locationNote"] = note.strip() or "位置待核"
    else:
        c["locationNote"] = strip_boilerplate(note) if note else "无"

    return c


def main():
    data = json.loads(SRC.read_text(encoding="utf-8"))
    cleaned = []
    stats = {
        "total": len(data),
        "fields_to_wu": 0,
        "summaries_rewritten": 0,
        "by_district": {},
    }
    for raw in data:
        before = json.dumps(raw, ensure_ascii=False)
        item = clean_one(raw)
        after = json.dumps(item, ensure_ascii=False)
        for key in FIELD_KEYS:
            if (raw.get(key) or "") != "无" and item.get(key) == "无":
                stats["fields_to_wu"] += 1
        if (raw.get("summary") or "") != item.get("summary"):
            stats["summaries_rewritten"] += 1
        d = item.get("district") or "?"
        stats["by_district"][d] = stats["by_district"].get(d, 0) + 1
        cleaned.append(item)
        assert before or after  # keep linter calm

    OUT.write_text(json.dumps(cleaned, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    REPORT.write_text(json.dumps(stats, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("OK", OUT)
    print(json.dumps(stats, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
