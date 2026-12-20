import { useId, useMemo, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RiArrowRightUpLine, RiSwapLine } from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Pagination } from "@/components/base/pagination/pagination";
import { ProgressTrack } from "@/components/base/progress/progress";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { useCountUp } from "@/hooks/use-count-up";
import { cx } from "@/utils/cx";

const HEALTH_STYLE_MAP = {
  on_track: {
    label: "On Track",
    dotClass: "bg-emerald-500",
    chipColor: "lime",
    trackTone: "text-emerald-500",
  },
  at_risk: {
    label: "At Risk",
    dotClass: "bg-amber-500",
    chipColor: "yellow",
    trackTone: "text-amber-500",
  },
  off_track: {
    label: "Off Track",
    dotClass: "bg-rose-500",
    chipColor: "rose",
    trackTone: "text-rose-500",
  },
  completed: {
    label: "Done",
    dotClass: "bg-blue-500",
    chipColor: "blue",
    trackTone: "text-blue-500",
  },
};

const BOARD_CARD_SHELL =
  "flex min-w-0 flex-col gap-2 rounded-2xl bg-background-secondary-default p-2 h-full";

const BOARD_INNER_TILE =
  "rounded-2lg bg-background-inner-default shadow-card";

function formatCycleHours(hours) {
  const num = Number(hours);
  if (!Number.isFinite(num) || num <= 0) return "—";
  if (num < 1) return "<1h";
  if (num < 48) return `${Math.round(num)}h`;
  return `${(num / 24).toFixed(1)}d`;
}

