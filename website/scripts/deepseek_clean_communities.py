# -*- coding: utf-8 -*-
"""Re-analyze all communities via DeepSeek with transparent 基本面 rubric."""
from __future__ import annotations

import json
import os
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "communities.json"
OUT = DATA
PROGRESS = ROOT / "data" / "deepseek_progress.json"
RUBRIC = ROOT / "data" / "GRADE_RUBRIC.md"

SYSTEM = """你是上海二手住宅基本面分析助手。只根据给定档案字段做判断，禁止编造成交价、学区对口、物业评分等未提供事实。
缺字段一律输出字符串「无」。
输出必须是单个 JSON 对象（不要 markdown），字段：
{
  "grade": "A|B|C|D|E",
  "gradeReason": "一句话说明为何是该档，对照评级标准",
  "summary": "基本面结论，3-5句：买的是什么、主要优点、主要代价、适合谁",
  "pros": ["优点1","优点2","优点3"],
  "cons": ["代价1","代价2"],
  "positioning": "短定位短语",
  "listings": "有则提炼，否则 无",
  "transactions": "有则提炼，否则 无",
  "transit": "有则提炼，否则 无",
  "commute": "有则提炼，否则 无",
  "school": "有则提炼，否则 无",
  "parkingFee": "有则提炼，否则 无",
  "amenities": "有则提炼，否则 无",
  "environment": "有则提炼，否则 无",
  "propertyMgmt": "有则提炼，否则 无",
  "living": "有则提炼，否则 无",
  "retention": "有则提炼保值判断，否则 无",
  "year": "有则保留要点，否则 无",
  "unitTypes": "有则保留，否则 无",
  "budget": "有则保留，否则 无",
  "tiers": [{"label":"...","text":"分析性说明"}]
}

透明评级标准（只在已建档盘内相对比较）：
A：策略圈匹配清楚；预算内能说清买什么户型；年份/坐标可核；无明显硬伤叠加。
B：大体可用，但有一项须主动接受的取舍（贴上沿、混建、通勤、费用等）。
C：仍在 800-1500万/约2010后口径内，日常代价更明显（圈层偏弱、贴边、样本薄、须核多）。
D：多项短板叠加，不当优先池。
E：已入单里相对最弱，口径边缘或硬伤突出，仅作边界样本。
"""


