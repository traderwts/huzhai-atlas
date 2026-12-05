"use client";

import { GRADE_LEGEND_INTRO, GRADE_ORDER, GRADE_STYLE } from "@/lib/types";

export function GradeRubric({ compact = false }: { compact?: boolean }) {
  return (
    <div className="rounded-2xl border border-[#eadfd2] bg-[#fffaf4] px-3 py-2.5 text-[12px] leading-5 text-[#5e564c]">
      <p className="mb-2 font-medium text-[#3c342c]">透明评级标准</p>
      <p className="mb-2 text-[#8a7f72]">{GRADE_LEGEND_INTRO}</p>
      <p className="mb-2 text-[#8a7f72]">
        判定四问：策略圈是否匹配 → 预算内买什么是否说清 → 年份/坐标能否核 → 硬伤是否叠加。
      </p>
      <ul className={compact ? "space-y-1.5" : "space-y-2"}>
        {GRADE_ORDER.map((grade) => {
          const style = GRADE_STYLE[grade];
          return (
            <li key={grade} className="grid grid-cols-[1.25rem_1fr] gap-2">
              <span className="font-semibold" style={{ color: style.ink }}>
                {grade}
              </span>
              <span>
                <span className="text-[#3c342c]">{style.standard}</span>
                {!compact && (
                  <span className="mt-0.5 block text-[11px] text-[#9a9084]">{style.checks}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
