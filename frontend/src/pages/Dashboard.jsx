import { useState, useEffect, useMemo } from "react";
import { Menu } from "lucide-react";
import {
  RiAddLine,
  RiAlertLine,
  RiCheckboxCircleLine,
  RiInboxArchiveLine,
  RiPulseLine,
} from "@remixicon/react";
import { Drawer } from "@lucasmarkes/hairline/react";
import { useNavigate } from "react-router-dom";
import { useUser, useOrganization } from "@clerk/react";
import CreateProjectModal from "../components/CreateProjectModal";
import { api } from "../lib/api";
import posthog from "../lib/posthog";
import { DashboardSkeleton } from "../components/skeletons/PageSkeletons";
import { useDeferredSkeleton } from "../hooks/useDeferredSkeleton";
import { useTheme } from "../contexts/ThemeContext";
import { playUiSound } from "../lib/sound";
import {
  getCachedWorkspaceMembers,
  getCachedWorkspaceRole,
  setCachedWorkspaceRole,
  resolveWorkspaceUserRole,
  canUserManageProjects,
  canUserViewAnalytics,
  canUserViewTeam,
} from "../lib/workspacePermissions";
import RoleAccessNotice from "../components/RoleAccessNotice";
import { Button } from "@/components/base/buttons/button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { StatCards } from "@/components/application/dashboard/stat-cards";
import {
  DeliveryCadenceCard,
  ProjectHealthCard,
  VelocityTrendCard,
  WorkflowFunnelCard,
} from "@/components/dashboard/DashboardOverviewCards";

