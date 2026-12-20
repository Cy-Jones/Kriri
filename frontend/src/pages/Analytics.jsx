import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useUser, useOrganization } from "@clerk/react";
import { useSocket } from "../contexts/useSocket";
import {
  createAnalyticsRefreshScheduler,
  subscribeAnalyticsRealtime,
} from "../lib/analyticsRealtime";
import {
  RefreshCw,
  Download,
  Filter,
  MoreHorizontal,
  Check,
  X,
  RotateCcw,
  Layers,
  Menu,
} from "lucide-react";
import {
  RiGitBranchLine,
  RiHourglassLine,
  RiSpeedUpLine,
  RiTimeLine,
} from "@remixicon/react";
import { StatCards } from "@/components/application/dashboard/stat-cards";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Button } from "@/components/base/buttons/button";
import { AnalyticsSkeleton } from "../components/skeletons/PageSkeletons";
import TaskDetailsModal from "../components/TaskDetailsModal";
import {
  ActionMenu,
  ActionMenuItem,
  ActionMenuSeparator,
} from "../components/ActionMenu";
import ActionTooltip from "../components/ActionTooltip";
import { getStatusIcon } from "../components/StatusPicker";
import { getHealthIcon } from "../components/HealthPicker";
import { normalizeProjectStatus } from "../lib/projectStatuses";
import { Plot as Chart } from "@lucasmarkes/hairline/react";
import { useTheme } from "../contexts/ThemeContext";
import { useDeferredSkeleton } from "../hooks/useDeferredSkeleton";
import { playUiSound } from "../lib/sound";
import RoleAccessNotice from "../components/RoleAccessNotice";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";
import {
  WorkVelocityPanel,
  CycleTimeBreakdownPanel,
  QueueAgingMatrixPanel,
  DomainEffortPanel,
  BlockerChainsPanel,
  ProjectVariancePanel,
  formatDurationHours,
} from "../components/analytics/AnalyticsPanels";

