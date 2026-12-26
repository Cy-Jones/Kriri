import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  useCallback,
  startTransition,
  memo,
} from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Diamond,
  Layers,
} from "lucide-react";
import { getAvatarColor, getInitial } from "../../lib/avatarUtils";
import { getPriorityIcon } from "../../components/PriorityPicker";
import {
  getStatusIcon,
  normalizeProjectStatus,
} from "../../components/StatusPicker";
import { getHealthIcon } from "../../components/HealthPicker";
import ActionTooltip from "../../components/ActionTooltip";
import { ProjectsEmptyIcon } from "../../components/EmptyStateIcons";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";

const MS_PER_DAY = 86400000;
const DEFAULT_SIDEBAR_WIDTH = 396;
const MIN_SIDEBAR_WIDTH = 280;
const MAX_SIDEBAR_WIDTH = 560;
const HEADER_HEIGHT = 54;
const ROW_HEIGHT = 48;

const ZOOM_LEVELS = ["Week", "Month", "Quarter", "Year"];

const ZOOM_SETTINGS = {
  Week: { pxPerDay: 44, tickMode: "day" },
  Month: { pxPerDay: 20, tickMode: "2day" },
  Quarter: { pxPerDay: 9.5, tickMode: "week" },
  Year: { pxPerDay: 4.5, tickMode: "halfMonth" },
};

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Parse YYYY-MM-DD or ISO timestamps to local midnight ms consistently. */
function parseLocalDayMs(value) {
  if (!value) return NaN;
  if (typeof value === "string") {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (match) {
      return new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
      ).getTime();
    }
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return NaN;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function getTodayLocalMs() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function formatShortDate(ms) {
  if (!Number.isFinite(ms)) return "—";
  const d = new Date(ms);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

function formatMonthYear(date) {
  return `${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function toIsoDateOnly(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getISOWeekNumber(ms) {
  const d = new Date(ms);
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil(((utc - yearStart) / MS_PER_DAY + 1) / 7);
}

function formatDurationDays(days) {
  if (days < 14) return `${days}d`;
  const weeks = Math.round(days / 7);
  if (weeks < 9) return `${weeks}w`;
  return `${Math.max(1, Math.round(days / 30))}mo`;
}

function getBarVisualTone(project) {
  const status = project.status;
  const health = project.health;

  if (status === "Completed" || status === "Done") {
    return {
      barBg: "bg-[#eef0ff] dark:bg-[#1b1d33]",
      barBorder: "border-[#5e6ad2]/35 dark:border-[#6e7bf2]/40",
      barFill: "bg-[#5e6ad2]/15 dark:bg-[#6e7bf2]/20",
      barStripe: "bg-[#5e6ad2] dark:bg-[#6e7bf2]",
      dot: "bg-[#5e6ad2]",
    };
  }
  if (status === "Paused" || status === "Canceled") {
    return {
      barBg: "bg-zinc-100/90 dark:bg-[#191a1f]",
      barBorder: "border-zinc-300/80 dark:border-white/10",
      barFill: "bg-zinc-400/15 dark:bg-white/[0.06]",
      barStripe: "bg-zinc-400 dark:bg-zinc-500",
      dot: "bg-zinc-400",
    };
  }
  if (health === "Off Track") {
    return {
      barBg: "bg-rose-50/90 dark:bg-[#241519]",
      barBorder: "border-rose-500/30 dark:border-rose-400/30",
      barFill: "bg-rose-500/12 dark:bg-rose-500/18",
      barStripe: "bg-rose-500",
      dot: "bg-rose-500",
    };
  }
  if (health === "At Risk") {
    return {
      barBg: "bg-amber-50/90 dark:bg-[#231d14]",
      barBorder: "border-amber-500/30 dark:border-amber-400/30",
      barFill: "bg-amber-500/14 dark:bg-amber-500/18",
      barStripe: "bg-amber-500",
      dot: "bg-amber-500",
    };
  }
  if (
    health === "On Track" ||
    status === "In Progress" ||
    status === "In Review"
  ) {
    return {
      barBg: "bg-white dark:bg-[#161c1a]",
      barBorder: "border-emerald-600/25 dark:border-emerald-400/25",
      barFill: "bg-emerald-500/14 dark:bg-emerald-500/18",
      barStripe: "bg-emerald-500",
      dot: "bg-emerald-500",
    };
  }
  return {
    barBg: "bg-white dark:bg-[#18191e]",
    barBorder: "border-black/[0.11] dark:border-white/[0.12]",
    barFill: "bg-black/[0.05] dark:bg-white/[0.07]",
    barStripe: "bg-zinc-500 dark:bg-zinc-400",
    dot: "bg-zinc-400",
  };
}

// ============================================================================
// ISOLATED HOVER DETAIL POPOVER STORE (Zero Parent Re-renders on Row Hover)
// ============================================================================
const EMPTY_HOVER = { project: null, x: 0, y: 0, startMs: 0, dueMs: 0 };
let hoverState = EMPTY_HOVER;
let hoverTimer = null;
const hoverListeners = new Set();

function emitHover() {
  for (const listener of hoverListeners) {
    listener(hoverState);
  }
}

function scheduleHoverCard(project, x, y, startMs, dueMs) {
  if (hoverTimer !== null) {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  }
  if (!project) return;
  const next = { project, x, y, startMs, dueMs };
  if (hoverState.project) {
    hoverState = next;
    emitHover();
    return;
  }
  hoverTimer = setTimeout(() => {
    hoverTimer = null;
    hoverState = next;
    emitHover();
  }, 160);
}

function clearHoverCard(projectId) {
  if (hoverTimer !== null) {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  }
  if (!hoverState.project) return;
  if (projectId && hoverState.project.id !== projectId) return;
  hoverState = EMPTY_HOVER;
  emitHover();
}

function TimelineHoverCard({ showDates }) {
  const [state, setState] = useState(hoverState);
  const cardRef = useRef(null);

  useEffect(() => {
    hoverListeners.add(setState);
    return () => {
      hoverListeners.delete(setState);
    };
  }, []);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!state.project || !el) return;
    const rect = el.getBoundingClientRect();
    const pad = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = state.x + 16;
    let top = state.y + 14;
    if (left + rect.width > vw - pad) {
      left = Math.max(pad, state.x - rect.width - 14);
    }
    if (top + rect.height > vh - pad) {
      top = Math.max(pad, state.y - rect.height - 14);
    }
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    el.style.visibility = "visible";
  });

  if (!state.project || typeof document === "undefined") return null;

  const { project, startMs, dueMs } = state;
  const progress = Math.max(0, Math.min(100, Number(project.progress) || 0));
  const durationDays = Math.max(1, Math.round((dueMs - startMs) / MS_PER_DAY));
  const milestones = Array.isArray(project.milestones) ? project.milestones : [];
  const completedMilestones = milestones.filter(
    (m) => m.status === "Done" || m.status === "Completed",
  ).length;

  return createPortal(
    <div
      ref={cardRef}
      style={{ left: -9999, top: -9999, visibility: "hidden" }}
      className="fixed z-[9998] w-[276px] rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#1a1b20] shadow-2xl p-3.5 text-[12px] text-foreground pointer-events-none select-none flex flex-col gap-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {project.identifier && (
            <div className="text-[10.5px] font-mono text-text-muted mb-0.5">
              {project.identifier}
            </div>
          )}
          <div className="font-semibold text-[13px] leading-snug text-foreground line-clamp-2">
            {project.name}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0 pt-0.5">
          {getPriorityIcon(project.priority || "No priority")}
          {getStatusIcon(normalizeProjectStatus(project.status))}
        </div>
      </div>

      {project.description && (
        <p className="text-[11.5px] text-text-muted line-clamp-2 leading-relaxed">
          {project.description.split("\n\n")[0]}
        </p>
      )}

      {showDates && (
        <div className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.04] dark:border-white/[0.04]">
          <span className="font-medium text-foreground">
            {formatShortDate(startMs)} → {formatShortDate(dueMs)}
          </span>
          <span className="font-mono text-text-muted">
            {formatDurationDays(durationDays)}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/[0.06] dark:border-white/[0.06]">
        <div className="flex items-center gap-1.5 min-w-0">
          {project.lead ? (
            <>
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white uppercase overflow-hidden shrink-0 ${getAvatarColor(project.lead.name, project.lead.email)}`}
              >
                {project.lead.avatar_url ? (
                  <img
                    src={project.lead.avatar_url}
                    alt={project.lead.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitial(project.lead.name, project.lead.email)
                )}
              </div>
              <span className="text-[11.5px] text-text-muted truncate">
                {project.lead.name}
              </span>
            </>
          ) : (
            <span className="text-[11.5px] text-text-muted">Unassigned</span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {milestones.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[10.5px] text-text-muted font-mono">
              <Diamond size={10} className="text-amber-500" />
              {completedMilestones}/{milestones.length}
            </span>
          )}
          <span className="text-[11px] font-mono font-semibold text-foreground">
            {progress}%
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ============================================================================
// TIMELINE PROJECT ROW (Memoized, Single Row Locking Left Pane & Right Track)
// ============================================================================
const TimelineProjectRow = memo(function TimelineProjectRow({
  project,
  rowIndex,
  properties,
  showProjectList,
  showMilestones,
  sidebarWidth,
  trackWidthPx,
  rangeStartMs,
  pxPerDay,
  canManageProjects,
  onUpdateProject,
  onNavigateProject,
}) {
  const [dragDelta, setDragDelta] = useState(null); // { dStartDays, dDueDays }
  const didDragRef = useRef(false);

  const fallbackStartMs = useMemo(
    () => getTodayLocalMs() - 14 * MS_PER_DAY + (rowIndex % 8) * 5 * MS_PER_DAY,
    [rowIndex],
  );
  const rawStartMs = parseLocalDayMs(project.start_date);
  const rawDueMs = parseLocalDayMs(project.due_date);

  const baseStartMs = Number.isFinite(rawStartMs) ? rawStartMs : fallbackStartMs;
  const baseDueMs = Number.isFinite(rawDueMs)
    ? Math.max(baseStartMs + MS_PER_DAY, rawDueMs)
    : baseStartMs + 35 * MS_PER_DAY;

  const effectiveStartMs =
    baseStartMs + (dragDelta ? dragDelta.dStartDays * MS_PER_DAY : 0);
  const effectiveDueMs =
    baseDueMs + (dragDelta ? dragDelta.dDueDays * MS_PER_DAY : 0);

  const barLeftPx = Math.max(
    4,
    ((effectiveStartMs - rangeStartMs) / MS_PER_DAY) * pxPerDay,
  );
  const rawWidthPx =
    ((effectiveDueMs - effectiveStartMs) / MS_PER_DAY) * pxPerDay;
  const barWidthPx = Math.max(24, rawWidthPx);

  const tone = getBarVisualTone(project);
  const progress = Math.max(0, Math.min(100, Number(project.progress) || 0));

  const startBarInteraction = (e, mode) => {
    if (!canManageProjects || e.button !== 0) return;
    e.stopPropagation();
    clearHoverCard(null);
    didDragRef.current = false;

    const startClientX = e.clientX;
    let latestDelta = { dStartDays: 0, dDueDays: 0 };

    const onMove = (moveEvent) => {
      const dx = moveEvent.clientX - startClientX;
      if (!didDragRef.current && Math.abs(dx) < 4) return;
      didDragRef.current = true;
      const deltaDays = Math.round(dx / pxPerDay);

      if (mode === "move") {
        latestDelta = { dStartDays: deltaDays, dDueDays: deltaDays };
      } else if (mode === "resize-start") {
        const maxDelta =
          Math.round((baseDueMs - baseStartMs) / MS_PER_DAY) - 1;
        latestDelta = {
          dStartDays: Math.min(deltaDays, maxDelta),
          dDueDays: 0,
        };
      } else if (mode === "resize-end") {
        const minDelta =
          -(Math.round((baseDueMs - baseStartMs) / MS_PER_DAY) - 1);
        latestDelta = {
          dStartDays: 0,
          dDueDays: Math.max(deltaDays, minDelta),
        };
      }
      setDragDelta({ ...latestDelta });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (
        didDragRef.current &&
        (latestDelta.dStartDays !== 0 || latestDelta.dDueDays !== 0)
      ) {
        const nextStart = toIsoDateOnly(
          baseStartMs + latestDelta.dStartDays * MS_PER_DAY,
        );
        const nextDue = toIsoDateOnly(
          baseDueMs + latestDelta.dDueDays * MS_PER_DAY,
        );
        onUpdateProject?.(project.id, {
          start_date: nextStart,
          due_date: nextDue,
        });
      }
      setDragDelta(null);
      setTimeout(() => {
        didDragRef.current = false;
      }, 60);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleRowClick = () => {
    if (didDragRef.current) return;
    clearHoverCard(null);
    onNavigateProject(project);
  };

  const isWideBar = barWidthPx >= 215;
  const isMediumBar = barWidthPx >= 95 && barWidthPx < 215;
  const isNarrowBar = barWidthPx < 95;
  const positionedMilestones = useMemo(() => {
    const list =
      showMilestones && Array.isArray(project.milestones)
        ? project.milestones
        : [];
    if (list.length === 0) return [];
    return list.map((m, mIdx) => {
      const mDateMs = parseLocalDayMs(m.due_date || m.target_date || m.date);
      const x = Number.isFinite(mDateMs)
        ? Math.max(4, ((mDateMs - rangeStartMs) / MS_PER_DAY) * pxPerDay)
        : barLeftPx +
          barWidthPx * ((mIdx + 1) / Math.max(2, list.length + 1));
      return {
        m,
        mIdx,
        x,
        mDateLabel: Number.isFinite(mDateMs) ? formatShortDate(mDateMs) : null,
      };
    });
  }, [
    showMilestones,
    project.milestones,
    rangeStartMs,
    pxPerDay,
    barLeftPx,
    barWidthPx,
  ]);

  const maxTrailingMilestoneX = positionedMilestones.reduce(
    (max, item) => (item.x > max ? item.x : max),
    barLeftPx + barWidthPx,
  );

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleRowClick}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleRowClick(e);
        }
      }}
      className="flex items-stretch border-b border-black/[0.05] dark:border-white/[0.05] group/row cursor-pointer transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.025]"
      style={{ height: ROW_HEIGHT }}
    >
      {/* Sticky Left Project Column Cell */}
      {showProjectList && (
        <div
          style={{ width: sidebarWidth, minWidth: sidebarWidth }}
          className="sticky left-0 z-[25] shrink-0 bg-background border-r border-black/[0.08] dark:border-white/[0.08] px-4 flex items-center justify-between gap-2.5 relative overflow-hidden"
        >
          <div className="pointer-events-none absolute inset-0 bg-transparent group-hover/row:bg-black/[0.02] dark:group-hover/row:bg-white/[0.025] transition-colors" />

          {/* Project Icon + Title + Optional Subline */}
          <div className="relative z-10 flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0">
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="text-[#e95454]"
              >
                <path
                  d="M7 1L12.5 4.17742V10.5323L7 13.7097L1.5 10.5323V4.17742L7 1Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <circle cx="7" cy="7.35484" r="2" fill="currentColor" />
              </svg>
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="font-medium text-[13px] leading-tight text-foreground truncate">
                {project.name}
              </span>
              {(properties?.id || properties?.due_date) && (
                <span className="text-[10.5px] leading-tight text-text-muted truncate mt-0.5 font-mono">
                  {properties?.id && (project.identifier || `PRJ-${project.id}`)}
                  {properties?.id && properties?.due_date ? " · " : ""}
                  {properties?.due_date &&
                    `${formatShortDate(effectiveStartMs)} → ${formatShortDate(effectiveDueMs)}`}
                </span>
              )}
            </div>
          </div>

          {/* Compact Metadata Icons Cluster (Leaves Generous Title Width) */}
          <div className="relative z-10 flex items-center gap-1.5 shrink-0">
            {properties?.health && (
              <ActionTooltip label={`Health: ${project.health || "No updates"}`}>
                <span className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.06]">
                  {getHealthIcon(project.health || "No updates")}
                </span>
              </ActionTooltip>
            )}
            {properties?.priority && (
              <ActionTooltip
                label={`Priority: ${project.priority || "No priority"}`}
              >
                <span className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.06]">
                  {getPriorityIcon(project.priority || "No priority")}
                </span>
              </ActionTooltip>
            )}
            {properties?.status && (
              <ActionTooltip label={`Status: ${normalizeProjectStatus(project.status)}`}>
                <span className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.06]">
                  {getStatusIcon(normalizeProjectStatus(project.status))}
                </span>
              </ActionTooltip>
            )}
            {properties?.lead && (
              <ActionTooltip
                label={
                  project.lead?.name
                    ? `Lead: ${project.lead.name}`
                    : "Unassigned"
                }
              >
                {project.lead ? (
                  <div
                    className={`w-[22px] h-[22px] rounded-full flex items-center justify-center text-[9.5px] font-bold text-white uppercase overflow-hidden shrink-0 ring-1 ring-black/[0.06] dark:ring-white/[0.08] ${getAvatarColor(project.lead.name, project.lead.email)}`}
                  >
                    {project.lead.avatar_url ? (
                      <img
                        src={project.lead.avatar_url}
                        alt={project.lead.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      getInitial(project.lead.name, project.lead.email)
                    )}
                  </div>
                ) : (
                  <div className="w-[22px] h-[22px] rounded-full border border-dashed border-black/20 dark:border-white/15 shrink-0" />
                )}
              </ActionTooltip>
            )}
            {properties?.progress && (
              <span className="text-[11px] font-mono font-medium text-text-muted w-8 text-right tabular-nums">
                {progress}%
              </span>
            )}
          </div>
        </div>
      )}

      {/* Right Timeline Track */}
      <div
        style={{ width: trackWidthPx, minWidth: trackWidthPx }}
        className="relative shrink-0 flex items-center"
      >
        {/* Interactive Timeline Bar */}
        <div
          style={{ left: barLeftPx, width: barWidthPx }}
          onPointerDown={(e) => startBarInteraction(e, "move")}
          onPointerEnter={(e) =>
            scheduleHoverCard(
              project,
              e.clientX,
              e.clientY,
              effectiveStartMs,
              effectiveDueMs,
            )
          }
          onPointerMove={(e) => {
            if (hoverState.project?.id === project.id) {
              scheduleHoverCard(
                project,
                e.clientX,
                e.clientY,
                effectiveStartMs,
                effectiveDueMs,
              );
            }
          }}
          onPointerLeave={() => clearHoverCard(project.id)}
          className={`group/bar absolute h-[28px] rounded-[7px] border ${tone.barBg} ${tone.barBorder} z-[15] shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-none hover:shadow-md hover:border-black/20 dark:hover:border-white/25 transition-[border-color,box-shadow] flex items-center overflow-hidden ${
            canManageProjects ? "cursor-grab active:cursor-grabbing" : ""
          } ${dragDelta ? "ring-2 ring-accent/40 z-30 shadow-lg" : ""}`}
        >
          {/* Progress Fill Overlay */}
          <div
            className={`absolute left-0 top-0 bottom-0 pointer-events-none ${tone.barFill}`}
            style={{ width: `${progress}%` }}
          />
          {/* Subtle Bottom Progress Accent Line */}
          <div
            className={`absolute left-0 bottom-0 h-[2px] pointer-events-none ${tone.barStripe}`}
            style={{ width: `${progress}%` }}
          />

          {/* Inner Bar Content */}
          <div className="relative z-10 flex items-center gap-1.5 w-full px-2.5 min-w-0">
            <span className="shrink-0 flex items-center justify-center">
              {getStatusIcon(normalizeProjectStatus(project.status))}
            </span>
            {!isNarrowBar && (
              <span className="text-[11.5px] font-medium text-foreground truncate">
                {project.name}
              </span>
            )}
            {isWideBar && (
              <span className="ml-auto text-[10.5px] font-mono text-text-muted shrink-0 pl-1 tabular-nums">
                {progress}%
              </span>
            )}
          </div>

          {/* Left / Right Date Resize Handles (Visible on Hover when Editable) */}
          {canManageProjects && (
            <>
              <div
                onPointerDown={(e) => startBarInteraction(e, "resize-start")}
                onClick={(e) => e.stopPropagation()}
                className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize z-20 flex items-center justify-start pl-[2px] opacity-0 group-hover/bar:opacity-100 transition-opacity"
              >
                <div className="w-[2px] h-3 rounded-full bg-zinc-400 dark:bg-zinc-300" />
              </div>
              <div
                onPointerDown={(e) => startBarInteraction(e, "resize-end")}
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize z-20 flex items-center justify-end pr-[2px] opacity-0 group-hover/bar:opacity-100 transition-opacity"
              >
                <div className="w-[2px] h-3 rounded-full bg-zinc-400 dark:bg-zinc-300" />
              </div>
            </>
          )}
        </div>

        {/* Overflow / External Label for Narrow & Medium Bars (Prevents Truncated "A.. 100%") */}
        {(isNarrowBar || isMediumBar) && (
          <div
            style={{ left: barLeftPx + barWidthPx + 8 }}
            className="absolute z-[14] flex items-center gap-1.5 pointer-events-none select-none whitespace-nowrap"
          >
            {isNarrowBar && (
              <span className="text-[11.5px] font-medium text-foreground max-w-[210px] truncate">
                {project.name}
              </span>
            )}
            <span className="text-[10.5px] font-mono text-text-muted tabular-nums">
              {progress}%
            </span>
          </div>
        )}

        {/* Dragging Live Date Feedback Pill */}
        {dragDelta && (
          <div
            style={{ left: barLeftPx }}
            className="absolute -top-5 z-40 px-2 py-0.5 rounded-md bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[10px] font-mono font-semibold shadow-md whitespace-nowrap pointer-events-none"
          >
            {formatShortDate(effectiveStartMs)} →{" "}
            {formatShortDate(effectiveDueMs)}
          </div>
        )}

        {/* Baseline dashed connector when milestones extend beyond project bar end */}
        {maxTrailingMilestoneX > barLeftPx + barWidthPx + 6 && (
          <div
            style={{
              left: barLeftPx + barWidthPx,
              width: maxTrailingMilestoneX - (barLeftPx + barWidthPx),
              top: 38,
            }}
            className="absolute border-t border-dashed border-black/15 dark:border-white/15 pointer-events-none z-[13]"
          />
        )}

        {/* Date-Aligned Milestones Seated on Lower Bar Edge (Zero Text Collision) */}
        {positionedMilestones.map(({ m, mIdx, x, mDateLabel }) => {
          const isDoneM = m.status === "Done" || m.status === "Completed";
          const isInProgM = m.status === "In Progress";
          const mColor = isDoneM
            ? "bg-emerald-500"
            : isInProgM
              ? "bg-amber-500"
              : "bg-zinc-400 dark:bg-zinc-500";

          return (
            <ActionTooltip
              key={m.id || mIdx}
              label={`${m.name || "Milestone"} · ${m.status || "Pending"}${
                mDateLabel ? ` (${mDateLabel})` : ""
              }`}
              side="top"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{ left: x, top: 38 }}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-20 p-1 cursor-pointer group/ms"
              >
                <div
                  className={`w-[9px] h-[9px] rotate-45 rounded-[1.5px] ${mColor} ring-[1.5px] ring-background shadow-xs group-hover/ms:scale-125 transition-transform`}
                />
              </div>
            </ActionTooltip>
          );
        })}
      </div>
    </div>
  );
});