function normalizeKey(val, fallback) {
  if (!val) return fallback;
  return String(val).trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function ActiveLineDot({ cx: x, cy: y }) {
  if (x === undefined || y === undefined) return null;
  return (
    <g>
      <circle cx={x} cy={y} r={7} fill="var(--color-accent-500)" opacity={0.22} />
      <circle
        cx={x}
        cy={y}
        r={4}
        fill="var(--color-accent-500)"
        stroke="var(--color-background-inner-default)"
        strokeWidth={2}
      />
    </g>
  );
}

function VelocityTooltip({ active, payload, label, showCreated }) {
  if (!active || !payload?.length) return null;
  const completedPoint = payload.find((p) => p.dataKey === "completed");
  const createdPoint = payload.find((p) => p.dataKey === "created");

  return (
    <div className="min-w-[152px] rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 shadow-md">
      <p className="border-b border-separator-border pb-1.5 text-caption-1-medium text-text-secondary">
        {label}
      </p>
      <div className="flex flex-col gap-1 pt-1.5">
        <div className="flex items-center justify-between gap-4 text-body-2-medium">
          <span className="flex items-center gap-1.5 text-text-secondary">
            <span className="size-2 rounded-full bg-accent-500" aria-hidden />
            Completed
          </span>
          <span className="text-text-primary tabular-nums">
            {completedPoint?.value ?? 0}
          </span>
        </div>
        {showCreated && (
          <div className="flex items-center justify-between gap-4 text-body-2-medium">
            <span className="flex items-center gap-1.5 text-text-secondary">
              <span className="size-2 rounded-full bg-chart-neutral" aria-hidden />
              Created
            </span>
            <span className="text-text-primary tabular-nums">
              {createdPoint?.value ?? 0}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Row 2 Left: Delivery velocity card following BoardUI's RevenueChartCard
 * anatomy — nested inner tile, count-up headline swapping on hover, delta
 * Chip, clean dashed comparison line, and zero vertical gridline clutter.
 */
export function VelocityTrendCard({
  chartData = [],
  totalCompleted = 0,
  totalCreated = 0,
  timeRange = "30 days",
}) {
  const [showCompare, setShowCompare] = useState(true);
  const [activeIndex, setActiveIndex] = useState(null);
  const gradientId = useId();

  const series = useMemo(
    () =>
      chartData.map((pt) => ({
        label: pt.label || pt.axisLabel,
        completed: pt.values?.completed ?? 0,
        created: pt.values?.created ?? 0,
      })),
    [chartData],
  );

  const hovering = activeIndex !== null && activeIndex < series.length;
  const point = hovering ? series[activeIndex] : null;
  const headlineCompleted = point ? point.completed : totalCompleted;
  const headlineCreated = point ? point.created : totalCreated;
  const displayedCompleted = useCountUp(headlineCompleted);

  const resolutionRate =
    headlineCreated > 0
      ? Math.round((headlineCompleted / headlineCreated) * 100)
      : headlineCompleted > 0
        ? 100
        : 0;

  const chipColor =
    headlineCompleted === 0 && headlineCreated === 0
      ? "neutral"
      : resolutionRate >= 70
        ? "lime"
        : resolutionRate >= 30
          ? "yellow"
          : "rose";

  const yMax = Math.max(
    4,
    ...series.map((d) => Math.max(d.completed, showCompare ? d.created : 0)),
  );

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex w-full flex-col gap-3 px-2 pt-2 pb-1 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="truncate text-body-medium text-text-secondary">
            {point ? `Delivery velocity · ${point.label}` : `Delivery velocity · ${timeRange}`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <p
              key={activeIndex ?? "total"}
              className="animate-number-fade text-title-1-medium whitespace-nowrap text-text-primary tabular-nums"
            >
              {displayedCompleted.toLocaleString("en-US")}
            </p>
            <Chip variant="bold" color={chipColor}>
              {resolutionRate}% resolved
            </Chip>
          </div>
          <p className="text-body-2-medium text-text-tertiary tabular-nums">
            {headlineCreated.toLocaleString("en-US")} created {point ? "on this day" : `in ${timeRange}`}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <dl className="flex items-center gap-3 text-body-2-medium text-text-secondary">
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-accent-500" aria-hidden />
              <dt>Completed</dt>
            </div>
            {showCompare && (
              <div className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-chart-neutral" aria-hidden />
                <dt>Created</dt>
              </div>
            )}
          </dl>

          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiSwapLine}
            onClick={() => setShowCompare((prev) => !prev)}
          >
            {showCompare ? "Compare" : "Show created"}
          </Button>
        </div>
      </div>

      {/* Chart inside BoardUI inner tile */}
      <div className={cx(BOARD_INNER_TILE, "min-h-[248px] w-full flex-1 px-2 pt-4 pb-2")}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={series}
            margin={{ top: 6, right: 10, bottom: 0, left: -12 }}
            onMouseMove={(state) => {
              const index = Number(state?.activeTooltipIndex);
              if (state?.isTooltipActive && Number.isFinite(index)) {
                setActiveIndex(index);
              }
            }}
            onMouseLeave={() => setActiveIndex(null)}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-accent-500)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--color-accent-500)" stopOpacity={0} />
              </linearGradient>
            </defs>

            <YAxis
              width={40}
              allowDecimals={false}
              domain={[0, Math.ceil(yMax * 1.15)]}
              tickCount={4}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "var(--color-text-tertiary)" }}
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              interval="preserveStartEnd"
              minTickGap={34}
              tick={{ fontSize: 12, fill: "var(--color-text-tertiary)" }}
            />
            <Tooltip
              content={<VelocityTooltip showCreated={showCompare} />}
              cursor={{
                stroke: "var(--color-chart-cursor)",
                strokeWidth: 1,
                strokeDasharray: "4 4",
              }}
            />
            {showCompare && (
              <Line
                type="monotone"
                dataKey="created"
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
              dataKey="completed"
              stroke="none"
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="completed"
              stroke="var(--color-accent-500)"
              strokeWidth={2.5}
              dot={false}
              activeDot={<ActiveLineDot />}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

const PROJECTS_PER_PAGE = 4;

const HEALTH_PRIORITY = {
  off_track: 0,
  at_risk: 1,
  on_track: 2,
  completed: 3,
};

function resolveProjectHealthKey(project) {
  if (
    project?.status === "Completed" ||
    project?.status === "Done" ||
    project?.status === "Canceled"
  ) {
    return "completed";
  }
  return normalizeKey(project?.health, "on_track");
}

/**
 * Row 2 Right: Project health card using BoardUI's nested inner-tile list
 * pattern with semantic status chips, clean hairline dividers, and compact
 * pagination. Unhealthy projects remain sorted first (Off Track → At Risk → On Track).
 */
export function ProjectHealthCard({
  recentProjects = [],
  healthDist = {},
  totalProjects = 0,
  onTrackRate,
  onOpenProject,
  onViewProjects,
}) {
  const [healthFilter, setHealthFilter] = useState("all");
  const [page, setPage] = useState(0);

  const onTrackCount = healthDist?.onTrack ?? 0;
  const needsReviewCount = (healthDist?.atRisk ?? 0) + (healthDist?.offTrack ?? 0);
  const resolvedRate =
    onTrackRate ??
    healthDist?.onTrackRate ??
    (totalProjects > 0 ? Math.round((onTrackCount / totalProjects) * 100) : 100);
  const summaryTone =
    resolvedRate >= 75 ? "lime" : resolvedRate >= 50 ? "yellow" : "rose";

  const prioritizedProjects = useMemo(() => {
    return recentProjects
      .map((project, idx) => ({
        project,
        idx,
        healthKey: resolveProjectHealthKey(project),
      }))
      .sort((a, b) => {
        const rankA = HEALTH_PRIORITY[a.healthKey] ?? 2;
        const rankB = HEALTH_PRIORITY[b.healthKey] ?? 2;
        if (rankA !== rankB) return rankA - rankB;
        return a.idx - b.idx;
      });
  }, [recentProjects]);

  const filteredProjects = useMemo(() => {
    if (healthFilter === "review") {
      return prioritizedProjects.filter(
        ({ healthKey }) => healthKey === "off_track" || healthKey === "at_risk",
      );
    }
    return prioritizedProjects;
  }, [prioritizedProjects, healthFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProjects.length / PROJECTS_PER_PAGE),
  );
  const safePage = Math.min(page, totalPages - 1);
  const visibleProjects = filteredProjects.slice(
    safePage * PROJECTS_PER_PAGE,
    (safePage + 1) * PROJECTS_PER_PAGE,
  );

  const handleFilterChange = (keys) => {
    const next = Array.from(keys)[0];
    if (next) {
      setHealthFilter(String(next));
      setPage(0);
    }
  };

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex flex-col gap-1 px-2 pt-2 pb-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-body-medium text-text-secondary">Project health</p>

          <div className="flex shrink-0 items-center gap-1.5">
            <SegmentedControl
              aria-label="Filter projects by health"
              selectedKeys={[healthFilter]}
              onSelectionChange={handleFilterChange}
            >
              <SegmentedControlItem id="all" className="px-2.5 text-caption-1-medium">
                All
              </SegmentedControlItem>
              <SegmentedControlItem id="review" className="px-2.5 text-caption-1-medium">
                Need review
              </SegmentedControlItem>
            </SegmentedControl>

            <Button
              variant="secondary"
              size="small"
              iconOnly
              leadingIcon={RiArrowRightUpLine}
              aria-label={`Browse all ${totalProjects} projects`}
              onClick={onViewProjects}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <p className="text-title-1-medium whitespace-nowrap text-text-primary tabular-nums">
            {onTrackCount.toLocaleString("en-US")}
          </p>
          <Chip variant="bold" color={summaryTone}>
            {resolvedRate}% healthy
          </Chip>
        </div>

        <p className="text-body-2-medium text-text-tertiary tabular-nums">
          {needsReviewCount > 0
            ? `${needsReviewCount} need review · ${totalProjects} total`
            : `${totalProjects} active projects`}
        </p>
      </div>

      {/* Inner project list tile */}
      <div className={cx(BOARD_INNER_TILE, "flex flex-1 flex-col overflow-hidden")}>
        {visibleProjects.length === 0 ? (
          <div className="flex min-h-[212px] flex-1 items-center justify-center px-4 text-center text-body-regular text-text-secondary">
            {healthFilter === "review"
              ? "All active projects are currently on track."
              : "No active projects found."}
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-separator-border">
            {visibleProjects.map(({ project, healthKey }) => {
              const style = HEALTH_STYLE_MAP[healthKey] || HEALTH_STYLE_MAP.on_track;
              const totalTasks = Number(project.totalTaskCount) || 0;
              const doneTasks = Number(project.doneTaskCount) || 0;
              const rawPct =
                Number(project.progress) ||
                (totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0);
              const pct = Math.max(0, Math.min(100, rawPct));

              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => onOpenProject?.(project.slug || project.id)}
                  className="group flex w-full min-w-0 cursor-pointer flex-col justify-center gap-2 px-3.5 py-3 text-left transition-colors duration-150 hover:bg-background-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring"
                >
                  <div className="flex items-start justify-between gap-2.5 min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={cx("size-2 shrink-0 rounded-full", style.dotClass)}
                        aria-hidden
                      />
                      <span className="truncate text-body-medium text-text-primary">
                        {project.name}
                      </span>
                    </div>

                    <Chip variant="caption" color={style.chipColor} className="shrink-0 py-0.5">
                      {style.label}
                    </Chip>
                  </div>

                  <div className="flex items-center gap-3 pl-4">
                    <ProgressTrack
                      percentage={pct}
                      size="sm"
                      className={cx("flex-1", style.trackTone)}
                    />
                    <span className="shrink-0 text-caption-1-medium text-text-tertiary tabular-nums">
                      {totalTasks > 0 ? `${doneTasks}/${totalTasks} · ` : ""}
                      <span className="text-text-secondary">{pct}%</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Compact pagination footer */}
      {totalPages > 1 && (
        <div className="px-1 pt-0.5 pb-0.5">
          <Pagination
            page={safePage + 1}
            totalPages={totalPages}
            siblingCount={0}
            onChange={(nextPage) => setPage(nextPage - 1)}
            aria-label="Project health pagination"
          />
        </div>
      )}
    </section>
  );
}

const PRIORITY_META = [
  {
    key: "urgent",
    label: "Urgent",
    color: "var(--color-rose-500)",
    dotClass: "bg-rose-500",
    chipColor: "rose",
  },
  {
    key: "high",
    label: "High",
    color: "var(--color-orange-500)",
    dotClass: "bg-orange-500",
    chipColor: "orange",
  },
  {
    key: "medium",
    label: "Medium",
    color: "var(--color-amber-500)",
    dotClass: "bg-amber-500",
    chipColor: "yellow",
  },
  {
    key: "low",
    label: "Low",
    color: "var(--color-blue-500)",
    dotClass: "bg-blue-500",
    chipColor: "blue",
  },
];

function PriorityTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="min-w-[132px] rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2 shadow-md">
      <div className="flex items-center justify-between gap-4 text-body-2-medium">
        <span className="flex items-center gap-1.5 text-text-secondary">
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: item.color }}
            aria-hidden
          />
          {item.label}
        </span>
        <span className="text-text-primary tabular-nums">{item.count}</span>
      </div>
      <p className="mt-0.5 text-caption-1-medium text-text-tertiary tabular-nums">
        {item.share}% of open issues
      </p>
    </div>
  );
}

/**
 * Row 3 Left: Delivery & priority card pairing the seamless 4-stat hairline
 * strip (cycle time & milestone completion) with open issues by priority so
 * Row 3 carries a distinct signal from Row 2's velocity curve.
 */
export function DeliveryCadenceCard({
  priorityDist = {},
  cycleTime = null,
  milestoneStats = {},
  healthDist = {},
  onViewTasks,
}) {
  const [activeIndex, setActiveIndex] = useState(null);

  const urgentCount = Number(priorityDist?.urgent) || 0;
  const highCount = Number(priorityDist?.high) || 0;
  const mediumCount = Number(priorityDist?.medium) || 0;
  const lowCount = Number(priorityDist?.low) || 0;
  const sumPriorities = urgentCount + highCount + mediumCount + lowCount;
  const totalOpen = Number(priorityDist?.totalActive) || sumPriorities;

  const bars = useMemo(
    () =>
      PRIORITY_META.map((meta) => {
        const count = Number(priorityDist?.[meta.key]) || 0;
        return {
          ...meta,
          count,
          share: sumPriorities > 0 ? Math.round((count / sumPriorities) * 100) : 0,
        };
      }),
    [priorityDist, sumPriorities],
  );

  const hovering = activeIndex !== null && activeIndex < bars.length;
  const activeBar = hovering ? bars[activeIndex] : null;
  const highPriorityCount = urgentCount + highCount;
  const headlineCount = activeBar ? activeBar.count : highPriorityCount;
  const displayedCount = useCountUp(headlineCount);

  const miniStats = cycleTime
    ? [
        { label: "Avg cycle", value: formatCycleHours(cycleTime.avgHours) },
        { label: "Median", value: formatCycleHours(cycleTime.medianHours) },
        { label: "Milestones", value: `${milestoneStats?.completionRate ?? 0}%` },
        { label: "Overdue M/S", value: `${milestoneStats?.overdue ?? 0}` },
      ]
    : [
        { label: "Milestones", value: `${milestoneStats?.completionRate ?? 0}%` },
        { label: "On track", value: `${healthDist?.onTrack ?? 0}` },
        { label: "Pending M/S", value: `${milestoneStats?.pending ?? 0}` },
        { label: "Overdue M/S", value: `${milestoneStats?.overdue ?? 0}` },
      ];

  const yMax = Math.max(4, ...bars.map((b) => b.count));

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex w-full items-start justify-between gap-3 px-2 pt-2 pb-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body-medium text-text-secondary">
            {activeBar ? `Priority load · ${activeBar.label}` : "Delivery & priority"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <p
              key={activeBar?.key ?? "high-urgent"}
              className="animate-number-fade text-title-1-medium whitespace-nowrap text-text-primary tabular-nums"
            >
              {displayedCount.toLocaleString("en-US")}
            </p>
            <Chip
              variant="bold"
              color={
                activeBar
                  ? activeBar.chipColor
                  : urgentCount > 0
                    ? "rose"
                    : highCount > 0
                      ? "orange"
                      : "lime"
              }
            >
              {activeBar ? `${activeBar.share}% of open` : "urgent + high"}
            </Chip>
          </div>
          <p className="text-body-2-medium text-text-tertiary tabular-nums">
            {totalOpen.toLocaleString("en-US")} open issues across priorities
          </p>
        </div>

        {onViewTasks && (
          <Button
            variant="secondary"
            size="small"
            iconOnly
            leadingIcon={RiArrowRightUpLine}
            aria-label="Open issues queue"
            onClick={onViewTasks}
          />
        )}
      </div>

      {/* Seamless 4-up metric strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2lg bg-separator-border shadow-card sm:grid-cols-4">
        {miniStats.map((stat) => (
          <div
            key={stat.label}
            className="flex flex-col gap-0.5 bg-background-inner-default px-3 py-2.5"
          >
            <p className="truncate text-caption-1-medium text-text-tertiary">
              {stat.label}
            </p>
            <p className="text-headline-medium text-text-primary tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Priority Bar Chart */}
      <div className={cx(BOARD_INNER_TILE, "min-h-[192px] w-full flex-1 px-2 pt-3 pb-2")}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={bars}
            margin={{ top: 6, right: 12, bottom: 0, left: -12 }}
            barCategoryGap="34%"
            onMouseMove={(state) => {
              const index = Number(state?.activeTooltipIndex);
              if (state?.isTooltipActive && Number.isFinite(index)) {
                setActiveIndex(index);
              }
            }}
            onMouseLeave={() => setActiveIndex(null)}
          >
            <YAxis
              width={40}
              allowDecimals={false}
              domain={[0, Math.ceil(yMax * 1.15)]}
              tickCount={4}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "var(--color-text-tertiary)" }}
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              tick={{ fontSize: 12, fill: "var(--color-text-tertiary)" }}
            />
            <Tooltip
              content={<PriorityTooltip />}
              cursor={{ fill: "var(--color-chart-track)", opacity: 0.4 }}
            />
            <Bar
              dataKey="count"
              radius={[6, 6, 0, 0]}
              isAnimationActive={false}
              maxBarSize={56}
            >
              {bars.map((entry, idx) => (
                <Cell
                  key={entry.key}
                  fill={entry.color}
                  opacity={activeIndex === null || activeIndex === idx ? 1 : 0.35}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

/**
 * Row 3 Right: Workflow funnel card combining a crisp segmented donut with
 * an interactive stage breakdown list inside BoardUI's nested inner tile.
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
  const sumValues = useMemo(
    () => safeSlices.reduce((acc, s) => acc + (Number(s.value) || 0), 0),
    [safeSlices],
  );
  const activeSlice = hoveredIdx !== null ? safeSlices[hoveredIdx] : null;
  const centerValue = activeSlice ? activeSlice.value : activeIssues;
  const displayedCenter = useCountUp(centerValue);

  const chartSlices = useMemo(
    () => safeSlices.map((s) => ({ ...s, renderValue: Math.max(0, Number(s.value) || 0) })),
    [safeSlices],
  );

  return (
    <section className={BOARD_CARD_SHELL}>
      {/* Header */}
      <div className="flex w-full items-start justify-between gap-3 px-2 pt-2 pb-1">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-body-medium text-text-secondary">Workflow funnel</p>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-title-1-medium whitespace-nowrap text-text-primary tabular-nums">
              {activeIssues.toLocaleString("en-US")}
            </p>
            <Chip variant="bold" color={completionRate >= 20 ? "lime" : "neutral"}>
              {completionRate}% shipped
            </Chip>
          </div>
          <p className="text-body-2-medium text-text-tertiary tabular-nums">
            {completedIssues} completed · {totalIssues} total issues
          </p>
        </div>

        <Button
          variant="secondary"
          size="small"
          trailingIcon={RiArrowRightUpLine}
          onClick={() => onReviewTasks?.(activeSlice || null)}
        >
          Triage{attentionCount > 0 ? ` ${attentionCount}` : ""}
        </Button>
      </div>

      {/* Inner tile: Donut + Breakdown List */}
      <div className={cx(BOARD_INNER_TILE, "flex flex-1 flex-col items-center gap-5 p-4 sm:flex-row")}>
        {/* Donut */}
        <div className="relative h-[196px] w-[196px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={sumValues > 0 ? chartSlices : [{ id: "empty", label: "Empty", renderValue: 1, color: "var(--color-chart-track)" }]}
                dataKey="renderValue"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius="64%"
                outerRadius="92%"
                paddingAngle={sumValues > 0 ? 2 : 0}
                cornerRadius={4}
                stroke="none"
                isAnimationActive={false}
                onMouseEnter={(_, idx) => {
                  if (sumValues > 0) setHoveredIdx(idx);
                }}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={(_, idx) => {
                  if (sumValues > 0) onReviewTasks?.(safeSlices[idx]);
                }}
              >
                {sumValues > 0 ? (
                  chartSlices.map((slice, idx) => (
                    <Cell
                      key={slice.id}
                      fill={slice.color}
                      opacity={hoveredIdx === null || hoveredIdx === idx ? 1 : 0.3}
                      className="cursor-pointer outline-none transition-opacity duration-150"
                    />
                  ))
                ) : (
                  <Cell fill="var(--color-chart-track)" />
                )}
              </Pie>
            </PieChart>
          </ResponsiveContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              key={activeSlice?.id ?? "active"}
              className="animate-number-fade text-title-1-medium text-text-primary tabular-nums"
            >
              {displayedCenter.toLocaleString("en-US")}
            </span>
            <span className="max-w-[96px] truncate text-caption-1-medium text-text-tertiary">
              {activeSlice ? activeSlice.label : "Open issues"}
            </span>
          </div>
        </div>

        {/* Breakdown List */}
        <div className="flex w-full min-w-0 flex-1 flex-col gap-1.5">
          {safeSlices.map((slice, idx) => {
            const share =
              sumValues > 0 ? Math.round(((Number(slice.value) || 0) / sumValues) * 100) : 0;
            const isActive = hoveredIdx === idx;
            const isDimmed = hoveredIdx !== null && !isActive;

            return (
              <button
                key={slice.id}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onReviewTasks?.(slice)}
                className={cx(
                  "flex w-full cursor-pointer flex-col gap-1 rounded-lg px-2 py-1 text-left transition-all duration-150 hover:bg-background-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                  isDimmed && "opacity-45",
                )}
              >
                <div className="flex items-center justify-between gap-2 text-body-2-medium">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden
                    />
                    <span className="truncate text-text-primary">{slice.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 tabular-nums">
                    <span className="text-text-primary">{slice.value}</span>
                    <span className="w-8 text-right text-caption-1-medium text-text-tertiary">
                      {share}%
                    </span>
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-border-button-default">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${Math.max(slice.value > 0 ? 3 : 0, share)}%`,
                      backgroundColor: slice.color,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
