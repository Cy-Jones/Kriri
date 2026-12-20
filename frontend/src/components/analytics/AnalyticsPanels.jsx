import { useMemo, useState } from "react";
import {
  Area,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  RadialBar,
  RadialBarChart,
  PolarAngleAxis,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { motion, AnimatePresence } from "motion/react";
import { Info } from "lucide-react";
import { RiArrowRightUpLine, RiCloseLine } from "@remixicon/react";
import ActionTooltip from "@/components/ActionTooltip";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Pagination } from "@/components/base/pagination/pagination";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { useCountUp } from "@/hooks/use-count-up";
import { cx } from "@/utils/cx";
import { getStatusIcon } from "@/components/StatusPicker";
import { getPriorityIcon } from "@/components/PriorityPicker";
import { getHealthIcon } from "@/components/HealthPicker";
import { playUiSound } from "@/lib/sound";

const BOARD_CARD_SHELL =
  "flex min-w-0 flex-col gap-2 rounded-2xl bg-background-secondary-default p-2 h-full";

const BOARD_INNER_TILE = "rounded-2lg bg-background-inner-default shadow-card";

const METRIC_META = {
  completed: {
    label: "Completed",
    unitLabel: "tasks completed",
    subtitlePrefix: "Tasks finished over the last",
    primaryColor: "var(--color-emerald-500)",
    dotClass: "bg-emerald-500",
    drillLabel: "Tasks Completed",
    compareKey: "created",
    compareLabel: "Created",
  },
  created: {
    label: "Created",
    unitLabel: "tasks created",
    subtitlePrefix: "New tasks added over the last",
    primaryColor: "var(--color-accent-500)",
    dotClass: "bg-accent-500",
    drillLabel: "Tasks Created",
    compareKey: "completed",
    compareLabel: "Completed",
  },
  shipped: {
    label: "Projects",
    unitLabel: "projects completed",
    subtitlePrefix: "Projects shipped over the last",
    primaryColor: "var(--color-amber-500)",
    dotClass: "bg-amber-500",
    drillLabel: "Projects Completed",
    compareKey: null,
    compareLabel: null,
  },
};

const SPECIAL_AREA_LABELS = {
  ai: "AI",
  api: "API",
  ui: "UI",
  ux: "UX",
  qa: "QA",
  devops: "DevOps",
  ios: "iOS",
  sql: "SQL",
};