export default function Analytics() {
  const navigate = useNavigate();
  const { effectiveTheme } = useTheme();
  const [data, setData] = useState(() => {
    const cached = api.getCached("/workspaces/current/analytics");
    if (cached) return cached;
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("kriri:cache:analytics_data");
        if (stored) return JSON.parse(stored);
      } catch {
        // Ignore storage read error
      }
    }
    return null;
  });
  const [loading, setLoading] = useState(() =>
    typeof window !== "undefined" &&
    import.meta.env.DEV &&
    (window.__AUDIT_MOCK_AUTH__ ||
      window.localStorage.getItem("audit_mock_auth") === "true")
      ? false
      : !data,
  );
  const [refreshing, setRefreshing] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [projectSearchTerm, setProjectSearchTerm] = useState("");
  const filterSearchInputRef = useRef(null);
  const [timeRange, setTimeRange] = useState("30 days");
  const [velocityMetric, setVelocityMetric] = useState("completed");
  const [velocityDrilldownView, setVelocityDrilldownView] = useState("tasks");
  const [selectedVelocityDate, setSelectedVelocityDate] = useState(null);
  const [drilldownState, setDrilldownState] = useState({
    loading: false,
    tasks: [],
    projects: [],
  });
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const { user, isLoaded } = useUser();
  const { organization } = useOrganization();
  const { role: workspaceRole, isGuest, canViewAnalytics } = useWorkspaceRole();
  const socket = useSocket();
  const isMountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const drilldownSeqRef = useRef(0);
  const lastFetchedAtRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const analyticsEndpoint = selectedProjectId
    ? `/workspaces/current/analytics?projectId=${encodeURIComponent(selectedProjectId)}`
    : "/workspaces/current/analytics";

  const fetchAnalytics = useCallback(
    async (forceFresh = false, { silent = false } = {}) => {
      if (organization?.id && !canViewAnalytics) return;
      const seq = ++requestSeqRef.current;
      if (forceFresh && !silent) setRefreshing(true);
      try {
        const res = await api.get(analyticsEndpoint, {
          noCache: forceFresh,
        });
        if (!isMountedRef.current || seq !== requestSeqRef.current) return;
        lastFetchedAtRef.current = Date.now();
        setData(res);
        if (!selectedProjectId) {
          api.setCached("/workspaces/current/analytics", res);
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem("kriri:cache:analytics_data", JSON.stringify(res));
            } catch {
              // Ignore quota error
            }
          }
        }
      } catch (err) {
        if (err?.name !== "AbortError") {
          console.error("Error fetching analytics:", err);
        }
      } finally {
        if (forceFresh && !silent && isMountedRef.current) {
          setRefreshing(false);
        }
      }
    },
    [analyticsEndpoint, selectedProjectId],
  );

  useEffect(() => {
    let isActive = true;
    const init = async () => {
      try {
        if (!data) setLoading(true);
        await fetchAnalytics(false);
      } finally {
        if (isActive) setLoading(false);
      }
    };
    const isMock =
      typeof window !== "undefined" &&
      import.meta.env.DEV &&
      (window.__AUDIT_MOCK_AUTH__ ||
        window.localStorage.getItem("audit_mock_auth") === "true");
    if ((isLoaded && user) || isMock) {
      init();
    }
    return () => {
      isActive = false;
    };
  }, [organization?.id, isLoaded, user?.id, fetchAnalytics]);

  useEffect(() => {
    if (!isFilterOpen) return;
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        setIsFilterOpen(false);
        setProjectSearchTerm("");
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isFilterOpen]);

  const handleTimeRangeChange = (nextRange) => {
    playUiSound("select");
    setTimeRange(nextRange);
    setSelectedVelocityDate(null);
    setDrilldownState({ loading: false, tasks: [], projects: [] });
  };

  const handleVelocityMetricChange = (nextMetric) => {
    setVelocityMetric(nextMetric);
    setSelectedVelocityDate(null);
    setDrilldownState({ loading: false, tasks: [], projects: [] });
  };

  const handleProjectChange = (nextProjId) => {
    playUiSound("select");
    setSelectedProjectId(nextProjId);
    setSelectedVelocityDate(null);
    setDrilldownState({ loading: false, tasks: [], projects: [] });
    setIsFilterOpen(false);
    setProjectSearchTerm("");
  };

  const velocityData = useMemo(() => {
    if (data?.velocity?.[timeRange]?.length) {
      return data.velocity[timeRange];
    }
    return [];
  }, [data, timeRange]);

  const selectedVelocityBucket = useMemo(() => {
    if (!selectedVelocityDate || !velocityData.length) return null;
    return velocityData.find((b) => b.date === selectedVelocityDate) || null;
  }, [velocityData, selectedVelocityDate]);

  const loadDrilldown = useCallback(
    async (bucket, metric, projId, { silent = false } = {}) => {
      if (!bucket?.startIso || !bucket?.endIso) {
        setDrilldownState({ loading: false, tasks: [], projects: [] });
        return;
      }

      const seq = ++drilldownSeqRef.current;
      const params = new URLSearchParams({
        metric,
        start: bucket.startIso,
        end: bucket.endIso,
      });
      if (projId) params.set("projectId", projId);

      if (!silent) {
        setDrilldownState((prev) => ({ ...prev, loading: true }));
      }

      try {
        const res = await api.get(
          `/workspaces/current/analytics/drilldown?${params.toString()}`,
          { noCache: silent },
        );
        if (!isMountedRef.current || seq !== drilldownSeqRef.current) return;
        setDrilldownState({
          loading: false,
          tasks: Array.isArray(res?.tasks) ? res.tasks : [],
          projects: Array.isArray(res?.projects) ? res.projects : [],
        });
      } catch (err) {
        console.error("Failed to load analytics bar drilldown:", err);
        if (isMountedRef.current && seq === drilldownSeqRef.current) {
          setDrilldownState((prev) => ({ ...prev, loading: false }));
        }
      }
    },
    [],
  );

  useEffect(() => {
    loadDrilldown(selectedVelocityBucket, velocityMetric, selectedProjectId);
  }, [loadDrilldown, selectedVelocityBucket, velocityMetric, selectedProjectId]);

  const realtimeRefreshRef = useRef(null);
  useEffect(() => {
    realtimeRefreshRef.current = () => {
      fetchAnalytics(true, { silent: true });
      if (selectedVelocityBucket?.startIso && selectedVelocityBucket?.endIso) {
        loadDrilldown(selectedVelocityBucket, velocityMetric, selectedProjectId, {
          silent: true,
        });
      }
    };
  }, [
    fetchAnalytics,
    loadDrilldown,
    selectedVelocityBucket,
    velocityMetric,
    selectedProjectId,
  ]);

  useEffect(() => {
    const scheduler = createAnalyticsRefreshScheduler({
      onRefresh: () => realtimeRefreshRef.current?.(),
      delayMs: 280,
    });

    const unsubscribe = subscribeAnalyticsRealtime({
      socket,
      onEvent: scheduler.schedule,
      getLastFetchedAt: () => lastFetchedAtRef.current,
      staleAfterMs: 5000,
    });

    return () => {
      unsubscribe();
      scheduler.cancel();
    };
  }, [socket]);

  const diagnostics = data?.diagnostics || {};
  const cycleTime = diagnostics.cycleTime || {
    avgHours: 0,
    medianHours: 0,
    p90Hours: 0,
    doneCount: 0,
    byPriority: [],
  };
  const effort = diagnostics.effort || {
    totalEstimatedHours: 0,
    totalActualHours: 0,
    varianceHours: 0,
    accuracyPct: 100,
    overrunCount: 0,
    byDomain: [],
    byProject: [],
  };
  const aging = diagnostics.aging || {
    buckets: { d3: 0, d7: 0, d14: 0, d14p: 0, total: 0 },
    byStage: [],
  };
  const blockers = diagnostics.blockers || {
    dependencyCount: 0,
    blockedTaskCount: 0,
    unresolvedBlockerCount: 0,
    topBlockers: [],
  };
  const projectsList = diagnostics.projectsList || [];

  const selectedProject = useMemo(
    () => projectsList.find((p) => String(p.id) === String(selectedProjectId)) || null,
    [projectsList, selectedProjectId],
  );

  const filteredProjectsList = useMemo(() => {
    const q = projectSearchTerm.trim().toLowerCase();
    if (!q) return projectsList;
    return projectsList.filter(
      (p) =>
        (p.name || "").toLowerCase().includes(q) ||
        (p.identifier || "").toLowerCase().includes(q),
    );
  }, [projectsList, projectSearchTerm]);

  const totalIssuesCount = data?.stats?.totalIssues ?? 0;
  const totalProjectsCount = data?.projectHealth?.totalProjects ?? 0;
  const onTimeDeliveryRate = Number(data?.stats?.onTimeDelivery ?? 0);

  const rangeStats = useMemo(() => {
    const fallbackCompleted = velocityData.reduce(
      (sum, item) => sum + (Number(item.completed) || 0),
      0,
    );
    const r = data?.statsByRange?.[timeRange];
    return {
      completedIssues: r?.completedIssues ?? fallbackCompleted,
      priorCompletedIssues: r?.priorCompletedIssues ?? 0,
      taskChangePct: r?.taskChangePct ?? data?.stats?.taskChangePct ?? 0,
    };
  }, [data, timeRange, velocityData]);

  const velocityTitleStat = useMemo(
    () =>
      velocityData.reduce(
        (acc, curr) => acc + (Number(curr[velocityMetric]) || 0),
        0,
      ),
    [velocityData, velocityMetric],
  );

  const handleBarClick = (date) => {
    if (!date) {
      setSelectedVelocityDate(null);
      return;
    }
    playUiSound("select");
    setSelectedVelocityDate((prev) => (prev === date ? null : date));
  };

  const handleExportCsv = () => {
    playUiSound("select");
    const lines = [
      ["Section", "Metric", "Value"],
      ["Completion Speed", "Average Hours", cycleTime.avgHours],
      ["Completion Speed", "Typical (Median) Hours", cycleTime.medianHours],
      ["Completion Speed", "90% Completed Within Hours", cycleTime.p90Hours],
      ["Time Estimates", "Planned Hours", effort.totalEstimatedHours],
      ["Time Estimates", "Logged Hours", effort.totalActualHours],
      ["Time Estimates", "Estimate Accuracy (%)", effort.accuracyPct],
      ["Blocked Issues", "Currently Blocked Issues", blockers.blockedTaskCount],
      ["Blocked Issues", "Unfinished Blocker Tasks", blockers.unresolvedBlockerCount],
      ["Open Issues by Age", "Open Over 14 Days", aging.buckets.d14p],
      ...velocityData.map((b) => [
        `Work Activity (${timeRange})`,
        b.rangeLabel || b.date,
        `completed=${b.completed};created=${b.created};projects_completed=${b.shipped}`,
      ]),
    ];
    const csv = lines
      .map((row) =>
        row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","),
      )
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `kriri-analytics-${selectedProjectId || "workspace"}-${timeRange.replace(/\s+/g, "")}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const showSkeleton = useDeferredSkeleton(loading && !data, 180);

  if (showSkeleton) {
    return <AnalyticsSkeleton />;
  }

  const hasData =
    data && (totalProjectsCount > 0 || totalIssuesCount > 0 || projectsList.length > 0);

  if (organization && isGuest) {
    return (
      <RoleAccessNotice
        role={workspaceRole}
        variant="restricted"
        featureName="Workspace Analytics & Velocity Reports"
      />
    );
  }

  if (!hasData) {
    return (
      <div className="w-full flex flex-col min-h-full">
        <div className="flex items-center justify-between gap-3 mb-4 min-h-[38px]">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-nav"))}
              className="md:hidden p-1.5 -ml-1 text-zinc-500 hover:text-zinc-900 rounded-md hover:bg-black/[0.06] dark:text-[#8a8f98] dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors shrink-0"
              aria-label="Open menu"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <h1 className="text-base font-semibold tracking-tight text-foreground truncate">
              Analytics
            </h1>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center flex-1 max-w-sm mx-auto text-center gap-6 mt-10">
          <div className="w-64 h-64 flex items-center justify-center relative overflow-visible">
            <Chart
              theme={effectiveTheme}
              intensity={0.7}
              className="w-full h-full text-zinc-500 dark:text-[#8a8f98] opacity-80"
            />
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-foreground tracking-tight">
              No analytics data yet
            </h2>
            <p className="text-[14px] text-text-muted leading-relaxed">
              Create projects and issues with time estimates or due dates to see
              completion speed, aging open issues, blockers, and delivery trends.
            </p>
          </div>

          <Button
            variant="primary"
            size="small"
            onClick={() => navigate("/projects")}
            className="px-4 text-[13px]"
          >
            Go to Projects
          </Button>
        </div>
      </div>
    );
  }

  const avgCycleInDays = Number(cycleTime.avgHours) >= 48;
  const cycleCardValue = avgCycleInDays
    ? Math.round((Number(cycleTime.avgHours) / 24) * 10) / 10
    : cycleTime.avgHours;
  const staleTotalOpen = aging.buckets?.total || 0;
  const stalePct =
    staleTotalOpen > 0
      ? Math.round(((aging.buckets?.d14p || 0) / staleTotalOpen) * 100)
      : 0;
  const estVariance = Math.round(Math.abs(Number(effort.varianceHours) || 0) * 10) / 10;
  const estimatePill =
    effort.totalEstimatedHours === 0 && effort.totalActualHours === 0
      ? "No estimates"
      : effort.varianceHours > 0
        ? `${estVariance}h over`
        : effort.varianceHours < 0
          ? `${estVariance}h under`
          : "On plan";
  const openAgedMid = (aging.buckets?.d7 || 0) + (aging.buckets?.d14 || 0);
  const blockedCount = blockers.blockedTaskCount || 0;
  const unresolvedCount = blockers.unresolvedBlockerCount || 0;
  const depCount = blockers.dependencyCount || 0;
  const staleOver14Count = aging.buckets?.d14p || 0;
  const hasEffortEstimates =
    effort.totalEstimatedHours > 0 || effort.totalActualHours > 0;

  const analyticsKpiStats = [
    {
      icon: RiTimeLine,
      label: "Avg Completion Time",
      value: `${cycleCardValue}${avgCycleInDays ? "d" : "h"}`,
      tone: "blue",
      hint: "Average time from task creation to Done",
      caption: `Typical ${formatDurationHours(cycleTime.medianHours)}`,
      delta: `${onTimeDeliveryRate}% on time`,
      deltaColor:
        onTimeDeliveryRate >= 70
          ? "lime"
          : onTimeDeliveryRate > 0
            ? "neutral"
            : "rose",
    },
    {
      icon: RiSpeedUpLine,
      label: "Time Estimate Accuracy",
      value: `${effort.accuracyPct}%`,
      tone: effort.accuracyPct >= 75 ? "emerald" : "orange",
      hint: "How closely logged hours match planned estimates",
      caption: `${effort.totalActualHours}h / ${effort.totalEstimatedHours}h planned`,
      delta: estimatePill,
      deltaColor: !hasEffortEstimates
        ? "neutral"
        : effort.accuracyPct >= 75
          ? "lime"
          : "rose",
      trend: effort.varianceHours > 0 ? "down" : "up",
    },
    {
      icon: RiGitBranchLine,
      label: "Blocked Issues",
      value: String(blockedCount),
      tone: blockedCount > 0 ? "orange" : "emerald",
      hint: "Open issues waiting on unfinished tasks",
      caption: `Across ${depCount} task ${depCount === 1 ? "link" : "links"}`,
      delta: `${unresolvedCount} ${unresolvedCount === 1 ? "blocker" : "blockers"}`,
      deltaColor: blockedCount === 0 ? "lime" : "rose",
      trend: blockedCount === 0 ? "down" : "up",
    },
    {
      icon: RiHourglassLine,
      label: "Open Over 14 Days",
      value: String(staleOver14Count),
      tone: staleOver14Count > 0 ? "rose" : "emerald",
      hint: "Open issues created over 14 days ago",
      caption: `${openAgedMid} open 3–14 days`,
      delta: `${stalePct}% of open`,
      deltaColor: staleOver14Count === 0 ? "lime" : "rose",
      trend: staleOver14Count > 0 ? "up" : "down",
      onClick: () => navigate("/tasks"),
    },
  ];

  return (
    <div className="w-full flex flex-col min-h-full select-none text-foreground">
      <div className="flex flex-col gap-5 w-full pb-24 md:pb-14">
        {/* ================================================================
            HEADER BAR (Standard App Filter Popover + Time Range + ActionMenu)
            ================================================================ */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between max-w-full">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 max-w-full">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-nav"))}
              className="md:hidden p-1.5 -ml-1 text-zinc-500 hover:text-zinc-900 rounded-md hover:bg-black/[0.06] dark:text-[#8a8f98] dark:hover:text-white dark:hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <div className="min-w-0">
              <h1 className="text-[22px] sm:text-[24px] leading-tight font-semibold tracking-[-0.02em] text-text-primary truncate">
                Analytics
              </h1>
              <p className="text-[13.5px] sm:text-[14px] text-text-secondary truncate tabular-nums mt-0.5">
                {selectedProject
                  ? `${selectedProject.name} · ${totalIssuesCount} issues · ${onTimeDeliveryRate}% on time`
                  : `${totalProjectsCount} projects · ${totalIssuesCount} issues · ${onTimeDeliveryRate}% on time`}
              </p>
            </div>

            {selectedProject && (
              <span className="inline-flex items-center gap-1.5 h-6 pl-2 pr-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.07] dark:border-white/[0.1] text-[11.5px] font-medium text-foreground max-w-[190px] sm:max-w-[260px]">
                <span className="shrink-0">
                  {getStatusIcon(normalizeProjectStatus(selectedProject.status))}
                </span>
                <span className="truncate">
                  {selectedProject.identifier
                    ? `${selectedProject.identifier} · ${selectedProject.name}`
                    : selectedProject.name}
                </span>
                <button
                  type="button"
                  onClick={() => handleProjectChange("")}
                  title="Clear project filter"
                  aria-label="Clear project filter"
                  className="p-0.5 rounded-full text-zinc-500 hover:text-foreground hover:bg-black/[0.06] dark:hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
                >
                  <X size={10} />
                </button>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <SegmentedControl
              aria-label="Analytics timeframe"
              selectedKeys={[timeRange]}
              onSelectionChange={(keys) => {
                const next = Array.from(keys)[0];
                if (next && next !== timeRange) {
                  handleTimeRangeChange(String(next));
                }
              }}
            >
              <SegmentedControlItem id="7 days">
                <span className="hidden sm:inline">7 days</span>
                <span className="sm:hidden">7d</span>
              </SegmentedControlItem>
              <SegmentedControlItem id="30 days">
                <span className="hidden sm:inline">30 days</span>
                <span className="sm:hidden">30d</span>
              </SegmentedControlItem>
              <SegmentedControlItem id="90 days">
                <span className="hidden sm:inline">90 days</span>
                <span className="sm:hidden">90d</span>
              </SegmentedControlItem>
            </SegmentedControl>

            {/* Standard Kriri Filter Popover (Matches Issues, Projects & Inbox) */}
            {projectsList.length > 0 && (
              <div className="relative flex items-center">
                <ActionTooltip label="Filter by project">
                  <button
                    type="button"
                    aria-label="Filter analytics by project"
                    aria-expanded={isFilterOpen}
                    onClick={() => {
                      const next = !isFilterOpen;
                      setIsFilterOpen(next);
                      setProjectSearchTerm("");
                      if (next) {
                        setTimeout(() => filterSearchInputRef.current?.focus(), 40);
                      }
                    }}
                    className={`relative w-[28px] h-[28px] rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                      isFilterOpen || selectedProjectId
                        ? "bg-black/[0.08] text-zinc-900 dark:bg-white/[0.12] dark:text-white"
                        : "bg-transparent text-zinc-500 hover:bg-black/[0.05] hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:bg-white/[0.06] dark:hover:text-[#e8e8e8]"
                    }`}
                  >
                    <Filter size={13} />
                    {selectedProjectId && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-accent text-white text-[9.5px] font-bold flex items-center justify-center shadow-xs">
                        1
                      </span>
                    )}
                  </button>
                </ActionTooltip>

                {isFilterOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => {
                        setIsFilterOpen(false);
                        setProjectSearchTerm("");
                      }}
                    />
                    <div
                      role="dialog"
                      aria-label="Project filter menu"
                      className="absolute right-0 top-[calc(100%+8px)] w-[272px] max-w-[calc(100vw-24px)] bg-white dark:bg-[#1c1c1e] border border-black/[0.08] dark:border-white/[0.1] rounded-xl shadow-2xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100 flex flex-col text-foreground"
                    >
                      <div className="px-2.5 pb-2 border-b border-black/[0.06] dark:border-white/[0.08] mb-1">
                        <div className="flex items-center gap-1.5 px-1">
                          <input
                            ref={filterSearchInputRef}
                            type="text"
                            placeholder="Filter projects..."
                            value={projectSearchTerm}
                            onChange={(e) => setProjectSearchTerm(e.target.value)}
                            className="w-full bg-transparent text-[12.5px] text-foreground placeholder:text-zinc-400 dark:placeholder:text-[#8a8f98] py-1 outline-none font-medium"
                          />
                          {projectSearchTerm && (
                            <button
                              type="button"
                              onClick={() => setProjectSearchTerm("")}
                              className="text-zinc-400 hover:text-foreground p-0.5 cursor-pointer"
                              aria-label="Clear project search"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col px-1.5 max-h-[280px] overflow-y-auto custom-scrollbar gap-0.5">
                        <button
                          type="button"
                          onClick={() => handleProjectChange("")}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors cursor-pointer ${
                            !selectedProjectId
                              ? "bg-black/[0.05] dark:bg-white/[0.08] font-medium text-foreground"
                              : "text-zinc-700 dark:text-[#d0d3d9] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Layers size={13} className="text-zinc-400 dark:text-[#8a8f98] shrink-0" />
                            <span className="truncate">All Projects</span>
                            <span className="text-[11px] font-mono text-zinc-400 dark:text-[#6e737d]">
                              ({projectsList.length})
                            </span>
                          </span>
                          {!selectedProjectId && (
                            <Check size={13} className="text-foreground shrink-0" />
                          )}
                        </button>

                        <div className="h-px bg-black/[0.06] dark:bg-white/[0.06] my-1" />

                        {filteredProjectsList.length === 0 ? (
                          <div className="px-2.5 py-3 text-[12px] text-zinc-500 dark:text-[#8a8f98] text-center">
                            No matching projects
                          </div>
                        ) : (
                          filteredProjectsList.map((proj) => {
                            const isSelected = String(proj.id) === String(selectedProjectId);
                            const normalizedStatus = normalizeProjectStatus(proj.status);
                            return (
                              <button
                                key={proj.id}
                                type="button"
                                onClick={() => handleProjectChange(String(proj.id))}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-black/[0.05] dark:bg-white/[0.08] font-medium text-foreground"
                                    : "text-zinc-700 dark:text-[#d0d3d9] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="shrink-0">
                                    {getStatusIcon(normalizedStatus)}
                                  </span>
                                  {proj.identifier && (
                                    <span className="font-mono text-[11px] text-zinc-400 dark:text-[#8a8f98] shrink-0">
                                      {proj.identifier}
                                    </span>
                                  )}
                                  <span className="truncate">{proj.name}</span>
                                </span>
                                <span className="flex items-center gap-1.5 shrink-0">
                                  {proj.health && (
                                    <span>{getHealthIcon(proj.health)}</span>
                                  )}
                                  {isSelected && (
                                    <Check size={13} className="text-foreground" />
                                  )}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>

                      {selectedProjectId && (
                        <div className="mt-1.5 pt-1.5 px-1.5 border-t border-black/[0.06] dark:border-white/[0.08]">
                          <button
                            type="button"
                            onClick={() => handleProjectChange("")}
                            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 text-[12px] font-medium transition-colors cursor-pointer"
                          >
                            <span>Reset to workspace</span>
                            <RotateCcw size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Standard Kriri ActionMenu (Matches Inbox, Team & Details) */}
            <ActionMenu
              trigger={
                <button
                  type="button"
                  aria-label="Analytics options"
                  title="More actions"
                  className="w-[28px] h-[28px] rounded-md flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-[#e8e8e8] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <MoreHorizontal size={15} />
                </button>
              }
            >
              <ActionMenuItem onClick={handleExportCsv}>
                <Download size={13.5} className="mr-2 text-zinc-400 dark:text-[#8a8f98]" />
                <span>Export CSV report</span>
              </ActionMenuItem>
              <ActionMenuSeparator />
              <ActionMenuItem
                onClick={() => {
                  playUiSound("select");
                  fetchAnalytics(true);
                }}
              >
                <RefreshCw
                  size={13.5}
                  className={`mr-2 text-zinc-400 dark:text-[#8a8f98] ${
                    refreshing ? "animate-spin" : ""
                  }`}
                />
                <span>Refresh data</span>
              </ActionMenuItem>
            </ActionMenu>
          </div>
        </header>

        {/* ================================================================
            ROW 1: BOARDUI FOOTER STAT CARDS
            ================================================================ */}
        <StatCards variant="footer" stats={analyticsKpiStats} />

        {/* ================================================================
            ROW 2: DELIVERY VELOCITY (8 cols) + CYCLE TIME BY PRIORITY (4 cols)
            ================================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8 flex flex-col">
            <WorkVelocityPanel
              velocityData={velocityData}
              velocityMetric={velocityMetric}
              onMetricChange={handleVelocityMetricChange}
              timeRange={timeRange}
              velocityTitleStat={velocityTitleStat}
              periodDeltaPct={rangeStats.taskChangePct}
              priorCompletedIssues={rangeStats.priorCompletedIssues}
              selectedBucket={selectedVelocityBucket}
              onSelectBucket={handleBarClick}
              drilldownData={drilldownState}
              drilldownView={velocityDrilldownView}
              onDrilldownViewChange={setVelocityDrilldownView}
              onOpenTask={(taskId) => setSelectedTaskId(taskId)}
              onOpenProject={(projId) => navigate(`/projects/${projId}`)}
              effectiveTheme={effectiveTheme}
            />
          </div>

          <div className="lg:col-span-4 flex flex-col">
            <CycleTimeBreakdownPanel cycleTime={cycleTime} />
          </div>
        </div>

        {/* ================================================================
            ROW 3: QUEUE AGING MATRIX (6 cols) + EFFORT BUDGET VS ACTUAL (6 cols)
            ================================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-6 flex flex-col">
            <QueueAgingMatrixPanel
              aging={aging}
              onOpenIssues={(status) =>
                navigate(
                  status
                    ? `/tasks?status=${encodeURIComponent(status)}`
                    : "/tasks",
                )
              }
            />
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <DomainEffortPanel effort={effort} />
          </div>
        </div>

        {/* ================================================================
            ROW 4: CRITICAL BLOCKER CHAINS (6 cols) + PROJECT EFFORT VARIANCE (6 cols)
            ================================================================ */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-6 flex flex-col">
            <BlockerChainsPanel
              blockers={blockers}
              onOpenTask={(taskId) => setSelectedTaskId(taskId)}
            />
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <ProjectVariancePanel
              projects={effort.byProject || []}
              onOpenProject={(projId) => navigate(`/projects/${projId}`)}
            />
          </div>
        </div>
      </div>

      <TaskDetailsModal
        isOpen={!!selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        taskId={selectedTaskId}
        onTaskUpdated={() => fetchAnalytics(true)}
      />
    </div>
  );
}
