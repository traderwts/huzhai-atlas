"use client";

import { ArrowLeft, X } from "lucide-react";
import { GradeMark } from "@/components/grade-mark";
import { Button } from "@/components/ui/button";
import { GRADE_STYLE, type Community } from "@/lib/types";

function hasContent(text: string | undefined | null) {
  if (!text) return false;
  const t = text.trim();
  return t.length > 0 && t !== "无";
}

function Block({ label, text }: { label: string; text: string }) {
  if (!hasContent(text)) return null;
  return (
    <section className="border-t border-[#efe6da] py-4">
      <h3 className="mb-1.5 text-[12px] font-medium tracking-wide text-[#8a7f72]">{label}</h3>
      <p className="text-[14px] leading-7 text-[#2a241e]">{text}</p>
    </section>
  );
}

export function DetailPanel({
  community,
  onClose,
  onBack,
}: {
  community: Community;
  onClose: () => void;
  onBack: () => void;
}) {
  const grade = GRADE_STYLE[community.grade];
  return (
    <aside className="panel-in fixed inset-0 z-40 flex flex-col bg-[#fbf7f1] lg:absolute lg:inset-y-3 lg:right-3 lg:left-auto lg:w-[440px] lg:overflow-hidden lg:rounded-3xl lg:border lg:border-[#e7dccf] lg:shadow-[0_24px_80px_rgba(60,40,20,0.18)]">
      <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={onBack} className="h-8 gap-1 px-2.5">
              <ArrowLeft className="h-3.5 w-3.5" />
              返回
            </Button>
            <span className="text-[12px] text-[#8a7f72]">{community.path}</span>
            <span className="text-[12px] text-[#c4b8a8]">·</span>
            <span className="text-[12px] text-[#8a7f72]">
              {community.district} · {community.plate}
            </span>
          </div>
          <div className="flex items-start gap-3">
            <GradeMark grade={community.grade} size="lg" />
            <div className="min-w-0">
              <h2 className="font-serif text-[26px] leading-tight text-[#1b1714]">{community.name}</h2>
              <p className="mt-1 text-sm text-[#6f675e]">{community.positioning}</p>
            </div>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose} aria-label="关闭档案">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
        <div className="mt-3 rounded-2xl border border-[#eadfd2] bg-white/70 px-3.5 py-3">
          <h3 className="text-[12px] font-medium tracking-wide text-[#8a7f72]">基本面判断</h3>
          <p className="mt-1.5 text-[15px] leading-7 text-[#2c261f]">{community.summary}</p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-[12px]">
          <span className="rounded-full px-2.5 py-1" style={{ background: grade.bg, color: grade.ink }}>
            综合评级 {community.grade}
          </span>
          <span className="rounded-full bg-[#f1ebe2] px-2.5 py-1 text-[#5e564c]">
            {community.locationStatus === "unverified" ? "位置待核" : "已核实坐标"}
          </span>
          {community.sourceGroup !== community.path && (
            <span className="rounded-full bg-[#f1ebe2] px-2.5 py-1 text-[#5e564c]">
              档案章节 {community.sourceGroup}
            </span>
          )}
        </div>
        <div className="mt-3 rounded-2xl border border-[#eadfd2] bg-white/80 px-3 py-2.5">
          <h3 className="text-[12px] font-medium tracking-wide text-[#8a7f72]">评级依据（透明）</h3>
          <p className="mt-1 text-[13px] leading-6 text-[#2a241e]">
            {community.gradeReason?.trim() ||
              "清洗完成后将写明：对照 A–E 公开标准，为何是该档。"}
          </p>
          <p className="mt-2 text-[11px] leading-5 text-[#9a9084]">
            本档标准：{grade.standard}（{grade.checks}）· 仅相对已建档盘
          </p>
        </div>
        {hasContent(community.locationNote) && (
          <p className="mt-2 text-[12px] leading-5 text-[#8a7f72]">{community.locationNote}</p>
        )}
        {community.locationSource && (
          <a
            href={community.locationSource}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-block text-[12px] text-[#1a4478] underline-offset-4 hover:underline"
          >
            坐标来源页面
          </a>
        )}

        {community.tiers.length > 0 ? (
          <div className="mt-5 space-y-2">
            <h3 className="text-[12px] font-medium text-[#8a7f72]">预算内户型分档</h3>
            {community.tiers.map((tier) => (
              <div
                key={tier.label}
                className="rounded-2xl border bg-white/70 px-3 py-2.5"
                style={{ borderColor: "#eadfd2" }}
              >
                <div className="text-[12px] font-medium text-[#8f2d2d]">{tier.label}</div>
                <p className="mt-1 text-[14px] leading-7 text-[#2a241e]">{tier.text}</p>
              </div>
            ))}
          </div>
        ) : (
          <Block label="预算内可买" text={community.budget} />
        )}

        <Block label="交付 / 建成" text={community.year} />
        <Block label="地址" text={community.address} />
        <Block label="主流户型" text={community.unitTypes} />
        <Block label="近期挂牌" text={community.listings} />
        <Block label="近期成交" text={community.transactions} />
        <Block label="社区环境" text={community.environment} />
        <Block label="物业能力" text={community.propertyMgmt} />
        <Block label="居住体验" text={community.living} />
        <Block label="保值判断" text={community.retention} />
        <Block label="交通" text={community.transit} />
        <Block label="通勤" text={community.commute} />
        <Block label="入学政策" text={community.school} />
        <Block label="车位和物业费" text={community.parkingFee} />
        <Block label="教育 / 商业 / 配套" text={community.amenities} />

        <div className="grid gap-3 border-t border-[#efe6da] py-4 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 text-[12px] font-medium text-[#1f6b4a]">基本面优点</h3>
            <ul className="space-y-2 text-[13px] leading-6 text-[#2a241e]">
              {community.pros.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 text-[12px] font-medium text-[#8f2d2d]">代价 / 取舍</h3>
            <ul className="space-y-2 text-[13px] leading-6 text-[#2a241e]">
              {community.cons.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>

        {community.links.length > 0 && (
          <div className="border-t border-[#efe6da] py-4">
            <h3 className="mb-2 text-[12px] font-medium text-[#8a7f72]">公开来源</h3>
            <ul className="space-y-2">
              {community.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[13px] text-[#1a4478] underline-offset-4 hover:underline"
                  >
                    {link.title}
                    <span className="ml-2 text-[#9a9084]">{link.site}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="mt-2 text-[12px] leading-6 text-[#8a7f72]">
          档案以基本面判断为主；缺数据字段为「无」。相对已建档盘比较，不是投资建议。截止 2026-12-02。
        </p>
      </div>
    </aside>
  );
}