function formatAreaLabel(raw = "") {
  const key = String(raw || "").trim().toLowerCase();
  if (!key) return "General";
  if (SPECIAL_AREA_LABELS[key]) return SPECIAL_AREA_LABELS[key];
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export function formatDurationHours(hours) {
  const h = Number(hours) || 0;
  if (h >= 48) return `${(h / 24).toFixed(1)}d`;
  return `${Math.round(h * 10) / 10}h`;
}

/**
 * Row 2 Left: Work Activity Over Time — smooth Area + dashed comparison Line
 * with hover-reactive headline, click-to-inspect bucket drilldown, and a toggle
 * between curve and bar views.
 */
export function WorkVelocityPanel({
  velocityData = [],
  velocityMetric = "completed",
  onMetricChange,
  timeRange = "30 days",
  velocityTitleStat = 0,
  periodDeltaPct = 0,
  priorCompletedIssues = 0,
  selectedBucket = null,
  onSelectBucket,
  drilldownData = { loading: false, tasks: [], projects: [] },
  drilldownView = "tasks",
  onDrilldownViewChange,
  onOpenTask,
  onOpenProject,
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [chartMode, setChartMode] = useState("curve");
  const meta = METRIC_META[velocityMetric] || METRIC_META.completed;
  const gradientId = `analytics-area-${velocityMetric}`;

  const hovering = hoveredIdx !== null && hoveredIdx < velocityData.length;
  const hoveredBucket = hovering ? velocityData[hoveredIdx] : null;
  const headlineValue = hoveredBucket
    ? Number(hoveredBucket[velocityMetric]) || 0
    : Number(velocityTitleStat) || 0;
  const displayedStat = useCountUp(headlineValue);

  const bucketProjects =
    selectedBucket?.details?.[velocityMetric] || drilldownData.projects || [];
  const liveTasks = drilldownData.tasks || [];
  const hasChange =
    priorCompletedIssues > 0 ||
    (velocityMetric === "completed" && velocityTitleStat > 0 && periodDeltaPct !== 0);

  const peakBucket = useMemo(() => {
    if (!velocityData.length) return null;
    return velocityData.reduce((best, cur) =>
      (Number(cur[velocityMetric]) || 0) > (Number(best[velocityMetric]) || 0)
        ? cur
        : best,
    );
  }, [velocityData, velocityMetric]);

  const activeCount = velocityData.reduce(
    (sum, item) => sum + (Number(item[velocityMetric]) || 0),
    0,
  );
  const compareCount = meta.compareKey
    ? velocityData.reduce((sum, item) => sum + (Number(item[meta.compareKey]) || 0), 0)
    : 0;

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex flex-col gap-2.5 px-2 pt-2 pb-1">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-body-medium text-text-secondary">
              {hoveredBucket
                ? `Work activity · ${hoveredBucket.rangeLabel || hoveredBucket.date}`
                : `Work activity · ${timeRange}`}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <p
                key={`${velocityMetric}-${hoveredIdx ?? "total"}`}
                className="animate-number-fade text-title-1-medium whitespace-nowrap text-text-primary tabular-nums"
              >
                {displayedStat.toLocaleString("en-US")}
              </p>
              {!hoveredBucket && velocityMetric === "completed" && hasChange ? (
                <Chip
                  variant="bold"
                  color={periodDeltaPct >= 0 ? "lime" : "rose"}
                  title={
                    priorCompletedIssues > 0
                      ? `${velocityTitleStat} tasks finished vs ${priorCompletedIssues} in previous ${timeRange}`
                      : undefined
                  }
                >
                  {priorCompletedIssues > 0
                    ? `${Math.abs(periodDeltaPct)}% vs prev ${timeRange.replace(" days", "d")}`
                    : `${velocityTitleStat} (${priorCompletedIssues} prior)`}
                </Chip>
              ) : (
                <Chip variant="bold" color="neutral">
                  {meta.unitLabel}
                </Chip>
              )}
            </div>
            <p className="truncate text-body-2-medium text-text-tertiary tabular-nums">
              {meta.compareKey
                ? `${activeCount} ${meta.label.toLowerCase()} vs ${compareCount} ${meta.compareLabel.toLowerCase()}`
                : `${meta.subtitlePrefix} ${timeRange}`}
              {peakBucket && (Number(peakBucket[velocityMetric]) || 0) > 0
                ? ` · Peak ${peakBucket.date} (${peakBucket[velocityMetric]})`
                : ""}
            </p>
          </div>

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
            <SegmentedControl
              aria-label="Velocity metric"
              selectedKeys={[velocityMetric]}
              onSelectionChange={(keys) => {
                const next = Array.from(keys)[0];
                if (next && next !== velocityMetric) {
                  playUiSound("select");
                  onMetricChange(String(next));
                }
              }}
            >
              {["completed", "created", "shipped"].map((id) => {
                const tab = METRIC_META[id];
                const isActive = velocityMetric === id;
                return (
                  <SegmentedControlItem key={id} id={id} className="gap-1.5 px-2.5">
                    <span
                      className={cx(
                        "size-1.5 shrink-0 rounded-full",
                        isActive ? tab.dotClass : "bg-foreground-icon-quaternary",
                      )}
                      aria-hidden
                    />
                    <span>{tab.label}</span>
                  </SegmentedControlItem>
                );
              })}
            </SegmentedControl>

            <SegmentedControl
              aria-label="Chart style"
              selectedKeys={[chartMode]}
              onSelectionChange={(keys) => {
                const next = Array.from(keys)[0];
                if (next) setChartMode(String(next));
              }}
            >
              <SegmentedControlItem id="curve" className="px-2 text-caption-1-medium">
                Curve
              </SegmentedControlItem>
              <SegmentedControlItem id="bars" className="px-2 text-caption-1-medium">
                Bars
              </SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>
      </div>

      {/* Inner Chart Tile */}
      <div className={cx(BOARD_INNER_TILE, "flex flex-1 flex-col gap-2 px-3 pt-4 pb-3")}>
        <div className="h-[232px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === "curve" ? (
              <ComposedChart
                data={velocityData}
                margin={{ top: 6, right: 10, left: -16, bottom: 0 }}
                onMouseMove={(state) => {
                  const idx = Number(state?.activeTooltipIndex);
                  if (state?.isTooltipActive && Number.isFinite(idx)) setHoveredIdx(idx);
                }}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={(state) => {
                  if (state?.activePayload?.[0]?.payload?.date) {
                    onSelectBucket(state.activePayload[0].payload.date);
                  } else if (state?.activeLabel) {
                    onSelectBucket(state.activeLabel);
                  }
                }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={meta.primaryColor} stopOpacity={0.28} />
                    <stop offset="100%" stopColor={meta.primaryColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="date"
                  tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  interval="preserveStartEnd"
                  minTickGap={28}
                />
                <YAxis
                  width={40}
                  allowDecimals={false}
                  tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, (dataMax) => Math.max(4, Math.ceil((dataMax || 0) * 1.15))]}
                />
                <Tooltip
                  cursor={{
                    stroke: "var(--color-chart-cursor)",
                    strokeWidth: 1,
                    strokeDasharray: "4 4",
                  }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload;
                    const val = item[velocityMetric] ?? 0;
                    const cmpVal = meta.compareKey ? item[meta.compareKey] ?? 0 : null;
                    const isSelected = selectedBucket?.date === item.date;
                    return (
                      <div className="min-w-[162px] rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 shadow-md">
                        <p className="border-b border-separator-border pb-1.5 text-caption-1-medium text-text-secondary">
                          {item.rangeLabel || item.date}
                        </p>
                        <div className="flex flex-col gap-1 pt-1.5">
                          <div className="flex items-center justify-between gap-4 text-body-2-medium">
                            <span className="flex items-center gap-1.5 text-text-secondary">
                              <span className={cx("size-2 rounded-full", meta.dotClass)} aria-hidden />
                              {meta.label}
                            </span>
                            <span className="text-text-primary tabular-nums">{val}</span>
                          </div>
                          {meta.compareKey && (
                            <div className="flex items-center justify-between gap-4 text-body-2-medium">
                              <span className="flex items-center gap-1.5 text-text-secondary">
                                <span className="size-2 rounded-full bg-chart-neutral" aria-hidden />
                                {meta.compareLabel}
                              </span>
                              <span className="text-text-primary tabular-nums">{cmpVal}</span>
                            </div>
                          )}
                        </div>
                        <p className="mt-1.5 text-caption-1-medium text-text-tertiary">
                          {isSelected ? "Selected · click to close" : "Click point to inspect tasks"}
                        </p>
                      </div>
                    );
                  }}
                />
                {meta.compareKey && (
                  <Line
                    type="monotone"
                    dataKey={meta.compareKey}
                    stroke="var(--color-chart-neutral)"
                    strokeWidth={2}
                    strokeDasharray="5 5"
                    dot={false}
                    activeDot={{
                      r: 3.5,
                      strokeWidth: 1.5,
                      stroke: "var(--color-background-inner-default)",
                      fill: "var(--color-chart-neutral)",
                    }}
                    isAnimationActive={false}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey={velocityMetric}
                  stroke="none"
                  fill={`url(#${gradientId})`}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey={velocityMetric}
                  stroke={meta.primaryColor}
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{
                    r: 4.5,
                    strokeWidth: 2,
                    stroke: "var(--color-background-inner-default)",
                    fill: meta.primaryColor,
                  }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            ) : (
              <BarChart
                data={velocityData}
                margin={{ top: 6, right: 10, left: -16, bottom: 0 }}
                barCategoryGap="26%"
                onMouseMove={(state) => {
                  const idx = Number(state?.activeTooltipIndex);
                  if (state?.isTooltipActive && Number.isFinite(idx)) setHoveredIdx(idx);
                }}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={(state) => {
                  if (state?.activePayload?.[0]?.payload?.date) {
                    onSelectBucket(state.activePayload[0].payload.date);
                  } else if (state?.activeLabel) {
                    onSelectBucket(state.activeLabel);
                  }
                }}
              >
                <XAxis
                  dataKey="date"
                  tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  interval="preserveStartEnd"
                  minTickGap={28}
                />
                <YAxis
                  width={40}
                  allowDecimals={false}
                  tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, (dataMax) => Math.max(4, Math.ceil((dataMax || 0) * 1.15))]}
                />
                <Tooltip
                  cursor={{ fill: "var(--color-chart-track)", opacity: 0.4 }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload;
                    const val = item[velocityMetric] ?? 0;
                    const isSelected = selectedBucket?.date === item.date;
                    return (
                      <div className="min-w-[152px] rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 shadow-md">
                        <p className="border-b border-separator-border pb-1.5 text-caption-1-medium text-text-secondary">
                          {item.rangeLabel || item.date}
                        </p>
                        <div className="flex items-center justify-between gap-4 pt-1.5 text-body-2-medium">
                          <span className="flex items-center gap-1.5 text-text-secondary">
                            <span className={cx("size-2 rounded-full", meta.dotClass)} aria-hidden />
                            {meta.unitLabel}
                          </span>
                          <span className="text-text-primary tabular-nums">{val}</span>
                        </div>
                        <p className="mt-1 text-caption-1-medium text-text-tertiary">
                          {isSelected ? "Selected · click to close" : "Click bar to inspect"}
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey={velocityMetric}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={40}
                  isAnimationActive={false}
                >
                  {velocityData.map((entry, index) => {
                    const isSelected = selectedBucket?.date === entry.date;
                    const isHovered = hoveredIdx === index;
                    const dimmed =
                      (selectedBucket && !isSelected) ||
                      (!selectedBucket && hoveredIdx !== null && !isHovered);
                    return (
                      <Cell
                        key={`cell-${index}`}
                        fill={meta.primaryColor}
                        opacity={dimmed ? 0.3 : 1}
                        className="cursor-pointer transition-opacity duration-150"
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-separator-border pt-2 text-caption-1-medium text-text-tertiary">
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex shrink-0 items-center gap-1.5">
              <span className={cx("size-2 rounded-full", meta.dotClass)} aria-hidden />
              <span className="text-text-secondary">{meta.label}</span>
            </span>
            {chartMode === "curve" && meta.compareKey && (
              <span className="inline-flex shrink-0 items-center gap-1.5">
                <span className="size-2 rounded-full bg-chart-neutral" aria-hidden />
                <span>{meta.compareLabel} (dashed)</span>
              </span>
            )}
            <span className="hidden truncate sm:inline">
              · {selectedBucket ? `Viewing ${selectedBucket.rangeLabel || selectedBucket.date}` : "Click any period to drill down"}
            </span>
          </div>
          {selectedBucket && (
            <button
              type="button"
              onClick={() => onSelectBucket(null)}
              className="shrink-0 cursor-pointer text-caption-1-semibold text-accent-500 hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        {/* Interactive Bucket Drilldown */}
        <AnimatePresence>
          {selectedBucket && (
            <motion.div
              key={`drilldown-${selectedBucket.date}-${velocityMetric}`}
              initial={{ opacity: 0, height: 0, y: -4 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0, y: -4 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="flex flex-col gap-2.5 border-t border-separator-border pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Chip variant="caption" color="neutral">
                      {selectedBucket.rangeLabel || selectedBucket.date}
                    </Chip>
                    <span className="truncate text-body-medium text-text-primary">
                      {selectedBucket[velocityMetric] ?? 0} {meta.drillLabel}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {velocityMetric !== "shipped" && (
                      <SegmentedControl
                        aria-label="Drilldown breakdown"
                        selectedKeys={[drilldownView]}
                        onSelectionChange={(keys) => {
                          const next = Array.from(keys)[0];
                          if (next && next !== drilldownView) {
                            playUiSound("select");
                            onDrilldownViewChange(String(next));
                          }
                        }}
                      >
                        <SegmentedControlItem id="tasks" className="text-caption-1-medium">
                          Tasks ({liveTasks.length})
                        </SegmentedControlItem>
                        <SegmentedControlItem id="projects" className="text-caption-1-medium">
                          Projects ({bucketProjects.length})
                        </SegmentedControlItem>
                      </SegmentedControl>
                    )}

                    <Button
                      variant="secondary"
                      size="small"
                      iconOnly
                      leadingIcon={RiCloseLine}
                      aria-label="Close bar details"
                      onClick={() => onSelectBucket(null)}
                    />
                  </div>
                </div>

                <div className="flex max-h-56 flex-col divide-y divide-separator-border overflow-y-auto scrollbar-hide">
                  {velocityMetric !== "shipped" && drilldownView === "tasks" ? (
                    drilldownData.loading ? (
                      <div className="py-5 text-center text-body-2-medium text-text-tertiary">
                        Loading tasks for this date range...
                      </div>
                    ) : liveTasks.length === 0 ? (
                      <div className="py-4 text-body-2-medium text-text-tertiary">
                        No tasks recorded in this date range.
                      </div>
                    ) : (
                      liveTasks.map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => onOpenTask(task.id)}
                          className="group flex w-full cursor-pointer items-center justify-between gap-3 px-2 py-2.5 text-left transition-colors hover:bg-background-primary-hover"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0">
                              {getPriorityIcon(task.priority || "No priority")}
                            </span>
                            <span className="shrink-0">
                              {getStatusIcon(task.status || "Todo")}
                            </span>
                            <span className="shrink-0 font-mono text-caption-1-medium text-text-tertiary">
                              {task.taskIdentifier}
                            </span>
                            <span className="truncate text-body-medium text-text-primary">
                              {task.title}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {task.projectName && (
                              <Chip
                                variant="caption"
                                color="soft"
                                className="hidden max-w-[200px] min-w-0 overflow-hidden py-0.5 sm:inline-flex"
                              >
                                <span className="truncate">{task.projectName}</span>
                              </Chip>
                            )}
                            <RiArrowRightUpLine className="size-4 text-foreground-icon-tertiary transition-colors group-hover:text-foreground-icon-primary" />
                          </div>
                        </button>
                      ))
                    )
                  ) : bucketProjects.length === 0 ? (
                    <div className="py-4 text-body-2-medium text-text-tertiary">
                      No projects recorded in this interval.
                    </div>
                  ) : (
                    bucketProjects.map((proj) => (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="group flex w-full cursor-pointer items-center justify-between gap-3 px-2 py-2.5 text-left transition-colors hover:bg-background-primary-hover"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0">
                            {getHealthIcon(proj.health || "On Track")}
                          </span>
                          <span className="shrink-0 font-mono text-caption-1-medium text-text-tertiary">
                            {proj.identifier || `PRJ-${proj.id}`}
                          </span>
                          <span className="truncate text-body-medium text-text-primary">
                            {proj.name}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2.5">
                          {velocityMetric !== "shipped" && proj.count > 0 && (
                            <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                              {proj.count} {proj.count === 1 ? "task" : "tasks"}
                            </span>
                          )}
                          <span className="w-8 text-right font-mono text-caption-1-medium text-text-secondary tabular-nums">
                            {proj.progress || 0}%
                          </span>
                          <RiArrowRightUpLine className="size-4 text-foreground-icon-tertiary transition-colors group-hover:text-foreground-icon-primary" />
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

const PRIORITY_COLOR_MAP = {
  urgent: "var(--color-rose-500)",
  high: "var(--color-orange-500)",
  medium: "var(--color-amber-500)",
  low: "var(--color-emerald-500)",
};

/**
 * Row 2 Right: Completion Speed by Priority — vertical bar chart with a dashed
 * Average reference line, hover-reactive headline, and seamless 3-up strip.
 */
export function CycleTimeBreakdownPanel({ cycleTime = {} }) {
  const [hoveredKey, setHoveredKey] = useState(null);
  const rows = cycleTime.byPriority || [];
  const avg = Number(cycleTime.avgHours) || 0;
  const maxHours = Math.max(1, avg, ...rows.map((r) => Number(r.avgHours) || 0));

  const fastestRow = useMemo(() => {
    const withData = rows.filter((r) => Number(r.count) > 0 && Number(r.avgHours) > 0);
    if (!withData.length) return null;
    return withData.reduce((best, r) =>
      Number(r.avgHours) < Number(best.avgHours) ? r : best,
    );
  }, [rows]);

  const activeRow = rows.find((r) => r.key === hoveredKey) || null;
  const headlineHrs = activeRow ? activeRow.avgHours : avg;

  const chartData = useMemo(
    () =>
      rows.map((r) => ({
        ...r,
        hrs: Number(r.avgHours) || 0,
        color: PRIORITY_COLOR_MAP[r.key] || "var(--color-accent-500)",
      })),
    [rows],
  );

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex flex-col gap-0.5 px-2 pt-2 pb-1">
        <p className="text-body-medium text-text-secondary">
          {activeRow ? `Completion speed · ${activeRow.label}` : "Completion speed"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <p
            key={activeRow?.key ?? "all"}
            className="animate-number-fade text-title-1-medium whitespace-nowrap text-text-primary tabular-nums"
          >
            {formatDurationHours(headlineHrs)}
          </p>
          <Chip variant="bold" color="neutral">
            {activeRow ? `${activeRow.count} tasks` : "avg to Done"}
          </Chip>
        </div>
        <p className="truncate text-body-2-medium text-text-tertiary tabular-nums">
          {fastestRow
            ? `Fastest: ${fastestRow.label} (${formatDurationHours(fastestRow.avgHours)})`
            : `Across ${cycleTime.doneCount || 0} completed tasks`}
        </p>
      </div>

      {/* Inner concentric radial arc rings (Activity rings style) */}
      <div className={cx(BOARD_INNER_TILE, "flex min-h-[208px] flex-1 flex-col items-center justify-center gap-3 p-4")}>
        {(() => {
          const ringMax = Math.max(1, maxHours * 1.15);
          const radialData = [...chartData]
            .reverse()
            .map((entry) => ({
              ...entry,
              fill: entry.color,
              value: entry.count > 0 ? entry.hrs : 0,
            }));

          return (
            <>
              <div className="relative h-[168px] w-[168px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <RadialBarChart
                    cx="50%"
                    cy="50%"
                    innerRadius="42%"
                    outerRadius="96%"
                    barSize={9}
                    data={radialData}
                    startAngle={90}
                    endAngle={-270}
                  >
                    <PolarAngleAxis
                      type="number"
                      domain={[0, ringMax]}
                      angleAxisId={0}
                      tick={false}
                    />
                    <RadialBar
                      background={{ fill: "var(--color-border-button-default)" }}
                      dataKey="value"
                      cornerRadius={8}
                      isAnimationActive={false}
                      onMouseEnter={(entry) => {
                        if (entry?.key) setHoveredKey(entry.key);
                      }}
                      onMouseLeave={() => setHoveredKey(null)}
                    />
                  </RadialBarChart>
                </ResponsiveContainer>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span
                    key={activeRow?.key ?? "avg"}
                    className="animate-number-fade text-headline-medium text-text-primary tabular-nums"
                  >
                    {formatDurationHours(headlineHrs)}
                  </span>
                  <span className="text-[10px] text-text-tertiary">
                    {activeRow ? activeRow.label : "avg"}
                  </span>
                </div>
              </div>

              {/* Compact legend row */}
              <div className="grid w-full grid-cols-2 gap-x-3 gap-y-1.5">
                {chartData.map((entry) => {
                  const isDimmed = hoveredKey !== null && hoveredKey !== entry.key;
                  return (
                    <div
                      key={entry.key}
                      onMouseEnter={() => setHoveredKey(entry.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      className={cx(
                        "flex cursor-default items-center justify-between gap-2 rounded-lg px-2 py-1 text-caption-1-medium transition-opacity duration-150 hover:bg-background-primary-hover",
                        isDimmed && "opacity-35",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: entry.color }}
                          aria-hidden
                        />
                        <span className="truncate text-text-primary">{entry.label}</span>
                      </span>
                      <span className="shrink-0 font-mono text-text-secondary tabular-nums">
                        {entry.count > 0 ? formatDurationHours(entry.hrs) : "—"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          );
        })()}
      </div>

      {/* Seamless 3-up metric strip */}
      <div className="grid grid-cols-3 gap-px overflow-hidden rounded-2lg bg-separator-border shadow-card">
        <div className="flex flex-col gap-0.5 bg-background-inner-default px-3 py-2.5">
          <ActionTooltip label="Half of finished tasks completed in less than this time">
            <span className="inline-flex cursor-help items-center gap-1 text-caption-1-medium text-text-tertiary">
              <span>Typical</span>
              <Info size={10} className="text-foreground-icon-quaternary" />
            </span>
          </ActionTooltip>
          <span className="text-headline-medium text-text-primary tabular-nums">
            {formatDurationHours(cycleTime.medianHours)}
          </span>
        </div>

        <div className="flex flex-col gap-0.5 bg-background-inner-default px-3 py-2.5">
          <span className="text-caption-1-medium text-text-tertiary">Average</span>
          <span className="text-headline-medium text-text-primary tabular-nums">
            {formatDurationHours(cycleTime.avgHours)}
          </span>
        </div>

        <div className="flex flex-col items-end gap-0.5 bg-background-inner-default px-3 py-2.5 text-right">
          <ActionTooltip label="90% of finished tasks completed within this time">
            <span className="inline-flex cursor-help items-center justify-end gap-1 text-caption-1-medium text-text-tertiary">
              <span>90% within</span>
              <Info size={10} className="text-foreground-icon-quaternary" />
            </span>
          </ActionTooltip>
          <span className="text-headline-medium text-amber-500 tabular-nums">
            {formatDurationHours(cycleTime.p90Hours)}
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * Row 3 Left: Open Issues by Age — 4-up age cohort strip paired with a clean
 * hairline-divided stage list (no horizontal bars). Clicking any stage filters
 * the Issues page to that status.
 */
export function QueueAgingMatrixPanel({ aging = {}, onOpenIssues }) {
  const [hoveredStage, setHoveredStage] = useState(null);
  const rows = aging.byStage || [];
  const totals = aging.buckets || { d3: 0, d7: 0, d14: 0, d14p: 0, total: 0 };
  const over14Pct =
    totals.total > 0 ? Math.round((totals.d14p / totals.total) * 100) : 0;

  const cohorts = [
    { key: "d3", label: "< 3 days", dotClass: "bg-emerald-500", textClass: "text-text-primary" },
    { key: "d7", label: "3–7 days", dotClass: "bg-blue-500", textClass: "text-text-primary" },
    { key: "d14", label: "7–14 days", dotClass: "bg-amber-500", textClass: "text-text-primary" },
    { key: "d14p", label: "> 14 days", dotClass: "bg-rose-500", textClass: totals.d14p > 0 ? "text-rose-500" : "text-text-primary" },
  ];

  const activeRow = rows.find((r) => r.status === hoveredStage) || null;

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-2 pt-2 pb-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body-medium text-text-secondary">
            {activeRow ? `Issue age · ${activeRow.status}` : "Open issues by age"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-title-1-medium whitespace-nowrap text-text-primary tabular-nums">
              {(activeRow ? activeRow.d14p : totals.d14p).toLocaleString("en-US")}
            </p>
            <Chip variant="bold" color={totals.d14p > 0 ? "rose" : "lime"}>
              {activeRow
                ? `avg ${activeRow.avgAgeDays}d wait`
                : `${over14Pct}% over 14d`}
            </Chip>
          </div>
          <p className="truncate text-body-2-medium text-text-tertiary tabular-nums">
            {totals.d14p === totals.total && totals.total > 0
              ? "All open issues have waited over 14 days — click a stage to filter Issues"
              : `${totals.total} open issues — click any stage to filter Issues`}
          </p>
        </div>
      </div>

      {/* Seamless 4-up cohort summary strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2lg bg-separator-border shadow-card sm:grid-cols-4">
        {cohorts.map((cohort) => {
          const val = activeRow ? activeRow[cohort.key] || 0 : totals[cohort.key] || 0;
          return (
            <div
              key={cohort.key}
              className="flex flex-col gap-1 bg-background-inner-default px-3 py-2.5"
            >
              <span className="flex items-center gap-1.5 text-caption-1-medium text-text-tertiary">
                <span className={cx("size-1.5 rounded-full", cohort.dotClass)} aria-hidden />
                {cohort.label}
              </span>
              <span className={cx("text-headline-medium tabular-nums", cohort.textClass)}>
                {val}
              </span>
            </div>
          );
        })}
      </div>

      {/* Clean hairline stage list */}
      <div className={cx(BOARD_INNER_TILE, "flex flex-1 flex-col overflow-hidden")}>
        {rows.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-10 text-body-regular text-text-tertiary">
            No open issues right now.
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-separator-border">
            {rows.map((row) => {
              const rowTotal = Math.max(0, Number(row.total) || 0);
              const isDimmed = hoveredStage !== null && hoveredStage !== row.status;

              return (
                <button
                  key={row.status}
                  type="button"
                  onMouseEnter={() => setHoveredStage(row.status)}
                  onMouseLeave={() => setHoveredStage(null)}
                  onClick={() => onOpenIssues?.(row.status)}
                  className={cx(
                    "group flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left transition-all duration-150 hover:bg-background-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring",
                    isDimmed && "opacity-50",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0">{getStatusIcon(row.status)}</span>
                    <div className="min-w-0">
                      <p className="truncate text-body-medium text-text-primary">
                        {row.status}
                      </p>
                      <p className="text-caption-1-medium text-text-tertiary tabular-nums">
                        avg wait {row.avgAgeDays}d
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
                    <span className="text-body-medium text-text-primary">{rowTotal}</span>
                    <Chip
                      variant="caption"
                      color={row.d14p > 0 ? "rose" : "lime"}
                      className="py-0.5"
                    >
                      {row.d14p > 0 ? `${row.d14p} stale` : "fresh"}
                    </Chip>
                    <RiArrowRightUpLine className="size-4 text-foreground-icon-tertiary transition-colors group-hover:text-foreground-icon-primary" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

const EFFORT_PAGE_SIZE = 5;

/**
 * Row 3 Right: Time Logged vs Estimated — clean BoardUI comparison table
 * (no clunky paired bars or truncated labels) comparing Planned vs Logged
 * hours across all Labels and Projects with pagination.
 */
export function DomainEffortPanel({ effort = {} }) {
  const [scope, setScope] = useState("domain");
  const [page, setPage] = useState(0);
  const domains = effort.byDomain || [];
  const projects = effort.byProject || [];

  const allItems = useMemo(() => {
    if (scope === "project") {
      return projects.map((p) => ({
        key: `proj-${p.id}`,
        label: p.name,
        meta: p.identifier || `PRJ-${p.id}`,
        estimatedHours: Number(p.estimatedHours) || 0,
        actualHours: Number(p.actualHours) || 0,
      }));
    }
    return domains.map((d) => ({
      key: `dom-${d.domain}`,
      label: formatAreaLabel(d.domain),
      meta: `${d.doneTasks}/${d.totalTasks} done`,
      estimatedHours: Number(d.estimatedHours) || 0,
      actualHours: Number(d.actualHours) || 0,
    }));
  }, [scope, domains, projects]);

  const totalPages = Math.max(1, Math.ceil(allItems.length / EFFORT_PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const items = allItems.slice(
    safePage * EFFORT_PAGE_SIZE,
    (safePage + 1) * EFFORT_PAGE_SIZE,
  );

  const overallOver = (effort.totalActualHours || 0) > (effort.totalEstimatedHours || 0);

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-2 pt-2 pb-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body-medium text-text-secondary">
            Time logged vs estimated
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-title-1-medium whitespace-nowrap text-text-primary tabular-nums">
              {effort.totalActualHours || 0}h
            </p>
            <Chip variant="bold" color={overallOver ? "rose" : "lime"}>
              {effort.accuracyPct ?? 100}% accurate
            </Chip>
          </div>
          <p className="text-body-2-medium text-text-tertiary tabular-nums">
            {effort.totalEstimatedHours || 0}h planned · {effort.overrunCount || 0} tasks over estimate
          </p>
        </div>

        <SegmentedControl
          aria-label="Effort breakdown scope"
          selectedKeys={[scope]}
          onSelectionChange={(keys) => {
            const next = Array.from(keys)[0];
            if (next) {
              setScope(String(next));
              setPage(0);
            }
          }}
        >
          <SegmentedControlItem id="domain" className="px-2.5 text-caption-1-medium">
            Labels ({domains.length})
          </SegmentedControlItem>
          <SegmentedControlItem id="project" className="px-2.5 text-caption-1-medium">
            Projects ({projects.length})
          </SegmentedControlItem>
        </SegmentedControl>
      </div>

      {/* Clean hairline comparison table */}
      <div className={cx(BOARD_INNER_TILE, "flex flex-1 flex-col overflow-hidden")}>
        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center py-10 text-body-regular text-text-tertiary">
            No time estimates or logged hours recorded yet.
          </div>
        ) : (
          <div className="flex flex-col">
            <div className="grid grid-cols-12 items-center gap-2 border-b border-separator-border px-3.5 py-2 text-caption-1-medium text-text-tertiary">
              <div className="col-span-5">{scope === "project" ? "Project" : "Label"}</div>
              <div className="col-span-2 text-right">Planned</div>
              <div className="col-span-2 text-right">Logged</div>
              <div className="col-span-3 text-right">Variance</div>
            </div>

            <div className="flex flex-col divide-y divide-separator-border">
              {items.map((item) => {
                const over = item.actualHours > item.estimatedHours;
                const delta =
                  Math.round((item.actualHours - item.estimatedHours) * 10) / 10;
                const badgeText =
                  delta === 0 ? "On plan" : `${Math.abs(delta)}h ${over ? "over" : "under"}`;

                return (
                  <div
                    key={item.key}
                    className="grid grid-cols-12 items-center gap-2 px-3.5 py-2.5 transition-colors hover:bg-background-primary-hover"
                  >
                    <div className="col-span-5 min-w-0">
                      <p className="truncate text-body-medium text-text-primary">
                        {item.label}
                      </p>
                      <p className="truncate text-caption-1-medium text-text-tertiary tabular-nums">
                        {item.meta}
                      </p>
                    </div>
                    <div className="col-span-2 text-right font-mono text-caption-1-medium text-text-tertiary tabular-nums">
                      {item.estimatedHours}h
                    </div>
                    <div className="col-span-2 text-right font-mono text-body-2-medium text-text-primary tabular-nums">
                      {item.actualHours}h
                    </div>
                    <div className="col-span-3 flex justify-end">
                      <Chip
                        variant="caption"
                        color={delta === 0 ? "neutral" : over ? "rose" : "lime"}
                        className="py-0.5 tabular-nums"
                      >
                        {badgeText}
                      </Chip>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="px-1 pt-0.5 pb-0.5">
          <Pagination
            page={safePage + 1}
            totalPages={totalPages}
            siblingCount={0}
            onChange={(nextPage) => setPage(nextPage - 1)}
            aria-label="Effort breakdown pagination"
          />
        </div>
      )}
    </section>
  );
}

const BLOCKERS_PAGE_SIZE = 6;

/**
 * Row 4 Left: Unfinished tasks actively blocking other open tasks with
 * High/Urgent filter toggle and pagination across all active blockers.
 */
export function BlockerChainsPanel({ blockers = {}, onOpenTask }) {
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(0);
  const allItems = blockers.topBlockers || [];
  const filteredItems = useMemo(() => {
    if (filter === "priority") {
      return allItems.filter((item) =>
        /urgent|high/i.test(String(item.blockerPriority || "")),
      );
    }
    return allItems;
  }, [allItems, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / BLOCKERS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const items = filteredItems.slice(
    safePage * BLOCKERS_PAGE_SIZE,
    (safePage + 1) * BLOCKERS_PAGE_SIZE,
  );
  const blockedCount = blockers.blockedTaskCount || 0;
  const urgentHighCount = allItems.filter((item) =>
    /urgent|high/i.test(String(item.blockerPriority || "")),
  ).length;

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 px-2 pt-2 pb-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body-medium text-text-secondary">
            Tasks blocking other work
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-title-1-medium whitespace-nowrap text-text-primary tabular-nums">
              {blockedCount.toLocaleString("en-US")}
            </p>
            <Chip variant="bold" color={blockedCount > 0 ? "yellow" : "lime"}>
              {blockedCount > 0 ? "waiting" : "clear"}
            </Chip>
          </div>
          <p className="text-body-2-medium text-text-tertiary tabular-nums">
            {filter === "priority"
              ? `${filteredItems.length} Urgent/High of ${allItems.length} active blockers`
              : `${blockers.unresolvedBlockerCount || 0} active blockers across ${blockers.dependencyCount || 0} links`}
          </p>
        </div>

        <SegmentedControl
          aria-label="Filter blocking tasks"
          selectedKeys={[filter]}
          onSelectionChange={(keys) => {
            const next = Array.from(keys)[0];
            if (next) {
              setFilter(String(next));
              setPage(0);
            }
          }}
        >
          <SegmentedControlItem id="all" className="px-2.5 text-caption-1-medium">
            All ({allItems.length})
          </SegmentedControlItem>
          <SegmentedControlItem id="priority" className="px-2.5 text-caption-1-medium">
            Urgent/High ({urgentHighCount})
          </SegmentedControlItem>
        </SegmentedControl>
      </div>

      {/* Inner list tile */}
      <div className={cx(BOARD_INNER_TILE, "flex flex-1 flex-col overflow-hidden")}>
        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-4 py-10 text-center text-body-regular text-text-tertiary">
            {filter === "priority"
              ? "No Urgent or High priority blockers right now."
              : "No unfinished blockers holding up tasks right now."}
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-separator-border">
            {items.map((item) => (
              <button
                key={item.blockerId}
                type="button"
                onClick={() => onOpenTask(item.blockerId)}
                className="group flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-background-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="shrink-0">
                    {getPriorityIcon(item.blockerPriority || "No priority")}
                  </span>
                  <span className="shrink-0">
                    {getStatusIcon(item.blockerStatus || "Todo")}
                  </span>
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="shrink-0 font-mono text-caption-1-medium text-text-tertiary">
                        {item.blockerIdentifier}
                      </span>
                      <span className="truncate text-body-medium text-text-primary">
                        {item.blockerTitle}
                      </span>
                    </div>
                    <p className="truncate text-caption-1-medium text-text-tertiary">
                      {item.projectName}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Chip variant="caption" color="yellow" className="py-0.5 tabular-nums">
                    Blocks {item.blockedCount}
                  </Chip>
                  <RiArrowRightUpLine className="size-4 text-foreground-icon-tertiary transition-colors group-hover:text-foreground-icon-primary" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="px-1 pt-0.5 pb-0.5">
          <Pagination
            page={safePage + 1}
            totalPages={totalPages}
            siblingCount={0}
            onChange={(nextPage) => setPage(nextPage - 1)}
            aria-label="Blocking tasks pagination"
          />
        </div>
      )}
    </section>
  );
}

const VARIANCE_PAGE_SIZE = 6;

/**
 * Row 4 Right: Project Hours & Overdue Work with Over Plan filter, overrun
 * progress bar per row, and pagination across all workspace projects.
 */
export function ProjectVariancePanel({ projects = [], onOpenProject }) {
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(0);
  const overrunProjects = projects.filter(
    (p) => (p.actualHours || 0) > (p.estimatedHours || 0),
  ).length;

  const filteredProjects = useMemo(() => {
    return filter === "over"
      ? projects.filter((p) => (p.actualHours || 0) > (p.estimatedHours || 0))
      : projects;
  }, [projects, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / VARIANCE_PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleProjects = filteredProjects.slice(
    safePage * VARIANCE_PAGE_SIZE,
    (safePage + 1) * VARIANCE_PAGE_SIZE,
  );

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 px-2 pt-2 pb-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body-medium text-text-secondary">
            Project hours & overdue work
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-title-1-medium whitespace-nowrap text-text-primary tabular-nums">
              {overrunProjects.toLocaleString("en-US")}
            </p>
            <Chip variant="bold" color={overrunProjects > 0 ? "rose" : "lime"}>
              {overrunProjects > 0 ? "over plan" : "on plan"}
            </Chip>
          </div>
          <p className="text-body-2-medium text-text-tertiary tabular-nums">
            Sorted by most extra hours logged
          </p>
        </div>

        <SegmentedControl
          aria-label="Filter projects by budget variance"
          selectedKeys={[filter]}
          onSelectionChange={(keys) => {
            const next = Array.from(keys)[0];
            if (next) {
              setFilter(String(next));
              setPage(0);
            }
          }}
        >
          <SegmentedControlItem id="all" className="px-2.5 text-caption-1-medium">
            All ({projects.length})
          </SegmentedControlItem>
          <SegmentedControlItem id="over" className="px-2.5 text-caption-1-medium">
            Over plan ({overrunProjects})
          </SegmentedControlItem>
        </SegmentedControl>
      </div>

      {/* Inner list tile */}
      <div className={cx(BOARD_INNER_TILE, "flex flex-1 flex-col overflow-hidden")}>
        {visibleProjects.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-4 py-10 text-center text-body-regular text-text-tertiary">
            {filter === "over"
              ? "Every project is within its planned hours."
              : "No projects in this view yet."}
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-separator-border">
            {visibleProjects.map((proj) => {
              const delta =
                Math.round(((proj.actualHours || 0) - (proj.estimatedHours || 0)) * 10) / 10;
              const over = delta > 0;
              const badgeText =
                delta === 0 ? "On plan" : `${Math.abs(delta)}h ${over ? "over" : "under"}`;

              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onOpenProject(proj.id)}
                  className="group flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-background-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0">
                      {getHealthIcon(proj.health || "On Track")}
                    </span>
                    <div className="min-w-0">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="shrink-0 font-mono text-caption-1-medium text-text-tertiary">
                          {proj.identifier || `PRJ-${proj.id}`}
                        </span>
                        <span className="truncate text-body-medium text-text-primary">
                          {proj.name}
                        </span>
                      </div>
                      <p className="truncate text-caption-1-medium text-text-tertiary tabular-nums">
                        {proj.actualHours}h logged · {proj.estimatedHours}h planned
                        {(proj.overdueTasks > 0 || proj.overdueMilestones > 0) && (
                          <span className="text-rose-500">
                            {" "}
                            · {proj.overdueTasks} due
                            {proj.overdueMilestones > 0
                              ? `, ${proj.overdueMilestones} M/S`
                              : ""}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Chip
                      variant="caption"
                      color={over ? "rose" : "lime"}
                      className="py-0.5 tabular-nums"
                    >
                      {badgeText}
                    </Chip>
                    <RiArrowRightUpLine className="size-4 text-foreground-icon-tertiary transition-colors group-hover:text-foreground-icon-primary" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="px-1 pt-0.5 pb-0.5">
          <Pagination
            page={safePage + 1}
            totalPages={totalPages}
            siblingCount={0}
            onChange={(nextPage) => setPage(nextPage - 1)}
            aria-label="Project hours pagination"
          />
        </div>
      )}
    </section>
  );
}
