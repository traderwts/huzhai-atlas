"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import communitiesJson from "@/data/communities.json";
import { DetailPanel } from "@/components/detail-panel";
import { GradeMark } from "@/components/grade-mark";
import { ShanghaiMap } from "@/components/shanghai-map";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GradeRubric } from "@/components/grade-rubric";
import {
  GRADE_ORDER,
  GRADE_STYLE,
  PATHS,
  type Community,
  type Grade,
  type PathGroup,
  type Plate,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const ALL = communitiesJson as Community[];

type View =
  | { kind: "city" }
  | { kind: "district"; name: string }
  | { kind: "plate"; id: string }
  | { kind: "community"; id: string };

const GRADE_TOTALS = Object.fromEntries(
  GRADE_ORDER.map((grade) => [grade, ALL.filter((c) => c.grade === grade).length]),
) as Record<Grade, number>;

export function Explorer() {
  const [query, setQuery] = useState("");
  const [grades, setGrades] = useState<Grade[]>([]);
  const [paths, setPaths] = useState<PathGroup[]>([]);
  const [district, setDistrict] = useState("");
  const [plateId, setPlateId] = useState("");
  const [unverifiedOnly, setUnverifiedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<View>({ kind: "city" });
  const [viewNonce, setViewNonce] = useState(0);
  const [showGradeLegend, setShowGradeLegend] = useState(false);

  const districts = useMemo(
    () => [...new Set(ALL.map((c) => c.district))].sort((a, b) => a.localeCompare(b, "zh")),
    [],
  );
  const plateOptions = useMemo(() => {
    const rows = new Map<string, { id: string; name: string; district: string }>();
    for (const c of ALL) {
      if (district && c.district !== district) continue;
      const id = `${c.district}|${c.plate}`;
      rows.set(id, { id, name: c.plate, district: c.district });
    }
    return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, "zh"));
  }, [district]);

  const filtered = useMemo(() => {
    const q = query.trim();
    return ALL.filter((c) => {
      if (grades.length && !grades.includes(c.grade)) return false;
      if (paths.length && !paths.includes(c.path)) return false;
      if (district && c.district !== district) return false;
      if (plateId && `${c.district}|${c.plate}` !== plateId) return false;
      if (unverifiedOnly && c.locationStatus !== "unverified") return false;
      if (!q) return true;
      const hay = [c.name, c.plate, c.district, c.positioning, c.address, c.summary, c.path].join(" ");
      return hay.includes(q);
    }).sort((a, b) => {
      const gradeDelta = GRADE_ORDER.indexOf(a.grade) - GRADE_ORDER.indexOf(b.grade);
      if (gradeDelta !== 0) return gradeDelta;
      return a.name.localeCompare(b.name, "zh");
    });
  }, [query, grades, paths, district, plateId, unverifiedOnly]);

  const plates: Plate[] = useMemo(() => {
    const groups = new Map<string, Community[]>();
    for (const c of filtered) {
      const id = `${c.district}|${c.plate}`;
      const list = groups.get(id) ?? [];
      list.push(c);
      groups.set(id, list);
    }
    return [...groups.entries()].flatMap(([id, items]) => {
      const located = items.filter((item) => item.lng != null && item.lat != null);
      if (!located.length) return [];
      return [
        {
          id,
          district: items[0].district,
          name: items[0].plate,
          lng: located.reduce((sum, item) => sum + (item.lng as number), 0) / located.length,
          lat: located.reduce((sum, item) => sum + (item.lat as number), 0) / located.length,
          count: located.length,
        },
      ];
    });
  }, [filtered]);

  const selected = ALL.find((c) => c.id === selectedId) ?? null;
  const mapPoints =
    selected && !filtered.some((c) => c.id === selected.id) ? [...filtered, selected] : filtered;

  function fly(next: View) {
    setView(next);
    setViewNonce((n) => n + 1);
  }

  function selectCommunity(id: string) {
    setSelectedId(id);
    const found = ALL.find((item) => item.id === id);
    if (found) {
      setDistrict(found.district);
      setPlateId(`${found.district}|${found.plate}`);
    }
    if (found?.lng != null && found.lat != null) fly({ kind: "community", id });
  }

  function selectPlate(id: string) {
    setSelectedId(null);
    setPlateId(id);
    const sample = ALL.find((c) => `${c.district}|${c.plate}` === id);
    if (sample) setDistrict(sample.district);
    fly({ kind: "plate", id });
  }

  function selectDistrict(name: string) {
    setSelectedId(null);
    setDistrict(name);
    setPlateId("");
    setQuery("");
    fly({ kind: "district", name });
  }

  function resetCity() {
    setQuery("");
    setGrades([]);
    setPaths([]);
    setDistrict("");
    setPlateId("");
    setUnverifiedOnly(false);
    setSelectedId(null);
    fly({ kind: "city" });
  }

  function closeDossier() {
    setSelectedId(null);
    if (plateId) {
      fly({ kind: "plate", id: plateId });
      return;
    }
    if (district) {
      fly({ kind: "district", name: district });
      return;
    }
    fly({ kind: "city" });
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (selectedId) closeDossier();
        else if (view.kind !== "city") {
          if (view.kind === "community" || view.kind === "plate") {
            if (district) fly({ kind: "district", name: district });
            else resetCity();
          } else resetCity();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, view, district, plateId]);

  const activePlate = plateOptions.find((p) => p.id === plateId);
  const selectedCommunity = selectedId ? ALL.find((c) => c.id === selectedId) : null;

  return (
    <div className="flex min-h-dvh flex-col bg-[#f3eee6] text-[#1c1916] lg:h-dvh lg:overflow-hidden">
      <header className="border-b border-[#e6dccf] bg-[#f7f3ec]/90 px-4 py-3 backdrop-blur lg:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#8f2d2d] font-serif text-lg text-[#f8efe6]">
              沪
            </div>
            <div>
              <h1 className="font-serif text-[22px] leading-none tracking-tight">沪宅图鉴</h1>
              <p className="mt-1 text-[13px] text-[#6f675e]">
                上海 800–1500 万 · 2010 年及以后 · 基本面分析 · {ALL.length} 个档案
              </p>
            </div>
          </div>
          <p className="max-w-xl text-[12px] leading-5 text-[#8a7f72]">
            看的是区位、户型取舍、预算贴合与硬伤，不是挂牌清单。缺字段标「无」。数据截止 2026-12-02。
          </p>
        </div>
      </header>

      <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:flex-row lg:overflow-hidden">
        <aside className="order-2 flex w-full flex-col border-[#e6dccf] lg:order-1 lg:min-h-0 lg:w-[400px] lg:flex-none lg:border-r">
          <div className="space-y-3 border-b border-[#e6dccf] px-4 py-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a9084]" />
              <Input
                value={query}
                onChange={(event) => {
                  const value = event.target.value;
                  setQuery(value);
                  if (value.trim()) {
                    setPlateId("");
                    setDistrict("");
                  }
                }}
                placeholder="搜索小区、板块、地址"
                className="pl-9"
                aria-label="搜索"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PATHS.map((path) => {
                const on = paths.includes(path);
                return (
                  <button
                    key={path}
                    type="button"
                    onClick={() =>
                      setPaths((current) =>
                        current.includes(path) ? current.filter((item) => item !== path) : [...current, path],
                      )
                    }
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[12px] transition",
                      on
                        ? "border-[#1c1916] bg-[#1c1916] text-[#f6f1e8]"
                        : "border-[#e3dacb] bg-white/60 text-[#4d463e] hover:bg-white",
                    )}
                  >
                    {path}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {GRADE_ORDER.map((grade) => {
                const on = grades.includes(grade);
                const style = GRADE_STYLE[grade];
                return (
                  <button
                    key={grade}
                    type="button"
                    onClick={() =>
                      setGrades((current) =>
                        current.includes(grade) ? current.filter((item) => item !== grade) : [...current, grade],
                      )
                    }
                    className="rounded-full border px-2 py-1 text-[12px] transition"
                    style={{
                      borderColor: on ? style.ring : "#e3dacb",
                      background: on ? style.bg : "rgba(255,255,255,0.6)",
                      color: style.ink,
                    }}
                  >
                    {grade} {GRADE_TOTALS[grade]}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setUnverifiedOnly((value) => !value)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[12px]",
                  unverifiedOnly
                    ? "border-[#8f2d2d] bg-[#f8ebe6] text-[#8f2d2d]"
                    : "border-[#e3dacb] bg-white/60 text-[#6f675e]",
                )}
              >
                位置待核
              </button>
              <button
                type="button"
                onClick={() => setShowGradeLegend((v) => !v)}
                className="rounded-full border border-[#e3dacb] bg-white/60 px-2.5 py-1 text-[12px] text-[#6f675e] hover:bg-white"
              >
                {showGradeLegend ? "收起标准" : "评级标准"}
              </button>
            </div>
            {showGradeLegend && <GradeRubric />}
            <div className="grid grid-cols-2 gap-2">
              <select
                value={district}
                onChange={(event) => {
                  const value = event.target.value;
                  if (!value) {
                    setDistrict("");
                    setPlateId("");
                    setSelectedId(null);
                    fly({ kind: "city" });
                    return;
                  }
                  selectDistrict(value);
                }}
                className="h-9 rounded-full border border-[#e3dacb] bg-white/80 px-3 text-[13px]"
                aria-label="行政区"
              >
                <option value="">全部行政区</option>
                {districts.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <select
                value={plateId}
                onChange={(event) => {
                  const id = event.target.value;
                  if (!id) {
                    setPlateId("");
                    setSelectedId(null);
                    if (district) fly({ kind: "district", name: district });
                    else fly({ kind: "city" });
                    return;
                  }
                  selectPlate(id);
                }}
                className="h-9 rounded-full border border-[#e3dacb] bg-white/80 px-3 text-[13px]"
                aria-label="板块"
              >
                <option value="">全部板块</option>
                {plateOptions.map((plate) => (
                  <option key={plate.id} value={plate.id}>
                    {plate.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-between text-[12px] text-[#6f675e]">
              <span>
                显示 {filtered.length} / {ALL.length}
                {activePlate ? ` · ${activePlate.name}` : district ? ` · ${district}` : ""}
              </span>
              {(query || grades.length || paths.length || district || plateId || unverifiedOnly) && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-[#8f2d2d]"
                  onClick={resetCity}
                >
                  <X className="h-3 w-3" />
                  清空
                </button>
              )}
            </div>
          </div>
          <div className="scroll-thin lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-5 py-16 text-center text-sm text-[#8a7f72]">没有符合条件的小区。换个板块或评级再看。</div>
            ) : (
              <ul>
                {filtered.map((c) => {
                  const on = c.id === selectedId;
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => selectCommunity(c.id)}
                        className={cn(
                          "flex w-full items-start gap-3 border-b border-[#f0e7dc] px-4 py-3 text-left transition hover:bg-[#faf6f0]",
                          on && "bg-[#fffaf4]",
                        )}
                      >
                        <GradeMark grade={c.grade} size="sm" />
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] text-[#1c1916]">{c.name}</span>
                          <span className="mt-0.5 block truncate text-[12px] text-[#6f675e]">
                            {c.district.replace(/新区$/, "").replace(/区$/, "")} · {c.plate}
                            {c.locationStatus === "unverified" ? " · 位置待核" : ""}
                          </span>
                          <span className="mt-0.5 block truncate text-[12px] text-[#8a7f72]">{c.positioning}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        <section className="relative order-1 h-[42dvh] min-h-[240px] shrink-0 lg:order-2 lg:h-auto lg:min-h-0 lg:flex-1">
          <ShanghaiMap
            communities={mapPoints}
            plates={plates}
            selectedId={selectedId}
            activeDistrict={district}
            view={view}
            viewNonce={viewNonce}
            onSelectCommunity={selectCommunity}
            onSelectPlate={selectPlate}
            onSelectDistrict={selectDistrict}
          />
          <div className="absolute left-4 top-4 z-30 flex max-w-[min(100%-2rem,34rem)] flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={resetCity}>
              全市
            </Button>
            <nav
              className="flex flex-wrap items-center gap-1 rounded-full bg-[#fffaf4]/92 px-2.5 py-1 text-[12px] text-[#5e564c] shadow-sm"
              aria-label="地图层级"
            >
              <button type="button" className="hover:text-[#1c1916]" onClick={resetCity}>
                全市
              </button>
              {district && (
                <>
                  <ChevronRight className="h-3 w-3 opacity-50" />
                  <button
                    type="button"
                    className="hover:text-[#1c1916]"
                    onClick={() => {
                      setSelectedId(null);
                      setPlateId("");
                      fly({ kind: "district", name: district });
                    }}
                  >
                    {district.replace(/新区$/, "").replace(/区$/, "")}
                  </button>
                </>
              )}
              {activePlate && (
                <>
                  <ChevronRight className="h-3 w-3 opacity-50" />
                  <button
                    type="button"
                    className="hover:text-[#1c1916]"
                    onClick={() => {
                      setSelectedId(null);
                      fly({ kind: "plate", id: activePlate.id });
                    }}
                  >
                    {activePlate.name}
                  </button>
                </>
              )}
              {selectedCommunity && (
                <>
                  <ChevronRight className="h-3 w-3 opacity-50" />
                  <span className="max-w-[8rem] truncate text-[#1c1916]">{selectedCommunity.name}</span>
                </>
              )}
            </nav>
            {selectedId && (
              <Button variant="outline" size="sm" onClick={closeDossier}>
                返回
              </Button>
            )}
          </div>
          {selected && <DetailPanel community={selected} onClose={closeDossier} onBack={closeDossier} />}
        </section>
      </div>
    </div>
  );
}