export default function Dashboard() {
  const { effectiveTheme } = useTheme();
  const { user, isLoaded: isUserLoaded, isSignedIn } = useUser();
  const { organization, membership } = useOrganization();
  const navigate = useNavigate();

  const scopeKey = user?.id ? `${user.id}:${organization?.id || "personal"}` : null;

  const [summary, setSummary] = useState(() => {
    const fromApiCache = api.getCached("/workspaces/current/summary");
    if (fromApiCache) return fromApiCache;
    if (!scopeKey) return null;
    try {
      localStorage.removeItem("kriri:cache:dashboard_summary");
      const cached = localStorage.getItem(`kriri:cache:dashboard_summary:${scopeKey}`);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const [analytics, setAnalytics] = useState(() => {
    const fromApiCache = api.getCached("/workspaces/current/analytics");
    if (fromApiCache) return fromApiCache;
    if (!scopeKey) return null;
    try {
      localStorage.removeItem("kriri:cache:dashboard_analytics");
      const cached = localStorage.getItem(`kriri:cache:dashboard_analytics:${scopeKey}`);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(() =>
    typeof window !== "undefined" &&
    import.meta.env.DEV &&
    (window.__AUDIT_MOCK_AUTH__ ||
      window.localStorage.getItem("audit_mock_auth") === "true")
      ? false
      : !summary && !analytics,
  );
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState(() => {
    const cachedRole = getCachedWorkspaceRole(organization?.id, user?.id);
    if (cachedRole) return cachedRole;
    return resolveWorkspaceUserRole({
      members: getCachedWorkspaceMembers(organization?.id),
      user,
      organization,
      membership,
    });
  });
  const [timeRange, setTimeRange] = useState("30 days");

  useEffect(() => {
    if (!scopeKey) {
      if (
        api.getCached("/workspaces/current/summary") ||
        api.getCached("/workspaces/current/analytics")
      ) {
        return;
      }
      setSummary(null);
      setAnalytics(null);
      return;
    }
    try {
      localStorage.removeItem("kriri:cache:dashboard_summary");
      localStorage.removeItem(`kriri:cache:dashboard_summary:${scopeKey}`);
      localStorage.removeItem("kriri:cache:dashboard_analytics");
      const cachedSum = localStorage.getItem(`kriri:cache:dashboard_summary_v2:${scopeKey}`);
      if (cachedSum) setSummary(JSON.parse(cachedSum));
      const cachedAna = localStorage.getItem(`kriri:cache:dashboard_analytics:${scopeKey}`);
      if (cachedAna) setAnalytics(JSON.parse(cachedAna));
    } catch {
      // Keep existing state if JSON parse fails
    }
  }, [scopeKey]);

  const canManageProjects = canUserManageProjects(currentUserRole);
  const canViewAnalytics = organization ? canUserViewAnalytics(currentUserRole) : true;

  useEffect(() => {
    const cachedMembers = getCachedWorkspaceMembers(organization?.id);
    const immediateRole =
      getCachedWorkspaceRole(organization?.id, user?.id) ||
      resolveWorkspaceUserRole({
        members: cachedMembers,
        user,
        organization,
        membership,
      });
    if (immediateRole) {
      setCurrentUserRole(immediateRole);
    }

    if (!isUserLoaded || !isSignedIn || !user) {
      if (
        typeof window !== "undefined" &&
        import.meta.env.DEV &&
        (window.__AUDIT_MOCK_AUTH__ ||
          window.localStorage.getItem("audit_mock_auth") === "true")
      ) {
        setLoading(false);
      }
      return;
    }

    let isActive = true;
    const fetchRole = async () => {
      if (!organization) {
        if (isActive) setCurrentUserRole("Owner");
        return;
      }
      try {
        const wsData = await api.get("/workspaces/current", { ttl: 30000 }).catch(() => null);
        const serverRole = resolveWorkspaceUserRole({
          workspace: wsData,
          user,
          organization,
          membership,
        });
        if (isActive && serverRole) {
          setCachedWorkspaceRole(organization.id, user?.id, serverRole);
          setCurrentUserRole(serverRole);
        }
        if (!canUserViewTeam(serverRole || currentUserRole)) {
          return;
        }
        const response = await api.get(`/workspaces/${organization.id}/members`, {
          ttl: 300000,
        });
        if (!isActive) return;
        const mems = Array.isArray(response)
          ? response
          : response?.data?.members || [];
        api.setCached(`/workspaces/${organization.id}/members`, mems);
        const resolvedRole = resolveWorkspaceUserRole({
          workspace: wsData,
          members: mems,
          user,
          organization,
          membership,
        });
        if (resolvedRole) {
          setCachedWorkspaceRole(organization.id, user?.id, resolvedRole);
          setCurrentUserRole(resolvedRole);
        }
      } catch (err) {
        if (isActive && err.name !== "AbortError" && !err.message?.includes("Unauthorized")) {
          console.error("Failed to fetch role", err);
        }
      }
    };
    fetchRole();
    return () => {
      isActive = false;
    };
  }, [organization?.id, membership?.role, isUserLoaded, isSignedIn, user?.id]);

  useEffect(() => {
    if (!isUserLoaded || !isSignedIn || !user) {
      if (
        typeof window !== "undefined" &&
        import.meta.env.DEV &&
        (window.__AUDIT_MOCK_AUTH__ ||
          window.localStorage.getItem("audit_mock_auth") === "true")
      ) {
        setLoading(false);
      }
      return;
    }

    let isCurrent = true;
    const fetchData = async () => {
      try {
        if (!summary && !analytics) setLoading(true);
        const [sumRes, anaRes] = await Promise.all([
          api.get("/workspaces/current/summary", { noCache: true }).catch(() => null),
          canViewAnalytics
            ? api.get("/workspaces/current/analytics", { noCache: true }).catch(() => null)
            : Promise.resolve(null),
        ]);
        if (!isCurrent) return;
        if (sumRes) {
          setSummary(sumRes);
          if (scopeKey) {
            try {
              localStorage.setItem(
                `kriri:cache:dashboard_summary_v2:${scopeKey}`,
                JSON.stringify(sumRes),
              );
            } catch {}
          }
        }
        if (anaRes) {
          setAnalytics(anaRes);
          if (scopeKey) {
            try {
              localStorage.setItem(
                `kriri:cache:dashboard_analytics:${scopeKey}`,
                JSON.stringify(anaRes),
              );
            } catch {}
          }
        }
      } catch (err) {
        console.error("Error fetching dashboard data:", err);
      } finally {
        if (isCurrent) {
          setLoading(false);
        }
      }
    };
    fetchData();

    return () => {
      isCurrent = false;
    };
  }, [organization?.id, isUserLoaded, isSignedIn, user?.id]);

  useEffect(() => {
    posthog.capture("dashboard_viewed");
  }, []);

  const velocityBuckets = useMemo(() => {
    return (
      analytics?.velocity?.[timeRange] ||
      analytics?.velocitySeries?.[timeRange] ||
      []
    );
  }, [analytics, timeRange]);

  const chartData = useMemo(() => {
    if (velocityBuckets.length > 0) {
      return velocityBuckets.map((bucket, index) => ({
        key: String(index),
        label: bucket.date || `Period ${index + 1}`,
        axisLabel: bucket.date ? bucket.date : `${index + 1}`,
        values: {
          completed: Number(bucket.completed) || 0,
          created: Number(bucket.created) || 0,
        },
      }));
    }
    return [
      { key: "0", label: "Mon", axisLabel: "Mon", values: { completed: 4, created: 2 } },
      { key: "1", label: "Tue", axisLabel: "Tue", values: { completed: 6, created: 3 } },
      { key: "2", label: "Wed", axisLabel: "Wed", values: { completed: 8, created: 5 } },
      { key: "3", label: "Thu", axisLabel: "Thu", values: { completed: 5, created: 2 } },
      { key: "4", label: "Fri", axisLabel: "Fri", values: { completed: 9, created: 4 } },
      { key: "5", label: "Sat", axisLabel: "Sat", values: { completed: 3, created: 1 } },
      { key: "6", label: "Sun", axisLabel: "Sun", values: { completed: 7, created: 3 } },
    ];
  }, [velocityBuckets]);

  const totalPeriodCompleted = useMemo(
    () => velocityBuckets.reduce((acc, b) => acc + (Number(b.completed) || 0), 0),
    [velocityBuckets],
  );

  const totalPeriodCreated = useMemo(
    () => velocityBuckets.reduce((acc, b) => acc + (Number(b.created) || 0), 0),
    [velocityBuckets],
  );

  const showSkeleton = useDeferredSkeleton(loading && !summary && !analytics, 180);

  if (showSkeleton) {
    return <DashboardSkeleton />;
  }

  const hasData =
    (summary && summary.activeProjectCount > 0) ||
    (analytics && analytics.stats?.totalProjects > 0);

  if (loading && !hasData) {
    return null;
  }

  if (!hasData) {
    return (
      <div className="flex flex-col min-h-full relative w-full">
        <div className="flex items-center justify-between gap-3 min-h-[38px] mb-1 sm:mb-2 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-nav"))}
              className="md:hidden p-1.5 -ml-1 text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white rounded-md hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <h1 className="text-base font-semibold tracking-tight text-foreground truncate">
              Dashboard
            </h1>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center flex-1 max-w-sm mx-auto text-center gap-6 mt-6 sm:mt-10">
          <div className="w-64 h-64 flex items-center justify-center relative overflow-visible">
            <Drawer
              theme={effectiveTheme}
              intensity={0.7}
              className="w-full h-full text-zinc-400 dark:text-text-muted opacity-80"
            />
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-foreground tracking-tight">
              Create your first project
            </h2>
            <p className="text-[14px] text-text-muted leading-relaxed">
              Projects group your tasks, milestones, and team members together.
              Get started by creating a new project.
            </p>
          </div>

          {canManageProjects && (
            <Button
              variant="primary"
              size="medium"
              leadingIcon={RiAddLine}
              onClick={() => setIsCreateModalOpen(true)}
            >
              New Project
            </Button>
          )}
        </div>
        <CreateProjectModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onProjectCreated={() => navigate("/projects")}
        />
      </div>
    );
  }

  const totalProjects =
    analytics?.stats?.totalProjects ??
    summary?.stats?.totalProjects ??
    summary?.activeProjectCount ??
    0;
  const inProgressProjects =
    analytics?.stats?.inProgressProjects ?? summary?.stats?.inProgressProjects ?? 0;
  const onTrackProjects =
    summary?.healthDistribution?.onTrack ?? analytics?.projectHealth?.onTrack ?? 0;
  const onTrackRate =
    summary?.healthDistribution?.onTrackRate ??
    (totalProjects > 0 ? Math.round((onTrackProjects / totalProjects) * 100) : 100);

  const totalIssues =
    analytics?.stats?.totalIssues ?? summary?.statusDistribution?.total ?? 0;
  const completedIssues =
    analytics?.stats?.completedIssues ?? summary?.statusDistribution?.done ?? 0;
  const activeIssues =
    analytics?.stats?.activeIssues ?? summary?.priorityDistribution?.totalActive ?? 0;
  const issueCompletionRate =
    analytics?.stats?.completionRate ??
    (totalIssues > 0 ? Math.round((completedIssues / totalIssues) * 100) : 0);
  const overdueCount =
    summary?.stats?.overdue ?? analytics?.stats?.overdueIssues ?? 0;
  const dueTodayCount = summary?.stats?.dueToday ?? 0;
  const pendingAttentionCount = overdueCount + dueTodayCount;

  const rawStatusDist = summary?.statusDistribution;
  const funnelSlices = [
    { id: "done", label: "Done", value: rawStatusDist?.done ?? completedIssues, color: "#10b981" },
    { id: "in-review", label: "In Review", value: rawStatusDist?.inReview ?? 0, color: "#22c55e" },
    { id: "in-progress", label: "Progress", value: rawStatusDist?.inProgress ?? (summary?.stats?.inProgress || 0), color: "#f59e0b" },
    { id: "overdue", label: "Overdue", value: overdueCount, color: "#ef4444" },
    { id: "backlog", label: "Backlog", value: rawStatusDist?.backlog ?? 0, color: "#64748b" },
    { id: "todo", label: "Todo", value: rawStatusDist?.todo ?? activeIssues, color: "#5e6ad2" },
  ];

  const shortWindowLabel = timeRange.replace(" days", "d");
  const dashboardStats = [
    {
      icon: RiInboxArchiveLine,
      label: "Open issues",
      value: activeIssues.toLocaleString("en-US"),
      tone: "orange",
      hint: "Active issues currently open across your workspace",
      caption: `${completedIssues} shipped`,
      delta: `${issueCompletionRate}% done`,
      deltaColor: issueCompletionRate >= 20 ? "lime" : "neutral",
      onClick: () => navigate("/tasks"),
    },
    {
      icon: RiPulseLine,
      label: `Shipped (${shortWindowLabel})`,
      value: totalPeriodCompleted.toLocaleString("en-US"),
      tone: "blue",
      hint: `Issues completed over the last ${timeRange}`,
      caption: `${totalPeriodCreated} logged`,
      delta: `+${totalPeriodCompleted}`,
      deltaColor: totalPeriodCompleted > 0 ? "lime" : "neutral",
      onClick: () => navigate("/analytics"),
    },
    {
      icon: RiCheckboxCircleLine,
      label: "Active projects",
      value: totalProjects.toLocaleString("en-US"),
      tone: "emerald",
      hint: "Total active projects and current portfolio health",
      caption: `${inProgressProjects} active`,
      delta: `${onTrackRate}% healthy`,
      deltaColor: onTrackRate >= 70 ? "lime" : "rose",
      onClick: () => navigate("/projects"),
    },
    {
      icon: RiAlertLine,
      label: "Needs attention",
      value: pendingAttentionCount.toLocaleString("en-US"),
      tone: overdueCount > 0 ? "rose" : "orange",
      hint: "Overdue issues plus tasks due today",
      caption: `${dueTodayCount} due today`,
      delta: `${overdueCount} overdue`,
      deltaColor: overdueCount > 0 ? "rose" : "lime",
      trend: overdueCount > 0 ? "up" : "down",
      onClick: () => navigate("/tasks"),
    },
  ];

  const handleRangeChange = (keys) => {
    const next = Array.from(keys)[0];
    if (next && next !== timeRange) {
      playUiSound("select");
      setTimeRange(String(next));
    }
  };

  return (
    <div className="flex flex-col min-h-full relative w-full">
      <div className="flex flex-col gap-5 w-full pb-24 md:pb-12">
        {/* Clean Loopo Page Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-nav"))}
              className="md:hidden p-1.5 -ml-1 mt-0.5 sm:mt-0 text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white rounded-md hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <div className="min-w-0">
              <h1 className="text-[22px] sm:text-[24px] leading-tight font-semibold tracking-[-0.02em] text-foreground truncate">
                Dashboard
              </h1>
              <p className="text-[13.5px] sm:text-[14px] text-zinc-500 dark:text-[#8a8f98] truncate tabular-nums mt-0.5">
                {totalProjects} projects · {activeIssues} open issues · {completedIssues} shipped
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <SegmentedControl
              aria-label="Dashboard timeframe"
              selectedKeys={[timeRange]}
              onSelectionChange={handleRangeChange}
            >
              <SegmentedControlItem id="7 days">7D</SegmentedControlItem>
              <SegmentedControlItem id="30 days">30D</SegmentedControlItem>
              <SegmentedControlItem id="90 days">90D</SegmentedControlItem>
            </SegmentedControl>

            {canManageProjects && (
              <Button
                variant="primary"
                size="small"
                leadingIcon={RiAddLine}
                className="!rounded-full px-3.5"
                onClick={() => setIsCreateModalOpen(true)}
              >
                <span className="hidden sm:inline">New Project</span>
                <span className="sm:hidden">New</span>
              </Button>
            )}
          </div>
        </header>

        {organization && !canManageProjects && (
          <RoleAccessNotice role={currentUserRole} variant="banner" />
        )}

        {/* Row 1: BoardUI Footer StatCards */}
        <StatCards variant="footer" stats={dashboardStats} />

        {/* Row 2: Delivery Velocity Curve (7 cols) + Active Project Health (5 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 flex flex-col">
            <VelocityTrendCard
              chartData={chartData}
              totalCompleted={totalPeriodCompleted}
              totalCreated={totalPeriodCreated}
              timeRange={timeRange}
            />
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <ProjectHealthCard
              recentProjects={summary?.recentProjects || []}
              healthDist={summary?.healthDistribution || {}}
              totalProjects={totalProjects}
              onTrackRate={onTrackRate}
              onOpenProject={(slug) => navigate(`/projects/${slug}`)}
              onViewProjects={() => navigate("/projects")}
            />
          </div>
        </div>

        {/* Row 3: Delivery Cadence Matrix (6 cols) + Workflow Pipeline Wheel (6 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-6 flex flex-col">
            <DeliveryCadenceCard
              priorityDist={summary?.priorityDistribution || {}}
              cycleTime={analytics?.diagnostics?.cycleTime || null}
              milestoneStats={summary?.milestoneStats || {}}
              healthDist={summary?.healthDistribution || {}}
              onViewTasks={() => navigate("/tasks")}
            />
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <WorkflowFunnelCard
              slices={funnelSlices}
              completionRate={issueCompletionRate}
              activeIssues={activeIssues}
              completedIssues={completedIssues}
              totalIssues={totalIssues}
              attentionCount={pendingAttentionCount}
              onReviewTasks={() => navigate("/tasks")}
            />
          </div>
        </div>
      </div>

      <CreateProjectModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onProjectCreated={() => navigate("/projects")}
      />
    </div>
  );
}
