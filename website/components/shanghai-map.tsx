"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import allCommunitiesJson from "@/data/communities.json";
import districtsJson from "@/data/districts.json";
import metroJson from "@/data/metro.json";
import { GRADE_STYLE, type Community, type Plate } from "@/lib/types";

const allCommunities = allCommunitiesJson as Community[];

type View =
  | { kind: "city" }
  | { kind: "district"; name: string }
  | { kind: "plate"; id: string }
  | { kind: "community"; id: string };

type Transform = { k: number; x: number; y: number };

type DistrictFC = {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    properties: { name?: string };
    geometry: GeoPermissibleObjects;
  }>;
};

const districts = districtsJson as unknown as DistrictFC;
const metro = metroJson as unknown as {
  lines: { id: string; name: string; color: string; segments: [number, number][][] }[];
};

const DISTRICT_FILL: Record<string, string> = {
  黄浦区: "#f3e6d4",
  徐汇区: "#efe8d8",
  长宁区: "#f1e9d6",
  静安区: "#f4e8d2",
  普陀区: "#ebe4d4",
  虹口区: "#f0e6d2",
  杨浦区: "#ece5d5",
  闵行区: "#e8e2d4",
  宝山区: "#e9e4d6",
  嘉定区: "#ebe6d8",
  浦东新区: "#e7e1d2",
  金山区: "#e6e3d8",
  松江区: "#e8e4d7",
  青浦区: "#e9e5d8",
  奉贤区: "#e7e4d8",
  崇明区: "#e5e3d9",
};

function lineString(coords: [number, number][]) {
  return {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "LineString" as const, coordinates: coords },
  };
}

function ringCentroid(geometry: { type: string; coordinates: unknown }): [number, number] | null {
  const coords = geometry.coordinates as number[][][] | number[][][][];
  const ring =
    geometry.type === "Polygon"
      ? (coords as number[][][])[0]
      : (coords as number[][][][])[0]?.[0];
  if (!ring?.length) return null;
  let x = 0;
  let y = 0;
  for (const p of ring) {
    x += p[0];
    y += p[1];
  }
  return [x / ring.length, y / ring.length];
}

function shortDistrictName(name: string) {
  return name.replace(/新区$/, "").replace(/区$/, "");
}

