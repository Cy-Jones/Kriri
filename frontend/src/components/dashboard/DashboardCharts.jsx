import { useMemo, useState } from "react";
import {
  Info,
  ArrowUpRight,
  Sparkles,
  BarChart3,
  PieChart,
  FolderKanban,
  Workflow,
  Flag,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { DigitSwap } from "@/registry/components/digit-swap/digit-swap";
import { Sparkline } from "@/registry/components/sparkline/sparkline";
import { getHealthIcon } from "@/components/HealthPicker";
import ActionTooltip from "@/components/ActionTooltip";
import {
  PanelIconBadge,
  SoftToneBadge,
  PillMeter,
  resolveLoopoTone,
} from "@/components/ui/ChartPrimitives";
import { playUiSound } from "@/lib/sound";

export const CARD_SURFACE =
  "rounded-2xl border border-[var(--kriri-card-border,rgba(0,0,0,0.08))] bg-[var(--kriri-card-bg,#ffffff)] shadow-[var(--kriri-card-shadow)] transition-colors";

const TONE_MAP = {
  emerald: {
    barFill: "from-emerald-500/85 via-emerald-500/55 to-emerald-500/18",
    badge: "bg-emerald-700 text-white dark:bg-emerald-500 dark:text-zinc-950",
  },
  amber: {
    barFill: "from-amber-500/80 via-amber-500/50 to-amber-500/16",
    badge: "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950",
  },
  indigo: {
    barFill: "from-[#5e6ad2]/85 via-[#5e6ad2]/55 to-[#5e6ad2]/18",
    badge: "bg-[#5e6ad2] text-white dark:bg-[#7c87f3] dark:text-zinc-950",
  },
  violet: {
    barFill: "from-violet-500/80 via-violet-500/50 to-violet-500/16",
    badge: "bg-violet-700 text-white dark:bg-violet-400 dark:text-zinc-950",
  },
  rose: {
    barFill: "from-rose-500/80 via-rose-500/50 to-rose-500/16",
    badge: "bg-rose-600 text-white dark:bg-rose-400 dark:text-zinc-950",
  },
};

/**
 * Editorial KPI Bento card with semantic icon badge, radial dot-matrix corner,
 * animated tabular counter, and concise trend indicator.
 */
export function DashboardKpiCard({
  label,
  value,
  suffix = "",
  subText,
  deltaPrefix,
  showDeltaArrow = true,
  icon: Icon,
  tone = "emerald",
  info,
  onClick,
  className = "",
}) {
  const palette = resolveLoopoTone(tone);
  const deltaStr = String(deltaPrefix ?? "").trim();
  const trendDir = showDeltaArrow
    ? deltaStr.startsWith("-")
      ? "down"
      : "up"
    : undefined;

  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`${CARD_SURFACE} h-full p-3 relative overflow-hidden flex flex-col justify-between gap-2.5 ${
        onClick
          ? "cursor-pointer hover:border-black/[0.16] dark:hover:border-white/[0.16] group"
          : ""
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 -right-2 w-28 h-24 opacity-65 dark:opacity-50"
        style={{
          backgroundImage: `radial-gradient(${palette.glow} 1.25px, transparent 1.25px)`,
          backgroundSize: "7px 7px",
          maskImage: "radial-gradient(circle at top right, black 20%, transparent 72%)",
          WebkitMaskImage:
            "radial-gradient(circle at top right, black 20%, transparent 72%)",
        }}
      />

      <div className="relative z-10 flex items-center justify-between gap-2 px-1 pt-0.5">
        <div className="flex items-center gap-2 min-w-0">
          {Icon && <PanelIconBadge icon={Icon} tone={tone} size={13} />}
          <span className="text-[12.5px] font-medium text-zinc-700 dark:text-[#b4b8c2] truncate">
            {label}
          </span>
        </div>

        {info && (
          <ActionTooltip label={info}>
            <span
              aria-label={info}
              className="inline-flex items-center text-zinc-400 hover:text-zinc-600 dark:text-[#6e737d] dark:hover:text-[#a1a7b1] shrink-0 cursor-help transition-colors"
            >
              <Info size={12} />
            </span>
          </ActionTooltip>
        )}
      </div>

      <div className="relative z-10 rounded-xl bg-[var(--kriri-inset-bg,#fafafa)] shadow-[var(--kriri-well-shadow)] px-3.5 py-3 flex flex-col gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-[28px] sm:text-[30px] font-semibold tracking-[-0.02em] tabular-nums leading-none text-foreground">
            <DigitSwap value={Number(value) || 0} />
            {suffix}
          </span>
        </div>

        <div className="flex items-center gap-1.5 min-w-0 text-[11.5px] text-zinc-500 dark:text-[#8a8f98]">
          {deltaPrefix && (
            <SoftToneBadge tone={tone} trend={trendDir} className="shrink-0 px-1.5 py-0.5 text-[10.5px]">
              {deltaPrefix}
            </SoftToneBadge>
          )}
          <span className="truncate">{subText}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Equal-height vertical pill-column completion chart with dashed benchmark line
 * and priority/project mode selector.
 */
export function CompletionColumnChart({
  title = "Delivery Completion",
  items = [],
  benchmarkPct = 0,
  sparkData = [0, 0],
  sparkLabels = [],
  mode = "priority",
  onModeChange,
  onBarClick,
}) {
  const [hoveredKey, setHoveredKey] = useState(null);

  const highestPct = useMemo(
    () => Math.max(0, ...items.map((item) => item.pct || 0)),
    [items],
  );

  const clampedBenchmark = Math.min(Math.max(Number(benchmarkPct) || 0, 4), 96);

  return (
    <section
      className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between gap-4`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <PanelIconBadge icon={BarChart3} tone="emerald" size={13} />
            <h2 className="text-[14.5px] font-semibold tracking-tight text-foreground">
              {title}
            </h2>
          </div>

          {onModeChange && (
            <div className="inline-flex items-center p-0.5 rounded-lg border border-black/[0.07] dark:border-white/[0.08] bg-[var(--kriri-track)] text-[11.5px]">
              {[
                { id: "priority", label: "By priority", icon: Flag },
                { id: "project", label: "By project", icon: FolderKanban },
              ].map((opt) => {
                const OptIcon = opt.icon;
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (mode !== opt.id) {
                        playUiSound("select");
                        onModeChange(opt.id);
                      }
                    }}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-white dark:bg-white/[0.1] text-foreground shadow-2xs"
                        : "text-zinc-500 dark:text-[#8a8f98] hover:text-foreground"
                    }`}
                  >
                    <OptIcon size={11} />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-baseline gap-1.5">
            <span className="text-[22px] font-semibold tracking-tight tabular-nums text-foreground">
              {benchmarkPct}%
            </span>
            <span className="text-[11.5px] text-zinc-500 dark:text-[#8a8f98]">
              overall
            </span>
          </div>
          <div className="w-20 h-7 shrink-0 flex items-center">
            <Sparkline
              data={sparkData.length > 1 ? sparkData : [0, sparkData[0] ?? 0]}
              labels={sparkLabels}
              tone="success"
              height={26}
              compact
            />
          </div>
        </div>
      </div>

      {/* Plot Track Area with Mathematically Aligned Y-Axis Gridlines */}
      <div className="relative pl-9 pr-1 pt-2 flex-1 flex flex-col justify-end">
        <div className="relative h-[196px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -left-9 right-0 flex flex-col justify-between"
          >
            {[100, 75, 50, 25, 0].map((tick) => (
              <div key={tick} className="flex items-center gap-2 w-full h-0">
                <span className="w-7 text-right text-[10px] font-mono tabular-nums text-zinc-400 dark:text-[#6e737d]">
                  {tick}%
                </span>
                <div className="flex-1 border-b border-dashed border-black/[0.06] dark:border-white/[0.06]" />
              </div>
            ))}
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-9 right-0 z-20 flex items-center -translate-y-1/2"
            style={{ top: `${100 - clampedBenchmark}%` }}
          >
            <span
              className="inline-flex items-center justify-center min-w-[28px] h-[18px] px-1.5 rounded-full text-white text-[9.5px] font-mono font-semibold shadow-xs"
              style={{ backgroundColor: "var(--kriri-accent, #f59e0b)" }}
            >
              {benchmarkPct}%
            </span>
            <div
              className="flex-1 border-t border-dashed ml-1 opacity-75"
              style={{ borderColor: "var(--kriri-accent, #f59e0b)" }}
            />
          </div>

          <div
            className={`relative z-10 grid gap-2 sm:gap-4 h-full ${
              items.length <= 4 ? "grid-cols-4" : "grid-cols-5"
            }`}
          >
            {items.map((item) => {
              const pct = Math.min(Math.max(Math.round(item.pct || 0), 0), 100);
              const isTop = pct > 0 && pct === highestPct;
              const isHovered = hoveredKey === item.key;
              const toneKey = isTop ? "emerald" : item.tone || "indigo";
              const palette = TONE_MAP[toneKey] || TONE_MAP.emerald;

              return (
                <div
                  key={item.key}
                  role={onBarClick ? "button" : undefined}
                  tabIndex={onBarClick ? 0 : undefined}
                  onMouseEnter={() => setHoveredKey(item.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  onClick={() => onBarClick?.(item)}
                  onKeyDown={
                    onBarClick
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onBarClick(item);
                          }
                        }
                      : undefined
                  }
                  className={`relative h-full group ${
                    onBarClick ? "cursor-pointer" : ""
                  }`}
                >
                  <div
                    className={`relative w-full h-full rounded-xl border overflow-hidden transition-[border-color,box-shadow] duration-200 ${
                      isHovered
                        ? "border-black/20 dark:border-white/25 shadow-sm"
                        : "border-black/[0.06] dark:border-white/[0.07]"
                    }`}
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(-45deg, rgba(120,120,130,0.055) 0px, rgba(120,120,130,0.055) 2px, transparent 2px, transparent 8px)",
                    }}
                  >
                    <div
                      className={`absolute inset-x-0 bottom-0 rounded-b-xl bg-gradient-to-t transition-[height,opacity] duration-200 ${palette.barFill}`}
                      style={{
                        height: `${pct > 0 ? Math.max(pct, 16) : 0}%`,
                        opacity: hoveredKey && !isHovered ? 0.45 : isTop || isHovered ? 1 : 0.85,
                        boxShadow:
                          "inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 0 0 1px rgba(0, 0, 0, 0.06)",
                      }}
                    />

                    <div
                      className="absolute inset-x-1 sm:inset-x-1.5 flex justify-center transition-[bottom,opacity] duration-200"
                      style={{
                        bottom: `clamp(8px, calc(${pct}% - 13px), calc(100% - 28px))`,
                      }}
                    >
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] sm:text-[10.5px] font-medium tabular-nums shadow-xs border transition-colors whitespace-nowrap ${
                          isTop || isHovered
                            ? `${palette.badge} border-transparent`
                            : "bg-white/95 dark:bg-[#191b20]/95 text-foreground border-black/[0.08] dark:border-white/[0.1]"
                        }`}
                      >
                        <strong className="font-semibold">{pct}%</strong>
                        <span className="opacity-75 font-mono text-[9.5px] hidden sm:inline">
                          {item.ratioLabel}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div
          className={`grid gap-2 sm:gap-4 pt-2.5 ${
            items.length <= 4 ? "grid-cols-4" : "grid-cols-5"
          }`}
        >
          {items.map((item) => {
            const pct = Math.min(Math.max(Math.round(item.pct || 0), 0), 100);
            const isTop = pct > 0 && pct === highestPct;
            const isHovered = hoveredKey === item.key;
            return (
              <span
                key={`xlabel-${item.key}`}
                title={item.label}
                className={`text-center text-[11px] font-medium truncate transition-colors ${
                  isTop || isHovered
                    ? "text-foreground font-semibold"
                    : "text-zinc-500 dark:text-[#8a8f98]"
                }`}
              >
                {item.shortLabel || item.label}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Equal-height Issue Status Mix card with stem callouts, segmented capsule track,
 * interactive legend, and bottom SLA summary so row height stays perfectly locked.
 */
export function DistributionMixCard({
  title = "Issue Status Mix",
  subtitle = "Issues across active workflow states",
  scopeLabel = "All issues",
  total = 0,
  unit = "issues",
  segments = [],
  completedIssues = 0,
  doneLabel = "shipped",
  overdueCount = 0,
  icon: HeaderIcon = PieChart,
  onSelectSegment,
}) {
  const [hoveredId, setHoveredId] = useState(null);

  const safeTotal = useMemo(
    () =>
      total > 0
        ? total
        : segments.reduce((sum, s) => sum + (Number(s.count) || 0), 0),
    [total, segments],
  );

  const nonZero = useMemo(
    () =>
      segments
        .filter((s) => (Number(s.count) || 0) > 0)
        .map((s) => ({
          ...s,
          count: Number(s.count) || 0,
          pct: safeTotal > 0 ? Math.round(((Number(s.count) || 0) / safeTotal) * 100) : 0,
        })),
    [segments, safeTotal],
  );

  const calloutIds = useMemo(() => {
    return new Set(
      [...nonZero]
        .sort((a, b) => b.count - a.count)
        .slice(0, 3)
        .map((s) => s.id),
    );
  }, [nonZero]);

  const activeSeg = nonZero.find((s) => s.id === hoveredId);
  const donePct = safeTotal > 0 ? Math.round((completedIssues / safeTotal) * 100) : 0;

  return (
    <section
      className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between gap-4`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <PanelIconBadge icon={HeaderIcon} tone="accent" size={13} className="mt-0.5" />
          <div className="min-w-0">
            <h2 className="text-[14.5px] font-semibold tracking-tight text-foreground">
              {title}
            </h2>
            <p className="text-[11.5px] text-zinc-500 dark:text-[#8a8f98] mt-0.5 truncate">
              {subtitle}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-lg border border-black/[0.08] dark:border-white/[0.09] bg-zinc-50/80 dark:bg-white/[0.03] text-[11px] font-medium text-zinc-600 dark:text-[#b4b8c2] shrink-0">
          {scopeLabel}
        </span>
      </div>

      {/* Hero Number & Active Hover Inspection */}
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-[30px] font-semibold tracking-tight tabular-nums leading-none text-foreground">
            <DigitSwap value={activeSeg ? activeSeg.count : safeTotal} />
          </span>
          <span className="text-[13px] text-zinc-500 dark:text-[#8a8f98]">
            {activeSeg ? `${activeSeg.label} (${activeSeg.pct}%)` : unit}
          </span>
        </div>
      </div>

      {/* Proportional Callouts + Segmented Pill Track */}
      <div className="flex flex-col gap-1.5 my-auto">
        {nonZero.length > 0 ? (
          <>
            <div className="flex items-end gap-[3px] min-h-[60px]">
              {nonZero.map((seg) => {
                const showStem = calloutIds.has(seg.id) && seg.pct >= 8;
                const active = hoveredId === seg.id;
                return (
                  <div
                    key={`stem-${seg.id}`}
                    style={{
                      flex: `${Math.max(seg.pct, 4)} 1 0%`,
                      minWidth: "6px",
                    }}
                    className="flex flex-col items-start justify-end min-w-0"
                  >
                    {showStem && (
                      <div className="flex flex-col items-start pl-0.5">
                        <div className="flex items-baseline gap-1 whitespace-nowrap">
                          <span className="text-[13.5px] font-semibold tabular-nums leading-none text-foreground">
                            {seg.pct}%
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-[#7c828d]">
                            {seg.count}
                          </span>
                        </div>
                        <div
                          className="w-px h-7 mt-1.5 ml-1 transition-colors"
                          style={{
                            backgroundColor: active
                              ? seg.color
                              : "rgba(148,163,184,0.35)",
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-[3px] h-3.5 w-full">
              {nonZero.map((seg) => {
                const active = hoveredId === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    title={`${seg.label}: ${seg.count} (${seg.pct}%)`}
                    onMouseEnter={() => setHoveredId(seg.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => onSelectSegment?.(seg)}
                    style={{
                      flex: `${Math.max(seg.pct, 4)} 1 0%`,
                      minWidth: "6px",
                      background: `linear-gradient(180deg, color-mix(in srgb, ${seg.color} 86%, #ffffff), ${seg.color})`,
                      boxShadow:
                        "inset 0 1px 0 rgba(255, 255, 255, 0.32), inset 0 0 0 1px rgba(0, 0, 0, 0.08)",
                      opacity: hoveredId && !active ? 0.42 : 1,
                    }}
                    className="h-full rounded-full transition-opacity duration-200 cursor-pointer"
                  />
                );
              })}
            </div>
          </>
        ) : (
          <div className="h-3.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.07]" />
        )}

        {/* Inline Dot Legend */}
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 pt-3">
          {segments.map((seg) => {
            const active = hoveredId === seg.id;
            return (
              <button
                key={`legend-${seg.id}`}
                type="button"
                onMouseEnter={() => setHoveredId(seg.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectSegment?.(seg)}
                className={`inline-flex items-center gap-1.5 text-[11.5px] transition-opacity cursor-pointer ${
                  hoveredId && !active ? "opacity-50" : "opacity-100"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="text-zinc-600 dark:text-[#9ea4b0]">
                  {seg.label}
                </span>
                <span className="font-mono font-semibold text-foreground tabular-nums">
                  {seg.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Balanced Footer Health Summary */}
      <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] text-[11.5px]">
        <div className="flex items-center gap-2 text-zinc-600 dark:text-[#9ea4b0]">
          <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
          <span className="truncate">
            <strong className="text-foreground font-semibold">{donePct}%</strong> {doneLabel}
          </span>
        </div>
        <div className="flex items-center justify-end gap-2 text-zinc-600 dark:text-[#9ea4b0]">
          <Clock
            size={13}
            className={overdueCount > 0 ? "text-rose-500 shrink-0" : "text-zinc-400 shrink-0"}
          />
          <span className="truncate">
            <strong className="text-foreground font-semibold">{overdueCount}</strong> overdue
          </span>
        </div>
      </div>
    </section>
  );
}

function CapsuleProgressMeter({ value = 0, health = "On Track" }) {
  const filled = Math.min(5, Math.max(0, Math.round((Number(value) || 0) / 20)));
  const fillClass =
    health === "Off Track"
      ? "bg-rose-500"
      : health === "At Risk"
        ? "bg-amber-500"
        : "bg-emerald-500";

  return (
    <div
      className="inline-flex items-center gap-[3px]"
      aria-label={`${value}% progress`}
    >
      {[0, 1, 2, 3, 4].map((slot) => (
        <span
          key={slot}
          className={`w-[4px] h-[13px] rounded-[2px] transition-colors ${
            slot < filled
              ? fillClass
              : "bg-black/[0.09] dark:bg-white/[0.11]"
          }`}
        />
      ))}
    </div>
  );
}

/**
 * Equal-height Active Projects Bento card with capsule progress meters.
 */
export function ProjectProgressTableCard({
  projects = [],
  totalProjects = 0,
  completedProjects = 0,
  overallCompletion = 0,
  onTrackRate = 100,
  onOpenProject,
  onViewAll,
}) {
  return (
    <section
      className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between gap-4`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <PanelIconBadge icon={FolderKanban} tone="emerald" size={13} />
            <h2 className="text-[14.5px] font-semibold tracking-tight text-foreground">
              Active Projects
            </h2>
          </div>
          <div className="flex items-baseline gap-2 mt-2.5">
            <span className="text-[28px] font-semibold tracking-tight tabular-nums leading-none text-foreground">
              {overallCompletion}%
            </span>
            <span className="text-[12px] text-zinc-500 dark:text-[#8a8f98]">
              avg progress · {completedProjects}/{totalProjects} completed
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="cursor-pointer shrink-0 transition-opacity hover:opacity-85"
        >
          <SoftToneBadge tone="emerald" icon={Sparkles}>
            {onTrackRate}% on track
          </SoftToneBadge>
        </button>
      </div>

      <div className="flex flex-col divide-y divide-black/[0.05] dark:divide-white/[0.06]">
        {projects.length > 0 ? (
          projects.slice(0, 5).map((project) => {
            const pct = Math.min(Math.max(Math.round(project.progress || 0), 0), 100);
            const doneCount = Number(project.doneTaskCount ?? 0);
            const totalCount = Number(project.totalTaskCount ?? 0);

            return (
              <div
                key={project.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenProject?.(project)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenProject?.(project);
                  }
                }}
                className="flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-lg hover:bg-black/[0.025] dark:hover:bg-white/[0.03] transition-colors cursor-pointer group"
              >
                <div className="min-w-0 flex-1 flex items-center gap-2.5">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      project.health === "Off Track"
                        ? "bg-rose-500"
                        : project.health === "At Risk"
                          ? "bg-amber-500"
                          : "bg-emerald-500"
                    }`}
                  />
                  <span className="text-[12.5px] font-medium text-foreground group-hover:text-[var(--kriri-accent-text)] dark:group-hover:text-white transition-colors truncate">
                    {project.name}
                  </span>
                </div>

                <div className="shrink-0 flex items-center gap-3 sm:gap-4 text-[11.5px]">
                  <span className="hidden sm:inline font-mono text-zinc-400 dark:text-[#7c828d] tabular-nums w-12 text-right">
                    {totalCount > 0 ? `${doneCount}/${totalCount}` : project.identifier || "PRJ"}
                  </span>
                  <PillMeter
                    value={pct}
                    pills={6}
                    tone={
                      project.health === "Off Track"
                        ? "rose"
                        : project.health === "At Risk"
                          ? "amber"
                          : "emerald"
                    }
                  />
                  <span className="font-mono font-semibold text-foreground tabular-nums w-9 text-right">
                    {pct}%
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-8 text-center text-[12px] text-zinc-500 dark:text-[#8a8f98]">
            No active projects in workspace.
          </div>
        )}
      </div>
    </section>
  );
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function annularSectorPath(cx, cy, rInner, rOuter, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

/**
 * Equal-height Radial 6-petal Workflow Funnel card.
 */
export function WorkflowFunnelCard({
  slices = [],
  completionRate = 0,
  activeIssues = 0,
  completedIssues = 0,
  totalIssues = 0,
  attentionCount = 0,
  onReviewTasks,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const safeSlices = slices.slice(0, 6);
  const stepDeg = safeSlices.length > 0 ? 360 / safeSlices.length : 60;
  const activeSlice = hoveredIdx !== null ? safeSlices[hoveredIdx] : null;

  return (
    <section
      className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between gap-3`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PanelIconBadge icon={Workflow} tone="violet" size={13} />
          <h2 className="text-[14.5px] font-semibold tracking-tight text-foreground">
            Workflow Funnel
          </h2>
        </div>
        <SoftToneBadge tone="emerald" icon={CheckCircle2}>
          {completionRate}% shipped
        </SoftToneBadge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-5 my-auto pt-1">
        <div className="sm:col-span-6 xl:col-span-7 flex items-center justify-center">
          <svg
            viewBox="0 0 220 220"
            className="w-[196px] h-[196px] sm:w-[224px] sm:h-[224px] xl:w-[254px] xl:h-[254px] 2xl:w-[292px] 2xl:h-[292px] overflow-visible select-none"
            role="img"
            aria-label="Workflow status funnel"
          >
            <defs>
              {safeSlices.map((slice, idx) => (
                <radialGradient
                  key={`grad-${slice.id}`}
                  id={`funnel-grad-${idx}`}
                  cx="50%"
                  cy="50%"
                  r="65%"
                >
                  <stop offset="10%" stopColor={slice.color} stopOpacity="0.14" />
                  <stop offset="95%" stopColor={slice.color} stopOpacity="0.52" />
                </radialGradient>
              ))}
            </defs>

            {safeSlices.map((slice, idx) => {
              const centerAngle = idx * stepDeg;
              const startDeg = centerAngle - stepDeg / 2 + 4.5;
              const endDeg = centerAngle + stepDeg / 2 - 4.5;
              const d = annularSectorPath(110, 110, 16, 94, startDeg, endDeg);
              const labelPos = polarToCartesian(110, 110, 58, centerAngle);
              const isHovered = hoveredIdx === idx;

              return (
                <g
                  key={slice.id}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onReviewTasks?.(slice)}
                  className="cursor-pointer transition-transform duration-200"
                  style={{
                    transformOrigin: "110px 110px",
                    transform: isHovered ? "scale(1.035)" : "scale(1)",
                    opacity: hoveredIdx !== null && !isHovered ? 0.65 : 1,
                  }}
                >
                  <path
                    d={d}
                    fill={`url(#funnel-grad-${idx})`}
                    stroke={slice.color}
                    strokeOpacity={isHovered ? 0.55 : 0.22}
                    strokeWidth="1"
                  />
                  <text
                    x={labelPos.x}
                    y={labelPos.y - 3}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-foreground text-[13px] font-semibold tabular-nums"
                  >
                    {slice.value}
                  </text>
                  <text
                    x={labelPos.x}
                    y={labelPos.y + 11}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="fill-zinc-600 dark:fill-[#a5aab5] text-[8.5px] font-medium"
                  >
                    {slice.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="sm:col-span-6 xl:col-span-5 flex flex-col justify-center gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-[30px] font-semibold tracking-tight tabular-nums leading-none text-foreground">
                <DigitSwap
                  value={activeSlice ? activeSlice.value : activeIssues}
                />
              </span>
              <span className="text-[13px] text-zinc-500 dark:text-[#8a8f98]">
                {activeSlice ? activeSlice.label.toLowerCase() : "active issues"}
              </span>
            </div>

            <p className="text-[13.5px] font-semibold text-foreground mt-3">
              Issue Queue Overview
            </p>
            <p className="text-[12px] text-zinc-500 dark:text-[#8a8f98] mt-0.5 leading-relaxed">
              {completedIssues} finished across {totalIssues} workspace issues
              overall.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onReviewTasks?.(activeSlice || null)}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-foreground hover:text-[#5e6ad2] dark:hover:text-white transition-colors w-fit cursor-pointer group"
          >
            <span>
              Triage {attentionCount > 0 ? attentionCount : activeIssues} open
              issues
            </span>
            <ArrowUpRight
              size={14}
              className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
            />
          </button>
        </div>
      </div>
    </section>
  );
}

/**
 * Risk & Attention panel for the Dashboard Projects tab (replaces duplicate Active Projects list).
 */
export function ProjectAttentionCard({
  projects = [],
  totalProjects = 0,
  atRiskCount = 0,
  offTrackCount = 0,
  onOpenProject,
  onViewAll,
}) {
  const ranked = useMemo(() => {
    const score = (p) => {
      if (p.health === "Off Track") return 0;
      if (p.health === "At Risk") return 1;
      if (p.status === "Completed" || p.status === "Done") return 4;
      return 2;
    };
    return [...projects]
      .filter((p) => p.status !== "Completed" && p.status !== "Done" && p.status !== "Canceled")
      .sort((a, b) => {
        const diff = score(a) - score(b);
        if (diff !== 0) return diff;
        return (Number(a.progress) || 0) - (Number(b.progress) || 0);
      })
      .slice(0, 5);
  }, [projects]);

  const flaggedCount = atRiskCount + offTrackCount;

  return (
    <section
      className={`${CARD_SURFACE} h-full p-5 flex flex-col justify-between gap-4`}
    >
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-start gap-2.5 min-w-0">
            <PanelIconBadge icon={AlertTriangle} tone="amber" size={13} className="mt-0.5" />
            <div className="min-w-0">
              <h2 className="text-[14.5px] font-semibold tracking-tight text-foreground">
                Projects Needing Attention
              </h2>
              <p className="text-[11.5px] text-zinc-500 dark:text-[#8a8f98] mt-0.5">
                {flaggedCount > 0
                  ? `${offTrackCount} off track and ${atRiskCount} at risk right now`
                  : "Lowest-progress active projects across the workspace"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#141519] text-[11.5px] font-medium text-foreground hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors shrink-0 cursor-pointer"
          >
            <span>All {totalProjects}</span>
            <ArrowUpRight size={12} />
          </button>
        </div>

        <div className="flex flex-col divide-y divide-black/[0.045] dark:divide-white/[0.05]">
          {ranked.length > 0 ? (
            ranked.map((project) => (
              <div
                key={project.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenProject?.(project)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenProject?.(project);
                  }
                }}
                className="flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-xl hover:bg-black/[0.03] dark:hover:bg-white/[0.035] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0">
                    {getHealthIcon(project.health || "On Track")}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      {project.identifier && (
                        <span className="font-mono text-[11px] text-zinc-500 dark:text-[#8a8f98] shrink-0">
                          {project.identifier}
                        </span>
                      )}
                      <span className="text-[13px] font-medium text-foreground group-hover:text-[var(--kriri-accent-text)] dark:group-hover:text-white truncate">
                        {project.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-[#8a8f98] truncate mt-0.5">
                      {project.leadName ? `Lead: ${project.leadName} · ` : ""}
                      {project.subtitle || project.status}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <SoftToneBadge
                    tone={
                      project.health === "Off Track"
                        ? "rose"
                        : project.health === "At Risk"
                          ? "amber"
                          : "emerald"
                    }
                    className="hidden sm:inline-flex"
                  >
                    {project.health || "On Track"}
                  </SoftToneBadge>
                  <PillMeter
                    value={project.progress || 0}
                    pills={6}
                    tone={
                      project.health === "Off Track"
                        ? "rose"
                        : project.health === "At Risk"
                          ? "amber"
                          : "emerald"
                    }
                  />
                  <span className="w-8 text-right text-[12px] font-mono font-semibold tabular-nums text-foreground">
                    {Math.round(project.progress || 0)}%
                  </span>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-xs text-zinc-500 dark:text-[#8a8f98]">
              No active projects found.
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-[11.5px] text-zinc-500 dark:text-[#8a8f98] pt-3 border-t border-black/[0.06] dark:border-white/[0.07]">
        <span>Prioritized by Off Track &amp; At Risk health</span>
        <span>Click any row to open project</span>
      </div>
    </section>
  );
}