// ============================================================================
// MAIN TIMELINE VIEW RENDERER
// ============================================================================
export default memo(function TimelineViewRenderer({
  projects = [],
  config = {},
  groupProjects,
  sortProjects,
  collapsedGroups = {},
  toggleGroupCollapse,
  onUpdateProject,
  onUpdateZoom,
  timelineScrollRef,
  navigate,
  canManageProjects = true,
}) {
  const internalScrollRef = useRef(null);
  const scrollContainerRef = timelineScrollRef || internalScrollRef;

  const [localZoom, setLocalZoom] = useState(config.zoom || "Quarter");
  const zoom = config.zoom || localZoom || "Quarter";
  const grouping = config.grouping || "none";
  const ordering = config.ordering || "start_date";
  const showProjectList = config.showProjectList !== false;
  const showWeekNumbers = config.showWeekNumbers !== false;
  const showMilestones = config.showMilestones !== false;
  const showDependencies = Boolean(config.showDependencies);

  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const effectiveSidebarWidth = showProjectList ? sidebarWidth : 0;

  // Progressive initial row rendering matching ListViewRenderer performance
  const [renderLimit, setRenderLimit] = useState(32);
  useEffect(() => {
    if (projects.length <= renderLimit) return;
    const timer = setTimeout(() => {
      startTransition(() => {
        setRenderLimit((prev) => Math.min(prev + 32, projects.length));
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [projects.length, renderLimit]);

  const handleZoomSelect = useCallback(
    (nextZoom) => {
      setLocalZoom(nextZoom);
      if (onUpdateZoom) {
        onUpdateZoom(nextZoom);
      }
    },
    [onUpdateZoom],
  );

  // Compute real continuous timeline bounds covering active projects & Today
  const todayMs = useMemo(() => getTodayLocalMs(), []);
  const { pxPerDay, tickMode } = ZOOM_SETTINGS[zoom] || ZOOM_SETTINGS.Quarter;

  const { rangeStartMs, timelineWidthPx, months, ticks, todayX } =
    useMemo(() => {
      let minMs = todayMs;
      let maxMs = todayMs;

      for (let i = 0; i < projects.length; i++) {
        const p = projects[i];
        const s = parseLocalDayMs(p.start_date);
        const d = parseLocalDayMs(p.due_date);
        if (Number.isFinite(s) && s < minMs) minMs = s;
        if (Number.isFinite(d) && d > maxMs) maxMs = d;
        if (Array.isArray(p.milestones)) {
          for (let j = 0; j < p.milestones.length; j++) {
            const md = parseLocalDayMs(
              p.milestones[j].due_date || p.milestones[j].target_date,
            );
            if (Number.isFinite(md)) {
              if (md < minMs) minMs = md;
              if (md > maxMs) maxMs = md;
            }
          }
        }
      }

      // Clamp extreme outlier dates to ±24 months around Today
      const minLimit = todayMs - 365 * MS_PER_DAY;
      const maxLimit = todayMs + 540 * MS_PER_DAY;
      minMs = Math.max(minMs, minLimit);
      maxMs = Math.min(maxMs, maxLimit);

      const paddedStart = new Date(minMs - 14 * MS_PER_DAY);
      const startDate = new Date(
        paddedStart.getFullYear(),
        paddedStart.getMonth(),
        1,
      );

      const paddedEnd = new Date(Math.max(maxMs, todayMs) + 28 * MS_PER_DAY);
      const endDate = new Date(
        paddedEnd.getFullYear(),
        paddedEnd.getMonth() + 1,
        1,
      );

      const rStartMs = startDate.getTime();
      const rEndMs = endDate.getTime();
      const totalDays = Math.max(
        30,
        Math.round((rEndMs - rStartMs) / MS_PER_DAY),
      );
      const totalWidth = Math.max(960, Math.round(totalDays * pxPerDay));

      const todayDate = new Date(todayMs);
      const currentMonthKey = `${todayDate.getFullYear()}-${todayDate.getMonth()}`;

      // Month columns
      const monthList = [];
      let cursor = new Date(startDate);
      while (cursor.getTime() < rEndMs) {
        const nextMonth = new Date(
          cursor.getFullYear(),
          cursor.getMonth() + 1,
          1,
        );
        const mStartMs = cursor.getTime();
        const mDays = Math.round((nextMonth.getTime() - mStartMs) / MS_PER_DAY);
        const startX = ((mStartMs - rStartMs) / MS_PER_DAY) * pxPerDay;
        const widthPx = mDays * pxPerDay;
        const mKey = `${cursor.getFullYear()}-${cursor.getMonth()}`;

        monthList.push({
          key: mKey,
          label: `${SHORT_MONTHS[cursor.getMonth()].toUpperCase()} ${cursor.getFullYear()}`,
          shortLabel: formatMonthYear(cursor),
          startX,
          widthPx,
          isCurrentMonth: mKey === currentMonthKey,
        });
        cursor = nextMonth;
      }

      // Sub-ticks matching zoom level
      const tickList = [];
      if (tickMode === "day" || tickMode === "2day") {
        const step = tickMode === "day" ? 1 : 2;
        for (let dayMs = rStartMs; dayMs < rEndMs; dayMs += MS_PER_DAY) {
          const d = new Date(dayMs);
          const dayOfWeek = d.getDay();
          const dayOfMonth = d.getDate();
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
          const xPx = ((dayMs - rStartMs) / MS_PER_DAY) * pxPerDay;
          const isToday = dayMs === todayMs;
          const showLabel =
            tickMode === "day"
              ? true
              : dayOfMonth === 1 || dayOfMonth % step === 1;

          tickList.push({
            ms: dayMs,
            xPx,
            widthPx: pxPerDay,
            isWeekend,
            isToday,
            label: showLabel
              ? tickMode === "day"
                ? `${SHORT_DAYS[dayOfWeek][0]} ${dayOfMonth}`
                : String(dayOfMonth)
              : "",
          });
        }
      } else if (tickMode === "week") {
        // Align first tick to Monday on or after rStartMs
        let weekCursor = new Date(rStartMs);
        while (weekCursor.getDay() !== 1) {
          weekCursor = new Date(weekCursor.getTime() + MS_PER_DAY);
        }
        for (
          let wMs = weekCursor.getTime();
          wMs < rEndMs;
          wMs += 7 * MS_PER_DAY
        ) {
          const d = new Date(wMs);
          const xPx = ((wMs - rStartMs) / MS_PER_DAY) * pxPerDay;
          const wk = getISOWeekNumber(wMs);
          tickList.push({
            ms: wMs,
            xPx,
            widthPx: 7 * pxPerDay,
            isWeekend: false,
            isToday: todayMs >= wMs && todayMs < wMs + 7 * MS_PER_DAY,
            label: showWeekNumbers ? `W${wk} · ${d.getDate()}` : `${d.getDate()}`,
          });
        }
      } else {
        // halfMonth for Year zoom
        let cur = new Date(startDate);
        while (cur.getTime() < rEndMs) {
          const m1 = cur.getTime();
          const m15 = new Date(
            cur.getFullYear(),
            cur.getMonth(),
            15,
          ).getTime();
          tickList.push({
            ms: m1,
            xPx: ((m1 - rStartMs) / MS_PER_DAY) * pxPerDay,
            widthPx: 14 * pxPerDay,
            isWeekend: false,
            isToday: false,
            label: "1",
          });
          if (m15 < rEndMs) {
            tickList.push({
              ms: m15,
              xPx: ((m15 - rStartMs) / MS_PER_DAY) * pxPerDay,
              widthPx: 15 * pxPerDay,
              isWeekend: false,
              isToday: false,
              label: "15",
            });
          }
          cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
        }
      }

      const tX = Math.max(
        0,
        Math.min(totalWidth, ((todayMs - rStartMs) / MS_PER_DAY) * pxPerDay),
      );

      return {
        rangeStartMs: rStartMs,
        rangeEndMs: rEndMs,
        timelineWidthPx: totalWidth,
        months: monthList,
        ticks: tickList,
        todayX: tX,
      };
    }, [projects, todayMs, pxPerDay, tickMode, showWeekNumbers]);

  // Group and sort projects consistently
  const groupedTimeline = useMemo(() => {
    const grouped = groupProjects(projects, grouping);
    if (!sortProjects) return grouped;
    const sorted = {};
    for (const [k, items] of Object.entries(grouped)) {
      sorted[k] = sortProjects(items, ordering, "asc");
    }
    return sorted;
  }, [projects, grouping, groupProjects, sortProjects, ordering]);

  // Scroll Today into view helper
  const scrollToToday = useCallback(
    (smooth = true) => {
      const container = (timelineScrollRef || internalScrollRef).current;
      if (!container) return;
      const availableTrackWidth = Math.max(
        300,
        container.clientWidth - effectiveSidebarWidth,
      );
      const targetLeft = Math.max(0, todayX - availableTrackWidth * 0.34);
      container.scrollTo({
        left: targetLeft,
        behavior: smooth ? "smooth" : "auto",
      });
    },
    [timelineScrollRef, effectiveSidebarWidth, todayX],
  );

  // Auto-center Today cleanly on mount & zoom/scale changes (skip during sidebar resize)
  const prevCenteredKeyRef = useRef(null);
  useLayoutEffect(() => {
    const key = `${zoom}:${todayX}`;
    if (prevCenteredKeyRef.current !== key) {
      prevCenteredKeyRef.current = key;
      scrollToToday(false);
    }
  }, [zoom, todayX, scrollToToday]);

  const panTimeline = useCallback(
    (direction) => {
      const container = (timelineScrollRef || internalScrollRef).current;
      if (!container) return;
      const step = Math.max(
        260,
        (container.clientWidth - effectiveSidebarWidth) * 0.45,
      );
      container.scrollBy({
        left: direction * step,
        behavior: "smooth",
      });
    },
    [timelineScrollRef, effectiveSidebarWidth],
  );

  const handleNavigateProject = useCallback(
    (project) => {
      navigate(`/projects/${project.id}`, {
        state: {
          loadingTitle: project.name || project.title || "Project Details",
        },
      });
    },
    [navigate],
  );

  // Resize Left Sidebar Column Handler
  const handleSidebarResizeStart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    const onMove = (moveEvent) => {
      const next = Math.max(
        MIN_SIDEBAR_WIDTH,
        Math.min(MAX_SIDEBAR_WIDTH, startWidth + (moveEvent.clientX - startX)),
      );
      setSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleScroll = useCallback(
    (e) => {
      clearHoverCard(null);
      if (renderLimit < projects.length) {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
        if (scrollTop + clientHeight >= scrollHeight - 500) {
          startTransition(() => {
            setRenderLimit((prev) => Math.min(prev + 32, projects.length));
          });
        }
      }
    },
    [renderLimit, projects.length],
  );

  // Compute rendered rows & optional dependency connectors
  const { renderedBlocks, dependencyEdges, totalBodyHeight } = useMemo(() => {
    let budget = renderLimit;
    let yOffset = 0;
    const rowCoordById = new Map();
    const blocks = [];
    let globalRowIdx = 0;

    for (const [groupTitle, groupItems] of Object.entries(groupedTimeline)) {
      if (budget <= 0) break;
      const isCollapsed = Boolean(collapsedGroups[`timeline_${groupTitle}`]);
      const itemsToRender = isCollapsed ? [] : groupItems.slice(0, budget);
      if (!isCollapsed) {
        budget -= itemsToRender.length;
      }

      if (grouping !== "none") {
        yOffset += 36;
      }

      const rowEntries = itemsToRender.map((project) => {
        const currentY = yOffset + ROW_HEIGHT / 2;
        yOffset += ROW_HEIGHT;
        const idx = globalRowIdx++;
        const rawStart = parseLocalDayMs(project.start_date);
        const rawDue = parseLocalDayMs(project.due_date);
        const fallbackS =
          todayMs - 14 * MS_PER_DAY + (idx % 8) * 5 * MS_PER_DAY;
        const sMs = Number.isFinite(rawStart) ? rawStart : fallbackS;
        const dMs = Number.isFinite(rawDue)
          ? Math.max(sMs + MS_PER_DAY, rawDue)
          : sMs + 35 * MS_PER_DAY;
        const startX = Math.max(
          4,
          ((sMs - rangeStartMs) / MS_PER_DAY) * pxPerDay,
        );
        const endX =
          startX + Math.max(24, ((dMs - sMs) / MS_PER_DAY) * pxPerDay);
        rowCoordById.set(String(project.id), {
          startX,
          endX,
          y: currentY,
        });
        return { project, rowIndex: idx };
      });

      blocks.push({
        groupTitle,
        totalCount: groupItems.length,
        isCollapsed,
        rows: rowEntries,
      });
    }

    const edges = [];
    if (showDependencies) {
      for (const block of blocks) {
        for (const { project } of block.rows) {
          if (!Array.isArray(project.dependencies)) continue;
          const targetCoord = rowCoordById.get(String(project.id));
          if (!targetCoord) continue;
          for (const dep of project.dependencies) {
            const depId =
              typeof dep === "object"
                ? dep.depends_on_id || dep.project_id || dep.id
                : dep;
            const sourceCoord = rowCoordById.get(String(depId));
            if (sourceCoord) {
              edges.push({
                id: `${depId}->${project.id}`,
                x1: sourceCoord.endX,
                y1: sourceCoord.y,
                x2: targetCoord.startX,
                y2: targetCoord.y,
              });
            }
          }
        }
      }
    }

    return {
      renderedBlocks: blocks,
      dependencyEdges: edges,
      totalBodyHeight: yOffset,
    };
  }, [
    groupedTimeline,
    renderLimit,
    collapsedGroups,
    grouping,
    todayMs,
    rangeStartMs,
    pxPerDay,
    showDependencies,
  ]);

  const dateRangeSummary = useMemo(() => {
    if (months.length === 0) return "";
    if (months.length === 1) return months[0].shortLabel;
    return `${months[0].shortLabel} – ${months[months.length - 1].shortLabel}`;
  }, [months]);

  if (projects.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-28 h-28 flex items-center justify-center opacity-75 mb-4">
          <ProjectsEmptyIcon />
        </div>
        <h3 className="text-[15px] font-semibold text-foreground mb-1">
          No projects on timeline
        </h3>
        <p className="text-[13px] text-text-muted max-w-xs">
          Create a project or clear active filters to visualize your roadmap
          here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden relative border-t border-black/[0.06] dark:border-white/[0.06] bg-background">
      {/* Subtle Top Controls Bar */}
      <div className="h-11 px-4 sm:px-6 border-b border-black/[0.06] dark:border-white/[0.06] bg-surface/40 flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2.5 text-[12px] text-text-muted min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.06] text-foreground font-medium">
            <Calendar size={12} className="text-text-muted shrink-0" />
            <span className="whitespace-nowrap">{dateRangeSummary}</span>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 text-[12px] text-text-muted whitespace-nowrap">
            <span>{projects.length} projects</span>
            {grouping !== "none" && (
              <>
                <span className="mx-1 opacity-50">·</span>
                <Layers size={12} className="opacity-70" />
                <span className="capitalize">{grouping}</span>
              </>
            )}
          </span>
        </div>

        {/* Zoom Switcher + Today Navigation Cluster */}
        <div className="flex items-center gap-2.5 shrink-0">
          <SegmentedControl
            aria-label="Timeline zoom level"
            selectedKeys={[zoom]}
            onSelectionChange={(keys) => {
              const next = Array.from(keys)[0];
              if (next && next !== zoom) {
                handleZoomSelect(String(next));
              }
            }}
          >
            {ZOOM_LEVELS.map((z) => (
              <SegmentedControlItem key={z} id={z} className="text-caption-1-medium">
                {z}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>

          <div className="inline-flex items-center rounded-full border border-black/[0.08] dark:border-white/[0.08] bg-surface/80 overflow-hidden shadow-2xs">
            <ActionTooltip label="Scroll earlier">
              <button
                type="button"
                onClick={() => panTimeline(-1)}
                className="w-7 h-7 flex items-center justify-center text-text-muted hover:text-foreground hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                aria-label="Scroll earlier"
              >
                <ChevronLeft size={13} />
              </button>
            </ActionTooltip>
            <ActionTooltip label={`Jump to today (${formatShortDate(todayMs)})`}>
              <button
                type="button"
                onClick={() => scrollToToday(true)}
                className="h-7 px-2.5 flex items-center gap-1.5 text-[12px] font-medium text-foreground hover:bg-black/[0.04] dark:hover:bg-white/[0.06] border-x border-black/[0.06] dark:border-white/[0.06] transition-colors cursor-pointer"
              >
                <span
                  style={{ backgroundColor: "var(--kriri-accent, #5e6ad2)" }}
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                />
                <span>Today</span>
              </button>
            </ActionTooltip>
            <ActionTooltip label="Scroll later">
              <button
                type="button"
                onClick={() => panTimeline(1)}
                className="w-7 h-7 flex items-center justify-center text-text-muted hover:text-foreground hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                aria-label="Scroll later"
              >
                <ChevronRight size={13} />
              </button>
            </ActionTooltip>
          </div>
        </div>
      </div>

      {/* Unified Synchronized Horizontal & Vertical Scroll Grid */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-auto custom-scrollbar relative bg-background select-none"
      >
        <div
          style={{
            width: effectiveSidebarWidth + timelineWidthPx,
            minWidth: "100%",
          }}
          className="relative flex flex-col min-h-full"
        >
          {/* Sticky Header Row (Pinned Vertically; Left Corner Pinned Horizontally) */}
          <div
            style={{ height: HEADER_HEIGHT }}
            className="sticky top-0 z-30 flex bg-background border-b border-black/[0.08] dark:border-white/[0.08]"
          >
            {showProjectList && (
              <div
                style={{
                  width: effectiveSidebarWidth,
                  minWidth: effectiveSidebarWidth,
                }}
                className="sticky left-0 z-40 shrink-0 bg-background border-r border-black/[0.08] dark:border-white/[0.08] px-4 flex items-center justify-between relative"
              >
                <span className="text-[11.5px] font-semibold text-text-muted uppercase tracking-wider">
                  Project
                </span>
                <div className="flex items-center gap-2 text-[10.5px] font-medium text-text-muted/80">
                  {config.properties?.health && <span className="w-5 text-center">H</span>}
                  {config.properties?.priority && <span className="w-5 text-center">P</span>}
                  {config.properties?.status && <span className="w-5 text-center">S</span>}
                  {config.properties?.lead && <span className="w-[22px] text-center">Lead</span>}
                  {config.properties?.progress && <span className="w-8 text-right">%</span>}
                </div>

                {/* Column Resize Divider Handle */}
                <ActionTooltip label="Drag to resize project column">
                  <div
                    onPointerDown={handleSidebarResizeStart}
                    className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-accent/50 transition-colors"
                  />
                </ActionTooltip>
              </div>
            )}

            {/* Calendar Months & Sub-Ticks Axis */}
            <div
              style={{ width: timelineWidthPx, minWidth: timelineWidthPx }}
              className="relative shrink-0 bg-zinc-50/70 dark:bg-[#0d0e12]"
            >
              {/* Tier 1: Months */}
              <div className="h-[24px] relative border-b border-black/[0.05] dark:border-white/[0.05]">
                {months.map((m) => (
                  <div
                    key={m.key}
                    style={{
                      left: m.startX,
                      width: m.widthPx,
                      ...(m.isCurrentMonth
                        ? {
                            color: "var(--kriri-accent, #5e6ad2)",
                            backgroundColor:
                              "rgba(var(--kriri-accent-rgb, 94, 106, 210), 0.06)",
                          }
                        : {}),
                    }}
                    className={`absolute top-0 bottom-0 px-3 flex items-center border-r border-black/[0.07] dark:border-white/[0.07] text-[10.5px] font-semibold uppercase tracking-wider truncate ${
                      m.isCurrentMonth ? "" : "text-text-muted"
                    }`}
                  >
                    {m.label}
                  </div>
                ))}
              </div>

              {/* Tier 2: Days / Weeks */}
              <div className="h-[30px] relative">
                {ticks.map((tick) => {
                  const collidesWithToday =
                    Math.abs(tick.xPx + 20 - todayX) < 36;
                  return (
                    <div
                      key={tick.ms}
                      style={{ left: tick.xPx, width: tick.widthPx }}
                      className={`absolute top-0 bottom-0 flex items-center px-1.5 text-[10.5px] font-mono border-l border-black/[0.04] dark:border-white/[0.04] ${
                        tick.isToday
                          ? "text-foreground font-semibold"
                          : "text-text-muted/80"
                      }`}
                    >
                      {!collidesWithToday && tick.label}
                    </div>
                  );
                })}

                {/* Crisp Unclipped Today Pill Inside Sub-Header */}
                <div
                  style={{ left: todayX }}
                  className="absolute bottom-[4px] -translate-x-1/2 z-30 pointer-events-none"
                >
                  <span
                    style={{
                      backgroundColor: "var(--kriri-accent, #5e6ad2)",
                    }}
                    className="inline-flex items-center px-2 py-[1px] rounded-full text-white text-[9.5px] font-semibold tracking-wide shadow-sm whitespace-nowrap"
                  >
                    Today
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Body Grid + Rows */}
          <div className="relative flex-1 flex flex-col">
            {/* Full-Height Vertical Gridlines & Today Guide Line */}
            <div
              style={{
                left: effectiveSidebarWidth,
                width: timelineWidthPx,
              }}
              className="pointer-events-none absolute top-0 bottom-0 z-10 overflow-hidden"
            >
              {ticks.map(
                (tick) =>
                  tick.isWeekend && (
                    <div
                      key={`wknd-${tick.ms}`}
                      style={{ left: tick.xPx, width: tick.widthPx }}
                      className="absolute top-0 bottom-0 bg-black/[0.015] dark:bg-white/[0.015]"
                    />
                  ),
              )}
              {ticks.map((tick) => (
                <div
                  key={`line-${tick.ms}`}
                  style={{ left: tick.xPx }}
                  className="absolute top-0 bottom-0 w-px bg-black/[0.035] dark:bg-white/[0.035]"
                />
              ))}
              {months.map((m) => (
                <div
                  key={`m-line-${m.key}`}
                  style={{ left: m.startX }}
                  className="absolute top-0 bottom-0 w-px bg-black/[0.07] dark:bg-white/[0.07]"
                />
              ))}

              {/* Real Today Vertical Line */}
              <div
                style={{
                  left: todayX,
                  backgroundColor: "var(--kriri-accent, #5e6ad2)",
                  opacity: 0.72,
                }}
                className="absolute top-0 bottom-0 w-[1.5px]"
              />
            </div>

            {/* Optional Dependency Connectors SVG Overlay */}
            {showDependencies && dependencyEdges.length > 0 && (
              <svg
                style={{
                  left: effectiveSidebarWidth,
                  width: timelineWidthPx,
                  height: Math.max(100, totalBodyHeight),
                }}
                className="pointer-events-none absolute top-0 z-[12]"
              >
                {dependencyEdges.map((edge) => {
                  const midX = (edge.x1 + edge.x2) / 2;
                  return (
                    <path
                      key={edge.id}
                      d={`M ${edge.x1} ${edge.y1} C ${midX} ${edge.y1}, ${midX} ${edge.y2}, ${edge.x2} ${edge.y2}`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                      className="text-zinc-400/70 dark:text-white/20"
                    />
                  );
                })}
              </svg>
            )}

            {/* Project Groups & Rows */}
            {renderedBlocks.map((block) => (
              <div key={block.groupTitle} className="flex flex-col">
                {grouping !== "none" && (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={!block.isCollapsed}
                    onClick={() =>
                      toggleGroupCollapse?.(`timeline_${block.groupTitle}`)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleGroupCollapse?.(`timeline_${block.groupTitle}`);
                      }
                    }}
                    className="h-9 flex items-stretch border-b border-black/[0.06] dark:border-white/[0.06] bg-zinc-50/90 dark:bg-[#131418] cursor-pointer"
                  >
                    {showProjectList && (
                      <div
                        style={{
                          width: effectiveSidebarWidth,
                          minWidth: effectiveSidebarWidth,
                        }}
                        className="sticky left-0 z-[25] shrink-0 bg-zinc-50 dark:bg-[#131418] border-r border-black/[0.08] dark:border-white/[0.08] px-4 flex items-center justify-between text-[12px] font-semibold text-foreground"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {block.isCollapsed ? (
                            <ChevronRight
                              size={13}
                              className="text-text-muted shrink-0"
                            />
                          ) : (
                            <ChevronDown
                              size={13}
                              className="text-text-muted shrink-0"
                            />
                          )}
                          <span className="truncate">{block.groupTitle}</span>
                        </div>
                        <span className="text-[11px] font-mono text-text-muted px-1.5 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.06]">
                          {block.totalCount}
                        </span>
                      </div>
                    )}
                    <div
                      style={{
                        width: timelineWidthPx,
                        minWidth: timelineWidthPx,
                      }}
                      className="shrink-0 flex items-center px-4 text-[11px] font-medium text-text-muted"
                    >
                      {!showProjectList &&
                        `${block.groupTitle} (${block.totalCount})`}
                    </div>
                  </div>
                )}

                {!block.isCollapsed &&
                  block.rows.map(({ project, rowIndex }) => (
                    <TimelineProjectRow
                      key={project.id}
                      project={project}
                      rowIndex={rowIndex}
                      properties={config.properties}
                      showProjectList={showProjectList}
                      showMilestones={showMilestones}
                      sidebarWidth={effectiveSidebarWidth}
                      trackWidthPx={timelineWidthPx}
                      rangeStartMs={rangeStartMs}
                      pxPerDay={pxPerDay}
                      canManageProjects={canManageProjects}
                      onUpdateProject={onUpdateProject}
                      onNavigateProject={handleNavigateProject}
                    />
                  ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Isolated Floating Project Preview Popover */}
      <TimelineHoverCard showDates={config.properties?.due_date !== false} />
    </div>
  );
});