export function ShanghaiMap({
  communities,
  plates,
  selectedId,
  activeDistrict,
  view,
  viewNonce,
  onSelectCommunity,
  onSelectPlate,
  onSelectDistrict,
}: {
  communities: Community[];
  plates: Plate[];
  selectedId: string | null;
  activeDistrict: string;
  view: View;
  viewNonce: number;
  onSelectCommunity: (id: string) => void;
  onSelectPlate: (id: string) => void;
  onSelectDistrict: (name: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const communitiesRef = useRef(communities);
  const programmatic = useRef(false);
  communitiesRef.current = communities;
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [tf, setTf] = useState<Transform>({ k: 1, x: 0, y: 0 });
  const [hover, setHover] = useState<string | null>(null);
  const [hoverDistrict, setHoverDistrict] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setSize({ w: Math.max(1, rect.width), h: Math.max(1, rect.height) });
    };
    measure();
    const obs = new ResizeObserver(measure);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const projection = useMemo(() => {
    const p = geoMercator();
    if (size.w < 2 || size.h < 2) return p;
    const points = {
      type: "FeatureCollection" as const,
      features: allCommunities
        .filter((c) => c.lng != null && c.lat != null)
        .map((c) => ({
          type: "Feature" as const,
          properties: {},
          geometry: { type: "Point" as const, coordinates: [c.lng as number, c.lat as number] },
        })),
    };
    p.fitExtent(
      [
        [32, 56],
        [size.w - 28, size.h - 28],
      ],
      points,
    );
    return p;
  }, [size.w, size.h]);

  const path = useMemo(() => geoPath(projection), [projection]);

  const project = (lng: number, lat: number) => {
    const xy = projection([lng, lat]);
    if (!xy) return { x: 0, y: 0 };
    return { x: xy[0] * tf.k + tf.x, y: xy[1] * tf.k + tf.y };
  };

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || size.w < 2) return;
    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.85, 14])
      .on("zoom", (event) => {
        if (programmatic.current) return;
        const t = event.transform;
        setTf({ k: t.k, x: t.x, y: t.y });
      });
    zoomRef.current = behavior;
    select(svg).call(behavior);
    return () => {
      select(svg).on(".zoom", null);
    };
  }, [size.w, size.h, mounted]);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const behavior = zoomRef.current;
    if (!svg || !behavior || !mounted || size.w < 2) return;
    const active = view;
    const list = communitiesRef.current;
    let next = zoomIdentity;
    if (active.kind === "district") {
      const feature = districts.features.find((f) => f.properties.name === active.name);
      if (feature) {
        const bounds = path.bounds(feature as unknown as GeoPermissibleObjects);
        const [[minX, minY], [maxX, maxY]] = bounds;
        const dx = Math.max(60, maxX - minX);
        const dy = Math.max(60, maxY - minY);
        const k = Math.max(1.35, Math.min(4.8, Math.min((size.w * 0.72) / dx, (size.h * 0.72) / dy)));
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        next = zoomIdentity.translate(size.w / 2, size.h / 2).scale(k).translate(-cx, -cy);
      }
    } else if (active.kind === "plate") {
      const members = list.filter(
        (c) => c.lng != null && c.lat != null && `${c.district}|${c.plate}` === active.id,
      );
      if (members.length) {
        const pts = members
          .map((c) => projection([c.lng as number, c.lat as number]))
          .filter((p): p is [number, number] => !!p);
        const minX = Math.min(...pts.map((p) => p[0]));
        const maxX = Math.max(...pts.map((p) => p[0]));
        const minY = Math.min(...pts.map((p) => p[1]));
        const maxY = Math.max(...pts.map((p) => p[1]));
        const dx = Math.max(80, maxX - minX);
        const dy = Math.max(80, maxY - minY);
        const k = Math.max(1.8, Math.min(7.5, Math.min((size.w * 0.62) / dx, (size.h * 0.62) / dy)));
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        next = zoomIdentity.translate(size.w / 2, size.h / 2).scale(k).translate(-cx, -cy);
      }
    } else if (active.kind === "community") {
      const c = list.find((item) => item.id === active.id) ?? allCommunities.find((item) => item.id === active.id);
      const xy = c?.lng != null && c.lat != null ? projection([c.lng, c.lat]) : null;
      if (xy) {
        const k = 4.2;
        next = zoomIdentity.translate(size.w / 2, size.h / 2).scale(k).translate(-xy[0], -xy[1]);
      }
    }
    select(svg).interrupt();
    (svg as SVGSVGElement & { __zoom?: unknown }).__zoom = next;
    setTf({ k: next.k, x: next.x, y: next.y });
  }, [viewNonce, view, size.w, size.h, projection, mounted, path]);

  const districtPaths = useMemo(
    () =>
      districts.features.map((feature) => ({
        name: feature.properties.name ?? "",
        d: path(feature as unknown as GeoPermissibleObjects) ?? "",
        centroid: ringCentroid(feature.geometry as { type: string; coordinates: unknown }),
      })),
    [path],
  );

  const linePaths = useMemo(
    () =>
      metro.lines.flatMap((line) =>
        line.segments.map((segment, index) => ({
          id: `${line.id}-${index}`,
          color: line.color,
          d: path(lineString(segment) as unknown as GeoPermissibleObjects) ?? "",
        })),
      ),
    [path],
  );

  const showDistrictNames = tf.k < 3.2;
  const showCommunityLabels = view.kind !== "city" || tf.k >= 3.1;

  const plateLabels = useMemo(() => {
    const boxes: { x: number; y: number; w: number; h: number }[] = [];
    const labels = plates
      .map((plate) => {
        const pos = project(plate.lng, plate.lat);
        return { plate, ...pos };
      })
      .sort((a, b) => b.plate.count - a.plate.count);
    const kept: typeof labels = [];
    for (const label of labels) {
      if (label.x < -40 || label.y < -20 || label.x > size.w + 40 || label.y > size.h + 20) continue;
      const w = Math.max(78, label.plate.name.length * 13 + 36);
      const h = 32;
      const box = { x: label.x - w / 2, y: label.y - h / 2, w, h };
      const hit = boxes.some(
        (b) => box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y,
      );
      if (view.kind === "plate" || view.kind === "community") continue;
      if (!hit || tf.k > 2.8) {
        boxes.push(box);
        kept.push(label);
      }
    }
    return kept;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plates, tf, size.w, size.h, view, projection]);

  const communityLabels = useMemo(() => {
    if (!showCommunityLabels) return [];
    const pool =
      view.kind === "plate"
        ? communities.filter((c) => `${c.district}|${c.plate}` === view.id)
        : view.kind === "community"
          ? communities.filter(
              (c) => c.id === view.id || `${c.district}|${c.plate}` === selectedPlateOf(communities, view.id),
            )
          : view.kind === "district"
            ? communities.filter((c) => c.district === view.name)
            : communities;
    const boxes: { x: number; y: number; w: number; h: number }[] = [];
    const kept: { c: Community; x: number; y: number }[] = [];
    for (const c of pool) {
      if (c.lng == null || c.lat == null) continue;
      const pos = project(c.lng, c.lat);
      if (pos.x < 0 || pos.y < 40 || pos.x > size.w || pos.y > size.h) continue;
      const w = Math.min(132, 16 + c.name.length * 12);
      const box = { x: pos.x + 8, y: pos.y - 12, w, h: 18 };
      const hit = boxes.some(
        (b) => box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y,
      );
      if (!hit || c.id === selectedId) {
        boxes.push(box);
        kept.push({ c, ...pos });
      }
      if (kept.length > 48) break;
    }
    return kept;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [communities, showCommunityLabels, view, tf, size.w, size.h, selectedId, projection]);

  const hovered = communities.find((c) => c.id === hover);

  if (!mounted) {
    return <div ref={wrapRef} className="h-full w-full bg-[#c5d6e0]" />;
  }

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-[#b9d0dc]">
      <svg ref={svgRef} className="h-full w-full touch-none" role="img" aria-label="上海市地图，含市辖区、轨交和已核实小区">
        <rect width="100%" height="100%" fill="#b9d0dc" />
        <g>
          {/* district fills */}
          {districtPaths.map((d) => {
            const selected = activeDistrict === d.name || (view.kind === "district" && view.name === d.name);
            const dimOthers = Boolean(activeDistrict) && !selected;
            const hoveredD = hoverDistrict === d.name;
            return (
              <path
                key={`fill-${d.name}`}
                d={d.d}
                transform={`translate(${tf.x} ${tf.y}) scale(${tf.k})`}
                fill={DISTRICT_FILL[d.name] ?? "#f0ebe2"}
                fillOpacity={dimOthers ? 0.4 : selected ? 1 : hoveredD ? 0.96 : 0.9}
                stroke="none"
                className="cursor-pointer"
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectDistrict(d.name);
                }}
                onMouseEnter={() => setHoverDistrict(d.name)}
                onMouseLeave={() => setHoverDistrict((name) => (name === d.name ? null : name))}
              />
            );
          })}
          {linePaths.map((line) => (
            <path
              key={line.id}
              d={line.d}
              transform={`translate(${tf.x} ${tf.y}) scale(${tf.k})`}
              fill="none"
              stroke={line.color}
              strokeWidth={(tf.k > 2.4 ? 1.8 : 1.5) / tf.k}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={tf.k > 2.4 ? 0.32 : 0.55}
              pointerEvents="none"
            />
          ))}
          {/* district borders drawn above metro so 区界 always visible */}
          {districtPaths.map((d) => {
            const selected = activeDistrict === d.name || (view.kind === "district" && view.name === d.name);
            return (
              <path
                key={`stroke-${d.name}`}
                d={d.d}
                transform={`translate(${tf.x} ${tf.y}) scale(${tf.k})`}
                fill="none"
                stroke={selected ? "#2a1c12" : "#4a3424"}
                strokeWidth={(selected ? 3.2 : 2.4) / tf.k}
                strokeLinejoin="round"
                opacity={0.92}
                pointerEvents="none"
              />
            );
          })}
          {communities.map((c) => {
            if (c.lng == null || c.lat == null) return null;
            const xy = projection([c.lng, c.lat]);
            if (!xy) return null;
            const active = c.id === selectedId;
            const dim = hover && hover !== c.id && !active;
            return (
              <g key={c.id} transform={`translate(${xy[0] * tf.k + tf.x} ${xy[1] * tf.k + tf.y})`}>
                <circle
                  r={active ? 11 : 8}
                  fill="transparent"
                  className="cursor-pointer"
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelectCommunity(c.id);
                  }}
                  onMouseEnter={() => setHover(c.id)}
                  onMouseLeave={() => setHover((id) => (id === c.id ? null : id))}
                />
                <circle
                  r={active ? 6.5 : tf.k > 2.4 ? 4.2 : 3.1}
                  fill={GRADE_STYLE[c.grade].ring}
                  stroke="#fffaf4"
                  strokeWidth={active ? 2 : 1}
                  opacity={dim ? 0.35 : c.locationStatus === "unverified" ? 0.78 : 1}
                  pointerEvents="none"
                />
              </g>
            );
          })}
        </g>
      </svg>

      {showDistrictNames &&
        districtPaths.map((d) => {
          if (!d.centroid) return null;
          if (["崇明区", "金山区", "奉贤区"].includes(d.name) && tf.k < 1.05) return null;
          const pos = project(d.centroid[0], d.centroid[1]);
          if (pos.x < 16 || pos.y < 16 || pos.x > size.w - 16 || pos.y > size.h - 16) return null;
          const selected = activeDistrict === d.name;
          return (
            <button
              key={d.name}
              type="button"
              className="district-label absolute z-[5] -translate-x-1/2 -translate-y-1/2 px-1 py-0.5 text-[15px] font-semibold tracking-[0.28em]"
              style={{
                left: pos.x,
                top: pos.y,
                fontFamily: 'var(--font-serif), "Songti SC", "STSong", "Noto Serif SC", serif',
                color: selected ? "#8f2d2d" : "#5c4030",
                textShadow: "0 1px 0 rgba(255,250,244,0.95), 0 0 10px rgba(255,250,244,0.85)",
                background: "transparent",
                border: "none",
              }}
              onClick={() => onSelectDistrict(d.name)}
            >
              {shortDistrictName(d.name)}
            </button>
          );
        })}

      {plateLabels.map(({ plate, x, y }) => {
        const active = view.kind === "plate" && view.id === plate.id;
        return (
          <button
            key={plate.id}
            type="button"
            className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border px-2 py-0.5 text-[12px] shadow-sm transition"
            style={{
              left: x,
              top: y,
              background: active ? "#1c1916" : "rgba(255,250,244,0.92)",
              color: active ? "#f6f1e8" : "#2a241e",
              borderColor: active ? "#1c1916" : "rgba(70,54,36,0.16)",
            }}
            onClick={() => onSelectPlate(plate.id)}
          >
            <span className="max-w-[9rem] truncate">{plate.name}</span>
            <span className={active ? "text-[#d9cfc2]" : "text-[#8d8378]"}>{plate.count}</span>
          </button>
        );
      })}

      {communityLabels.map(({ c, x, y }) => (
        <button
          key={c.id}
          type="button"
          className="absolute z-20 max-w-[9rem] truncate rounded bg-white/90 px-1.5 py-0.5 text-left text-[11px] text-[#241f1a] shadow-sm"
          style={{ left: x + 8, top: y - 10, boxShadow: `inset 2px 0 0 ${GRADE_STYLE[c.grade].ring}` }}
          onClick={() => onSelectCommunity(c.id)}
        >
          {c.name}
        </button>
      ))}

      {hovered && (
        <div className="pointer-events-none absolute bottom-4 left-4 z-30 max-w-xs rounded-2xl border border-[#e6dccf] bg-[#fffaf4]/95 px-3 py-2 shadow-lg">
          <div className="text-sm text-[#1c1916]">{hovered.name}</div>
          <div className="mt-0.5 text-xs text-[#6f675e]">
            {hovered.grade} · {shortDistrictName(hovered.district)} · {hovered.plate} ·{" "}
            {hovered.locationStatus === "unverified" ? "位置待核" : "已核实坐标"}
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute right-4 top-4 z-30 rounded-2xl border border-white/50 bg-[#fffaf4]/85 px-3 py-2 text-[11px] text-[#6d645b] shadow-sm backdrop-blur">
        <div className="mb-1 font-medium text-[#3c342c]">公开地理数据</div>
        <div>区界可点选 · DataV / OSM · 小区坐标来自档案来源页</div>
      </div>
    </div>
  );
}

function selectedPlateOf(communities: Community[], id: string) {
  const found = communities.find((c) => c.id === id);
  return found ? `${found.district}|${found.plate}` : "";
}