def load_key() -> str:
    env = ROOT / ".env.local"
    if env.exists():
        for line in env.read_text(encoding="utf-8-sig").splitlines():
            line = line.strip()
            if line.startswith("DEEPSEEK_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    key = os.environ.get("DEEPSEEK_API_KEY", "").strip()
    if not key:
        raise SystemExit("missing DEEPSEEK_API_KEY")
    return key


def chat(key: str, user: str, retries: int = 5) -> str:
    body = {
        "model": "deepseek-chat",
        "messages": [
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": user},
        ],
        "temperature": 0.2,
        "max_tokens": 1800,
        "response_format": {"type": "json_object"},
    }
    data = json.dumps(body).encode("utf-8")
    for attempt in range(retries):
        req = urllib.request.Request(
            "https://api.deepseek.com/chat/completions",
            data=data,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            return payload["choices"][0]["message"]["content"]
        except urllib.error.HTTPError as e:
            text = e.read().decode("utf-8", "ignore")
            if e.code in (429, 500, 502, 503) and attempt < retries - 1:
                time.sleep(2 ** attempt)
                continue
            raise RuntimeError(f"HTTP {e.code}: {text[:300]}") from e
        except Exception:
            if attempt < retries - 1:
                time.sleep(2 ** attempt)
                continue
            raise
    raise RuntimeError("unreachable")


def parse_json(text: str) -> dict:
    text = text.strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    return json.loads(text)


def pack_input(c: dict) -> str:
    keep = {
        k: c.get(k)
        for k in [
            "id",
            "name",
            "grade",
            "positioning",
            "district",
            "plate",
            "path",
            "address",
            "year",
            "unitTypes",
            "budget",
            "tiers",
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
            "pros",
            "cons",
            "summary",
            "locationStatus",
            "locationNote",
        ]
    }
    return "请对该小区做透明基本面重写：\n" + json.dumps(keep, ensure_ascii=False)


def merge(c: dict, ai: dict) -> dict:
    out = dict(c)
    grade = str(ai.get("grade") or c.get("grade") or "C").strip().upper()
    if grade not in {"A", "B", "C", "D", "E"}:
        grade = c.get("grade") or "C"
    out["grade"] = grade
    reason = str(ai.get("gradeReason") or "").strip()
    summary = str(ai.get("summary") or c.get("summary") or "无").strip() or "无"
    # strip legacy inline reason from summary if model still appends it
    summary = re.sub(r"（评级依据：.*?）\s*$", "", summary).strip() or "无"
    out["summary"] = summary
    out["gradeReason"] = reason or c.get("gradeReason") or "无"
    out["positioning"] = str(ai.get("positioning") or c.get("positioning") or "无").strip() or "无"
    for key in [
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
        "unitTypes",
        "budget",
    ]:
        val = ai.get(key, "无")
        if val is None or str(val).strip() == "":
            val = "无"
        out[key] = str(val).strip()
    pros = ai.get("pros") or []
    cons = ai.get("cons") or []
    if not isinstance(pros, list):
        pros = [str(pros)]
    if not isinstance(cons, list):
        cons = [str(cons)]
    out["pros"] = [str(x).strip() for x in pros if str(x).strip()] or ["待补"]
    out["cons"] = [str(x).strip() for x in cons if str(x).strip()] or ["待补"]
    tiers = ai.get("tiers")
    if isinstance(tiers, list) and tiers:
        cleaned = []
        for t in tiers:
            if not isinstance(t, dict):
                continue
            cleaned.append(
                {
                    "label": str(t.get("label") or "").strip() or "分档",
                    "text": str(t.get("text") or "无").strip() or "无",
                }
            )
        if cleaned:
            out["tiers"] = cleaned
    return out


def main():
    key = load_key()
    data = json.loads(DATA.read_text(encoding="utf-8"))
    done = {}
    if PROGRESS.exists():
        done = json.loads(PROGRESS.read_text(encoding="utf-8"))
    RUBRIC.write_text(
        "# 透明评级标准（DeepSeek 清洗使用）\n\n"
        "- A：策略圈清楚；预算内户型说得清；年份/坐标可核；无明显硬伤叠加\n"
        "- B：大体可用，一项须接受的取舍\n"
        "- C：口径内但日常代价更明显\n"
        "- D：多项短板叠加，不当优先\n"
        "- E：已入单相对最弱/边界样本\n"
        "\n缺数据标「无」；重点写基本面分析，不编造。\n",
        encoding="utf-8",
    )

    total = len(data)
    for i, c in enumerate(data):
        cid = c["id"]
        if cid in done and done[cid].get("ok"):
            data[i] = done[cid]["community"]
            continue
        print(f"[{i+1}/{total}] {c.get('name')}", flush=True)
        try:
            raw = chat(key, pack_input(c))
            ai = parse_json(raw)
            merged = merge(c, ai)
            data[i] = merged
            done[cid] = {"ok": True, "community": merged}
        except Exception as e:
            print("  FAIL", e, flush=True)
            done[cid] = {"ok": False, "error": str(e)}
        PROGRESS.write_text(json.dumps(done, ensure_ascii=False), encoding="utf-8")
        if (i + 1) % 10 == 0:
            OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            print("  checkpoint saved", flush=True)
        time.sleep(0.35)

    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    ok = sum(1 for v in done.values() if v.get("ok"))
    print(f"DONE ok={ok}/{total} -> {OUT}", flush=True)


if __name__ == "__main__":
    main()
