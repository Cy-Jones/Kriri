import { useState, useEffect, useMemo, useRef, useCallback, startTransition, memo } from "react";
import { AnimatePresence } from "motion/react";
import { useNavigate } from "react-router-dom";
import { api, invalidateApiCacheEntries } from "../lib/api";
import { useUser, useOrganization } from "@clerk/react";
import { useSocket } from "../contexts/useSocket";
import {
  Check,
  CheckCheck,
  CheckCircle2,
  CircleDot,
  Filter,
  SlidersHorizontal,
  MoreHorizontal,
  Clock,
  ChevronDown,
  ChevronRight,
  User,
  Box,
  Calendar,
  Inbox as InboxIconLucide,
  Menu,
  ArrowLeft,
  MessageSquare,
  FolderKanban,
  Send,
  AtSign,
  RotateCw,
  UserCheck,
  Link,
  Copy,
  ExternalLink,
  Trash2,
  RotateCcw,
  X,
} from "lucide-react";
import { getStatusIcon } from "../components/StatusPicker";
import { getPriorityIcon } from "../components/PriorityPicker";
import { useListShortcuts } from "../hooks/useListShortcuts";
import { isBlockingOverlayOpen, isInputFocused } from "../hooks/useGlobalShortcuts";
import { InboxSkeleton } from "../components/skeletons/PageSkeletons";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { useDeferredSkeleton } from "../hooks/useDeferredSkeleton";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";
import RoleAccessNotice from "../components/RoleAccessNotice";
import {
  AiFilterMenuButton,
  AdvancedFilterMenuItem,
  AiFilterPopover,
} from "../components/FilterSmartControls";
import {
  FILTER_PRESETS,
  matchesAdvancedQuery,
  parseAiFilterQuery,
} from "../lib/filterQueries";
import { hasNonEmptyTokenContent, isInsideTokenMenu } from "../lib/tokenInputs";
import CommentTokenComposer from "../components/ui/CommentTokenComposer";
import RichTokenText from "../components/ui/RichTokenText";
import { useTheme } from "../contexts/ThemeContext";
import { Lockers, Riffle } from "@lucasmarkes/hairline/react";
import { Avatar } from "@/registry/components/avatar/avatar";
import { ProjectIconBadge } from "../components/projects/ProjectIconPicker";
import { getAvatarColor, getInitial } from "../lib/avatarUtils";
import { Badge } from "@/registry/components/badge/badge";
import { Button } from "@/components/base/buttons/button";
import { Switch } from "@/components/base/switch/switch";
import { Kbd } from "@/components/base/kbd/kbd";
import { Counter } from "@/components/base/badges/counter";
import {
  MENU_DIVIDER_COMPACT,
  MENU_ITEM,
  MENU_ITEM_ACTIVE,
  MENU_ITEM_COMPACT,
  MENU_ITEM_INTERACTIVE,
  MENU_POPOVER_COMPACT,
  MENU_POPOVER_SURFACE,
} from "@/components/base/dropdown/menu-styles";
import { cx } from "@/utils/cx";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/registry/components/breadcrumb/breadcrumb";
import ConfirmModal from "../components/ConfirmModal";
import { toast } from "../lib/toast";
import { copyTextToClipboard } from "../lib/use-copy-feedback";
import { playUiSound } from "../lib/sound";

const formatDetailDate = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

const isPastDueTimestamp = (dateObj) => dateObj.getTime() < Date.now();

const isNotificationSnoozed = (notif) => {
  if (!notif?.snoozed_until) return false;
  const ts = new Date(notif.snoozed_until).getTime();
  return Number.isFinite(ts) && ts > Date.now();
};

const formatSnoozeLabel = (isoStr) => {
  if (!isoStr) return "";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const PRIORITY_ORDER_RANK = {
  Urgent: 0,
  High: 1,
  Medium: 2,
  Low: 3,
  "No priority": 4,
};

const SNOOZE_PRESETS = [
  { id: "later_today", label: "Later today", hint: "In 3 hours" },
  { id: "tomorrow", label: "Tomorrow", hint: "9:00 AM" },
  { id: "next_week", label: "Next week", hint: "7 days" },
];

const formatInboxTimestamp = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const getNotifTypeMeta = (notif) => {
  const notifType = (notif?.type || "").toLowerCase();
  const notifTitle = (notif?.title || "").toLowerCase();
  if (notifType.includes("mention") || notifTitle.includes("mentioned")) {
    return { label: "Mention", tone: "info" };
  }
  if (
    notifType.includes("completed") ||
    notifTitle.includes("completed") ||
    notifTitle.includes("resolved") ||
    notifTitle.includes("closed")
  ) {
    return { label: "Completed", tone: "success" };
  }
  if (notifType.includes("status") || notifTitle.includes("status")) {
    return { label: "Status update", tone: "warning" };
  }
  if (notifType.includes("assign") || notifTitle.includes("assigned")) {
    return { label: "Assigned", tone: "info" };
  }
  if (notifType.includes("comment") || notifTitle.includes("commented")) {
    return { label: "Comment", tone: "neutral" };
  }
  return { label: "Activity", tone: "neutral" };
};


const NotificationIcon = ({ notif, type, title = "", size = 14, className = "" }) => {
  const notifType = (notif?.type || type || "").toLowerCase();
  const notifTitle = (notif?.title || title || "").toLowerCase();

  // 1. Mentions (@mention in comment)
  if (
    notifType === "mention" ||
    notifType.includes("mention") ||
    notifTitle.includes("mentioned")
  ) {
    return <AtSign size={size} className={`text-sky-400 ${className}`} strokeWidth={1.75} />;
  }

  // 2. Issue Completed
  if (
    notifType === "task_completed" ||
    notifType.includes("completed") ||
    notifTitle.includes("completed") ||
    notifTitle.includes("resolved") ||
    notifTitle.includes("closed")
  ) {
    return <CheckCircle2 size={size} className={`text-emerald-400 ${className}`} strokeWidth={1.75} />;
  }

  // 3. Status Changed (e.g. In Progress, active execution)
  if (
    notifType === "status_change" ||
    notifType.includes("status") ||
    notifTitle.includes("status") ||
    notifTitle.includes("changed")
  ) {
    return <RotateCw size={size} className={`text-[#f2994a] ${className}`} strokeWidth={1.75} />;
  }

  // 4. Assignments
  if (
    notifType === "assignment" ||
    notifType === "task_assigned" ||
    notifType.includes("assign") ||
    notifTitle.includes("assigned")
  ) {
    return <UserCheck size={size} className={`text-[#60a5fa] ${className}`} strokeWidth={1.75} />;
  }

  // 5. Comments
  if (
    notifType === "task_comment" ||
    notifType === "comment" ||
    notifType.includes("comment") ||
    notifTitle.includes("commented")
  ) {
    return <MessageSquare size={size} className={`text-[#8a8f98] ${className}`} strokeWidth={1.75} />;
  }

  return <CircleDot size={size} className={className} strokeWidth={1.75} />;
};

const NotificationTypeIcon = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="3" width="10" height="10" rx="2" />
    <circle cx="10" cy="6" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

const Toggle = ({ active, onChange, "aria-label": ariaLabel }) => (
  <Switch
    size="sm"
    isSelected={Boolean(active)}
    onChange={(val) => onChange?.(val)}
    aria-label={ariaLabel || "Toggle option"}
  />
);

const SelectDropdown = ({ value, options = [], onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          playUiSound("tap");
          setIsOpen(!isOpen);
        }}
        style={{ outline: "none", boxShadow: "none" }}
        className="flex items-center justify-between gap-2 rounded-lg border border-border-button-default bg-background-secondary-default px-2.5 py-1 text-caption-1-medium text-text-primary hover:bg-dropdown-item-hover-background transition-colors outline-none min-w-[104px] cursor-pointer"
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          size={13}
          className={cx(
            "text-foreground-icon-secondary shrink-0 transition-transform duration-150",
            isOpen && "rotate-180",
          )}
          strokeWidth={2}
        />
      </button>
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-[60]"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
            }}
          />
          <div
            className={cx(
              MENU_POPOVER_SURFACE,
              MENU_POPOVER_COMPACT,
              "absolute top-full right-0 mt-1.5 z-[70] min-w-[152px] flex flex-col gap-0.5 overflow-visible overflow-y-visible",
            )}
          >
            {options.map((opt, idx) => {
              const selected = opt === value;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playUiSound("select");
                    setIsOpen(false);
                    if (onChange) onChange(opt);
                  }}
                  className={cx(
                    MENU_ITEM,
                    MENU_ITEM_COMPACT,
                    selected ? MENU_ITEM_ACTIVE : MENU_ITEM_INTERACTIVE,
                    "justify-between text-body-2-medium",
                  )}
                >
                  <span className="truncate">{opt}</span>
                  {selected && (
                    <Check size={13} className="text-accent-500 shrink-0" strokeWidth={2.5} />
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};




const areNotificationPropsEqual = (prevProps, nextProps) => {
  if (prevProps.notif !== nextProps.notif) {
    if (prevProps.notif.id !== nextProps.notif.id) return false;
    if (prevProps.notif.is_read !== nextProps.notif.is_read) return false;
    if (prevProps.notif.snoozed_until !== nextProps.notif.snoozed_until) return false;
    if (prevProps.notif.title !== nextProps.notif.title) return false;
    if (prevProps.notif.message !== nextProps.notif.message) return false;
    if (prevProps.notif.created_at !== nextProps.notif.created_at) return false;
  }
  if (prevProps.isSelected !== nextProps.isSelected) return false;
  if (prevProps.isActive !== nextProps.isActive) return false;
  if (prevProps.onSelect !== nextProps.onSelect) return false;
  if (prevProps.onMarkAsRead !== nextProps.onMarkAsRead) return false;
  if (prevProps.onOpenSnooze !== nextProps.onOpenSnooze) return false;
  if (prevProps.onRequestDelete !== nextProps.onRequestDelete) return false;
  return true;
};

const NotificationRow = memo(function NotificationRow({
  notif,
  idx,
  isSelected,
  isActive,
  onSelect,
  onMarkAsRead,
  onOpenSnooze,
  onRequestDelete,
}) {
  const isSnoozed = isNotificationSnoozed(notif);

  return (
    <div
      data-item-id={notif.id}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(notif, idx)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(notif, idx);
        }
      }}
      className={cx(
        "w-full flex items-start gap-3 px-3 py-2.5 text-left transition-colors relative group outline-none cursor-pointer select-none",
        isSelected || isActive
          ? "bg-dropdown-item-hover-background"
          : "hover:bg-dropdown-item-hover-background/60 active:bg-dropdown-item-hover-background",
        isActive && "ring-1 ring-inset ring-border-button-default",
      )}
      style={{ contentVisibility: "auto", containIntrinsicSize: "0 64px" }}
    >
      {isSelected && (
        <div className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-accent-500" />
      )}
      <div
        className={cx(
          "mt-0.5 size-7 rounded-lg border flex items-center justify-center shrink-0 transition-colors",
          notif.is_read
            ? "border-separator-border bg-background-secondary-default/70 text-foreground-icon-tertiary group-hover:text-foreground-icon-primary"
            : "border-border-button-default bg-background-secondary-default text-foreground-icon-primary shadow-2xs",
        )}
      >
        <NotificationIcon notif={notif} size={13.5} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center gap-2 transition-[padding] duration-150 group-hover:pr-[78px]">
          <span
            className={cx(
              "truncate text-[12.5px] leading-snug",
              notif.is_read
                ? "text-text-secondary font-medium"
                : "text-text-primary font-semibold",
            )}
          >
            {notif.title}
          </span>
          <div className="flex items-center gap-1.5 shrink-0 transition-opacity duration-150 group-hover:opacity-0">
            <span
              className={cx(
                "text-[11px] tabular-nums whitespace-nowrap",
                notif.is_read ? "text-text-tertiary" : "text-text-secondary",
              )}
            >
              {isSnoozed ? (
                <span className="inline-flex items-center gap-1 text-amber-500 font-medium">
                  <Clock size={10} />
                  {formatSnoozeLabel(notif.snoozed_until)}
                </span>
              ) : (
                formatInboxTimestamp(notif.created_at)
              )}
            </span>
            {!notif.is_read && (
              <span className="size-1.5 shrink-0 rounded-full bg-accent-500" aria-hidden />
            )}
          </div>
        </div>
        <span
          className={cx(
            "text-[12px] truncate block mt-0.5 leading-snug",
            notif.is_read ? "text-text-tertiary" : "text-text-secondary",
          )}
        >
          {notif.message}
        </span>
      </div>

      {/* BoardUI Hover Quick-Actions Pill */}
      <div
        className="absolute right-2.5 top-2 opacity-0 group-hover:opacity-100 flex items-center gap-0.5 rounded-lg border border-border-button-default bg-background-primary-default p-0.5 shadow-dropdown transition-opacity duration-150 z-20 pointer-events-none group-hover:pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onMarkAsRead(notif.id, !notif.is_read);
          }}
          title={notif.is_read ? "Mark as unread" : "Mark as read"}
          className="size-6 flex items-center justify-center rounded-md hover:bg-dropdown-item-hover-background text-foreground-icon-secondary hover:text-text-primary transition-colors cursor-pointer"
        >
          {notif.is_read ? (
            <CheckCheck size={13} className="text-emerald-500" />
          ) : (
            <Check size={13} />
          )}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenSnooze?.(notif, e.currentTarget.getBoundingClientRect());
          }}
          title={isSnoozed ? "Manage snooze" : "Snooze notification"}
          className={cx(
            "size-6 flex items-center justify-center rounded-md hover:bg-dropdown-item-hover-background transition-colors cursor-pointer",
            isSnoozed
              ? "text-amber-500"
              : "text-foreground-icon-secondary hover:text-text-primary",
          )}
        >
          <Clock size={13} />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRequestDelete?.(notif);
          }}
          title="Delete notification"
          className="size-6 flex items-center justify-center rounded-md hover:bg-rose-500/10 text-foreground-icon-secondary hover:text-rose-500 transition-colors cursor-pointer"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}, areNotificationPropsEqual);

export default function Inbox() {
  const { effectiveTheme } = useTheme();
  const isAuditMock = typeof window !== "undefined" && import.meta.env.DEV && (window.__AUDIT_MOCK_AUTH__ || window.localStorage?.getItem("audit_mock_auth") === "true");
  const [notifications, setNotifications] = useState(() => {
    const cached = api.getCached("/workspaces/current/notifications");
    if (Array.isArray(cached) && cached.length > 0) return cached;
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("kriri:cache:notifications");
        if (stored) return JSON.parse(stored);
      } catch {}
    }
    return [];
  });
  const [loading, setLoading] = useState(isAuditMock ? false : notifications.length === 0);
  const [selectedNotifId, setSelectedNotifId] = useState(null);
  const [activeIndex, setActiveIndex] = useState(null);

  // Filter & Display States
  const [filter, setFilter] = useState("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [activeFilterSubmenu, setActiveFilterSubmenu] = useState(null);
  const [filterSearchTerm, setFilterSearchTerm] = useState("");
  const [subFilterSearchTerm, setSubFilterSearchTerm] = useState("");
  const [aiFilterOpen, setAiFilterOpen] = useState(false);
  const [aiFilterQuery, setAiFilterQuery] = useState("");
  const aiFilterRef = useRef(null);
  const aiFilterInputRef = useRef(null);

  const [filterState, setFilterState] = useState({
    types: [],
    teammates: [],
    projects: [],
    advanced: "",
  });

  const [allTeammates, setAllTeammates] = useState([]);
  const [allProjects, setAllProjects] = useState([]);
  const [teammateMetaMap, setTeammateMetaMap] = useState({});
  const [projectMetaMap, setProjectMetaMap] = useState({});


  const [displayOptions, setDisplayOptions] = useState({
    groupBy: "No grouping",
    ordering: "Newest",
    showSnoozed: false,
    showUnreadFirst: true,
  });

  const { user, isLoaded, isSignedIn } = useUser();
  const { organization } = useOrganization();
  const { role: workspaceRole, canComment } = useWorkspaceRole();
  const socket = useSocket();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [detailRefreshTick, setDetailRefreshTick] = useState(0);
  const [detailState, setDetailState] = useState({
    key: "",
    task: null,
    project: null,
    comments: [],
  });
  const notificationsRef = useRef(notifications);
  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  const fetchFilterData = useCallback(async ({ force = false } = {}) => {
    try {
      const [membersRes, projectsRes] = await Promise.all([
        organization
          ? api.get(
              `/workspaces/${organization.id}/members`,
              force ? { noCache: true } : undefined,
            )
          : Promise.resolve([]),
        api.get("/projects", { noCache: true }),
      ]);
      const members = Array.isArray(membersRes)
        ? membersRes
        : membersRes.data?.members || [];
      const nextTeammateMap = {};
      const teammates = members
        .map((m) => {
          const email = m.email || m.user?.email || "";
          const fullName =
            m.user?.name ||
            (m.user?.firstName
              ? `${m.user.firstName} ${m.user.lastName || ""}`.trim()
              : "") ||
            m.name ||
            email;
          if (!fullName) return null;
          nextTeammateMap[fullName] = {
            name: fullName,
            email: email && email !== fullName ? email : email || "",
            avatar_url: m.user?.avatar_url || m.avatar_url || m.image_url || "",
          };
          return fullName;
        })
        .filter(Boolean);
      setTeammateMetaMap(nextTeammateMap);
      setAllTeammates([...new Set(teammates)].sort());

      const nextProjectMap = {};
      const projectNames = (Array.isArray(projectsRes) ? projectsRes : [])
        .map((p) => {
          if (!p?.name) return null;
          nextProjectMap[p.name] = {
            id: p.id,
            name: p.name,
            icon: p.icon || null,
            icon_color: p.icon_color || null,
          };
          return p.name;
        })
        .filter(Boolean);
      setProjectMetaMap(nextProjectMap);
      setAllProjects([...new Set(projectNames)].sort());
    } catch (err) {
      console.error("Failed to fetch filter data", err);
    }
  }, [organization]);

  const fetchNotifications = useCallback(async ({ force = false, showToast = false } = {}) => {
    try {
      if (force) {
        invalidateApiCacheEntries("/workspaces/current/notifications");
      }
      const data = await api.get("/workspaces/current/notifications", {
        noCache: true,
      });
      const list = Array.isArray(data) ? data : [];
      setNotifications(list);
      api.setCached("/workspaces/current/notifications", list);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("kriri:cache:notifications", JSON.stringify(list));
        } catch {}
      }
      if (showToast) {
        toast.info("Inbox refreshed");
      }
      return list;
    } catch (error) {
      if (!error?.message?.includes("Unauthorized")) {
        console.error("Failed to fetch notifications", error);
        if (showToast) {
          toast.error("Failed to refresh inbox");
        }
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRefreshInbox = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setDetailRefreshTick((t) => t + 1);
    try {
      await Promise.all([
        fetchNotifications({ force: true, showToast: true }),
        fetchFilterData({ force: true }),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, fetchNotifications, fetchFilterData]);

  const userId = user?.id;
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return;
    fetchNotifications();
    fetchFilterData();
  }, [organization?.id, isLoaded, isSignedIn, userId, fetchNotifications, fetchFilterData]);

  const activeTaskIdRef = useRef(null);
  useEffect(() => {
    const active = notifications.find((n) => String(n.id) === String(selectedNotifId));
    activeTaskIdRef.current =
      active?.entity_type === "task" && active?.entity_id
        ? String(active.entity_id)
        : null;
  }, [notifications, selectedNotifId]);

  useEffect(() => {
    if (!socket || !user?.id || isAuditMock) return;
    const handleNotificationCreated = (payload) => {
      if (!payload?.user_id || payload.user_id === user.id) {
        fetchNotifications({ force: true, showToast: false });
        if (
          payload?.entity_type === "task" &&
          activeTaskIdRef.current &&
          String(payload.entity_id) === activeTaskIdRef.current
        ) {
          setDetailRefreshTick((t) => t + 1);
        }
      }
    };
    const handleCommentCreated = (comment) => {
      if (!comment?.task_id || !activeTaskIdRef.current) return;
      if (String(comment.task_id) !== activeTaskIdRef.current) return;
      const targetKey = `task:${comment.task_id}`;
      invalidateApiCacheEntries(`/comments/task/${comment.task_id}`);
      setDetailState((prev) => {
        if (prev.key !== targetKey) return prev;
        if (prev.comments.some((c) => String(c.id) === String(comment.id))) {
          return prev;
        }
        return {
          ...prev,
          comments: [...prev.comments, comment],
        };
      });
    };
    socket.on("NOTIFICATION_CREATED", handleNotificationCreated);
    socket.on("COMMENT_CREATED", handleCommentCreated);
    return () => {
      socket.off("NOTIFICATION_CREATED", handleNotificationCreated);
      socket.off("COMMENT_CREATED", handleCommentCreated);
    };
  }, [socket, user?.id, isAuditMock, fetchNotifications]);

  const syncNotificationsState = useCallback((updater) => {
    setNotifications((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      api.setCached("/workspaces/current/notifications", next);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("kriri:cache:notifications", JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
      }
      return next;
    });
  }, []);

  const markAsRead = useCallback(async (id, status = true, { playCue = false } = {}) => {
    try {
      await api.patch(`/workspaces/current/notifications/${id}/read`, { is_read: status });
      if (playCue) {
        playUiSound(status ? "toggleOff" : "toggleOn");
      }
      startTransition(() => {
        syncNotificationsState((prev) =>
          prev.map((n) => (String(n.id) === String(id) ? { ...n, is_read: status } : n)),
        );
      });
    } catch (err) {
      console.error("Failed to mark read/unread", err);
      if (playCue) playUiSound("error");
    }
  }, [syncNotificationsState]);

  const handleSelect = useCallback((notif, idx) => {
    if (!notif) return;
    // 1. URGENT: highlight clicked row immediately for instant 120Hz frame render (< 5ms)
    setSelectedNotifId(notif.id);
    if (idx !== undefined) {
      setActiveIndex(idx);
    }
    // 2. NON-URGENT: mark read and heavy thread rendering in concurrent transition
    startTransition(() => {
      if (!notif.is_read) {
        markAsRead(notif.id, true);
      }
    });
  }, [markAsRead]);

  const handleBackToList = useCallback(() => {
    startTransition(() => {
      setSelectedNotifId(null);
      setActiveIndex(null);
    });
  }, []);

  useEffect(() => {
    const handleInboxShortcuts = (e) => {
      if (e.defaultPrevented) return;
      if (typeof window !== "undefined" && localStorage.getItem("kriri-shortcuts-enabled") === "false") {
        return;
      }
      if (isInputFocused() || isBlockingOverlayOpen()) return;

      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        if (e.key.toLowerCase() === "f") {
          e.preventDefault();
          setAiFilterOpen(false);
          setFilterOpen((prev) => !prev);
          setDisplayOpen(false);
          setActiveFilterSubmenu(null);
        } else if (e.key.toLowerCase() === "o") {
          e.preventDefault();
          setDisplayOpen((prev) => !prev);
          setFilterOpen(false);
          setActiveFilterSubmenu(null);
        } else if (e.key.toLowerCase() === "e") {
          if (selectedNotifId) {
            e.preventDefault();
            const curr = notifications.find((n) => String(n.id) === String(selectedNotifId));
            if (curr) {
              markAsRead(curr.id, !curr.is_read, { playCue: true });
            }
          }
        } else if (e.key === "Escape") {
          if (selectedNotifId) {
            e.preventDefault();
            handleBackToList();
          }
        }
      }
    };
    window.addEventListener("keydown", handleInboxShortcuts);
    return () => window.removeEventListener("keydown", handleInboxShortcuts);
  }, [selectedNotifId, notifications, handleBackToList, markAsRead]);

  const toggleFilter = (category, val) => {
    setFilterState((prev) => {
      const arr = prev[category] || [];
      const newArr = arr.includes(val)
        ? arr.filter((t) => t !== val)
        : [...arr, val];
      return { ...prev, [category]: newArr };
    });
  };

  const activeInboxFiltersCount = useMemo(
    () =>
      (filterState.types?.length || 0) +
      (filterState.teammates?.length || 0) +
      (filterState.projects?.length || 0) +
      (filterState.advanced?.trim() ? 1 : 0),
    [filterState],
  );

  const clearAllInboxFilters = () => {
    setFilterState({ types: [], teammates: [], projects: [], advanced: "" });
  };

  const applyInboxAiFilter = (q) => {
    const parsed = parseAiFilterQuery(q, "inbox");
    if (!parsed) return;
    if (parsed.unreadOnly) setFilter("unread");
    else if (parsed.allInbox) setFilter("all");
    setFilterState((prev) => ({
      ...prev,
      types: Array.from(new Set([...(prev.types || []), ...(parsed.types || [])])),
      teammates: Array.from(new Set([...(prev.teammates || []), ...(parsed.teammates || [])])),
      projects: Array.from(new Set([...(prev.projects || []), ...(parsed.projects || [])])),
      advanced: parsed.advanced || prev.advanced || "",
    }));
    setAiFilterOpen(false);
    setFilterOpen(false);
    setAiFilterQuery("");
  };

  useEffect(() => {
    if (!aiFilterOpen) return;
    const handleOutside = (e) => {
      if (
        aiFilterRef.current &&
        !aiFilterRef.current.contains(e.target) &&
        !isInsideTokenMenu(e.target)
      ) {
        setAiFilterOpen(false);
        setAiFilterQuery("");
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [aiFilterOpen]);

  const filteredNotifications = useMemo(() => {
    const typeMapping = {
      task_assigned: "Assignments",
      project_assigned: "Assignments",
      assignment: "Assignments",
      task_comment: "Comments",
      comment: "Comments",
      mention: "Comments",
      task_completed: "Status changes",
      status_change: "Status changes",
    };

    return notifications
      .filter((n) => {
        if (!displayOptions.showSnoozed && isNotificationSnoozed(n)) return false;

        if (filter === "unread" && n.is_read) return false;

        if (filterState.types.length > 0) {
          const mappedType = typeMapping[n.type];
          if (!mappedType || !filterState.types.includes(mappedType)) {
            return false;
          }
        }

        if (filterState.teammates.length > 0) {
          if (!n.actor_name || !filterState.teammates.includes(n.actor_name))
            return false;
        }

        if (filterState.projects.length > 0) {
          if (!n.project_name || !filterState.projects.includes(n.project_name))
            return false;
        }

        if (filterState.advanced && filterState.advanced.trim()) {
          const matchedAdv = matchesAdvancedQuery(filterState.advanced, n, {
            isUnread: (item) => !item.is_read,
            isClosed: (item) => Boolean(item.is_read),
            getType: (item) => typeMapping[item.type] || item.type || "",
            getCreator: (item) => item.actor_name || "",
            getProject: (item) =>
              [item.project_name, item.project_identifier]
                .filter(Boolean)
                .join(" "),
            getTextFields: (item) => [
              item.title,
              item.message,
              item.actor_name,
              item.project_name,
              item.project_identifier,
            ],
          });
          if (!matchedAdv) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (displayOptions.showUnreadFirst) {
          if (!a.is_read && b.is_read) return -1;
          if (a.is_read && !b.is_read) return 1;
        }

        if (displayOptions.ordering === "Priority") {
          const rankA = PRIORITY_ORDER_RANK[a.task_priority || "No priority"] ?? 4;
          const rankB = PRIORITY_ORDER_RANK[b.task_priority || "No priority"] ?? 4;
          if (rankA !== rankB) return rankA - rankB;
        }

        const dateA = new Date(a.created_at).getTime();
        const dateB = new Date(b.created_at).getTime();

        if (displayOptions.ordering === "Oldest") {
          return dateA - dateB;
        }
        return dateB - dateA;
      });
  }, [notifications, filter, filterState, displayOptions]);

  const groupedNotifications = useMemo(() => {
    const mode = displayOptions.groupBy;
    const groups = new Map();

    if (!mode || mode === "No grouping") {
      const now = new Date();
      const startOfToday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
      ).getTime();

      filteredNotifications.forEach((n, flatIndex) => {
        let groupKey = "Earlier";
        if (!n.is_read && !isNotificationSnoozed(n)) {
          groupKey = "Unread";
        } else if (new Date(n.created_at).getTime() >= startOfToday) {
          groupKey = "Today";
        }
        if (!groups.has(groupKey)) groups.set(groupKey, []);
        groups.get(groupKey).push({ notif: n, flatIndex });
      });

      const order = ["Unread", "Today", "Earlier"];
      return order
        .filter((k) => groups.has(k) && groups.get(k).length > 0)
        .map((label) => ({ label, items: groups.get(label) }));
    }

    filteredNotifications.forEach((n, flatIndex) => {
      let groupKey = "Other";
      if (mode === "Project") {
        groupKey = n.project_name || "General";
      } else if (mode === "Type") {
        groupKey = getNotifTypeMeta(n).label;
      } else if (mode === "Read status") {
        if (isNotificationSnoozed(n)) groupKey = "Snoozed";
        else groupKey = n.is_read ? "Read" : "Unread";
      }
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push({ notif: n, flatIndex });
    });

    return Array.from(groups.entries()).map(([label, items]) => ({ label, items }));
  }, [filteredNotifications, displayOptions.groupBy]);

  const unreadCount = useMemo(
    () =>
      notifications.filter((n) => !n.is_read && !isNotificationSnoozed(n))
        .length,
    [notifications],
  );

  const selectedNotif = useMemo(
    () => notifications.find((n) => String(n.id) === String(selectedNotifId)),
    [notifications, selectedNotifId],
  );

  const navigate = useNavigate();
  const activeDetailKey =
    selectedNotif?.entity_id &&
    (selectedNotif?.entity_type === "task" || selectedNotif?.entity_type === "project")
      ? `${selectedNotif.entity_type}:${selectedNotif.entity_id}`
      : "";
  const taskDetail = detailState.key === activeDetailKey ? detailState.task : null;
  const projectDetail = detailState.key === activeDetailKey ? detailState.project : null;
  const comments = detailState.key === activeDetailKey ? detailState.comments : [];
  const [replyText, setReplyText] = useState("");
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);
  const [optionsSnoozeOpen, setOptionsSnoozeOpen] = useState(false);
  const [inboxActionsOpen, setInboxActionsOpen] = useState(false);
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
  const [snoozePicker, setSnoozePicker] = useState(null); // { notif, top, right }
  const [deleteTargetNotif, setDeleteTargetNotif] = useState(null);
  const replyInputRef = useRef(null);

  const handleCopyLink = async () => {
    const isProject = selectedNotif?.entity_type === "project";
    const url =
      selectedNotif?.entity_type === "task" && selectedNotif?.entity_id
        ? `${window.location.origin}/tasks/${selectedNotif.entity_id}`
        : isProject && selectedNotif?.entity_id
          ? `${window.location.origin}/projects/${selectedNotif.entity_id}`
          : `${window.location.origin}/inbox`;
    const copied = await copyTextToClipboard(url);
    setOptionsMenuOpen(false);
    setOptionsSnoozeOpen(false);
    if (copied) {
      playUiSound("copy");
      toast.success(isProject ? "Project link copied to clipboard" : "Issue link copied to clipboard");
    } else {
      playUiSound("error");
      toast.error("Failed to copy link");
    }
  };

  const handleCopyKey = async () => {
    const isProject = selectedNotif?.entity_type === "project";
    const key = isProject
      ? projectDetail?.identifier ||
        selectedNotif?.project_identifier ||
        projectDetail?.slug ||
        `PRJ-${selectedNotif?.entity_id || "0"}`
      : taskDetail?.project_identifier ||
        selectedNotif?.project_identifier ||
        (selectedNotif?.entity_type === "task"
          ? `KRI-${selectedNotif.entity_id}`
          : `NOTIF-${selectedNotif?.id || "0"}`);
    const copied = await copyTextToClipboard(key);
    setOptionsMenuOpen(false);
    setOptionsSnoozeOpen(false);
    if (copied) {
      playUiSound("copy");
      toast.success(isProject ? "Copied project ID" : "Copied issue ID", key);
    } else {
      playUiSound("error");
      toast.error(isProject ? "Failed to copy project ID" : "Failed to copy issue ID");
    }
  };

  const markAllRead = useCallback(async () => {
    if (unreadCount === 0 || isMarkingAllRead) return;
    setInboxActionsOpen(false);
    try {
      setIsMarkingAllRead(true);
      await api.post("/workspaces/current/notifications/mark-all-read", {});
      startTransition(() => {
        syncNotificationsState((prev) => prev.map((n) => ({ ...n, is_read: true })));
      });
      playUiSound("success");
      toast.success("All notifications marked as read");
    } catch (err) {
      console.error("Failed to mark all as read", err);
      playUiSound("error");
      toast.error("Failed to mark all as read");
    } finally {
      setIsMarkingAllRead(false);
    }
  }, [unreadCount, isMarkingAllRead, syncNotificationsState]);

  const applySnooze = useCallback(
    async (notifId, preset) => {
      if (!notifId) return;
      setSnoozePicker(null);
      setOptionsMenuOpen(false);
      setOptionsSnoozeOpen(false);
      try {
        const res = await api.patch(
          `/workspaces/current/notifications/${notifId}/snooze`,
          { preset },
        );
        const nextSnoozedUntil =
          preset === "unsnooze" ? null : res?.snoozed_until || null;

        let nextSelected = selectedNotifId;
        if (
          preset !== "unsnooze" &&
          !displayOptions.showSnoozed &&
          String(selectedNotifId) === String(notifId)
        ) {
          const remaining = filteredNotifications.filter(
            (n) => String(n.id) !== String(notifId),
          );
          nextSelected = remaining[0]?.id ?? null;
        }

        startTransition(() => {
          syncNotificationsState((prev) =>
            prev.map((n) =>
              String(n.id) === String(notifId)
                ? { ...n, snoozed_until: nextSnoozedUntil }
                : n,
            ),
          );
        });

        if (nextSelected !== selectedNotifId) {
          setSelectedNotifId(nextSelected);
        }

        if (preset === "unsnooze") {
          playUiSound("open");
          toast.success("Notification unsnoozed");
        } else {
          const presetMeta = SNOOZE_PRESETS.find((p) => p.id === preset);
          playUiSound("select");
          toast.success(
            "Notification snoozed",
            presetMeta
              ? `Hidden until ${presetMeta.label} (${presetMeta.hint})`
              : undefined,
          );
        }
      } catch (err) {
        console.error("Failed to snooze notification", err);
        playUiSound("error");
        toast.error("Failed to snooze notification");
      }
    },
    [
      displayOptions.showSnoozed,
      filteredNotifications,
      selectedNotifId,
      syncNotificationsState,
    ],
  );

  const handleOpenRowSnooze = useCallback((notif, rect) => {
    if (!notif || !rect) return;
    const viewportW = typeof window !== "undefined" ? window.innerWidth : 1200;
    const viewportH = typeof window !== "undefined" ? window.innerHeight : 800;
    const top = Math.min(rect.bottom + 6, viewportH - 180);
    const right = Math.max(12, viewportW - rect.right);
    setSnoozePicker({ notif, top, right });
  }, []);

  const confirmDeleteNotif = useCallback(async () => {
    const id = deleteTargetNotif?.id;
    setDeleteTargetNotif(null);
    if (!id) return;
    try {
      await api.delete(`/workspaces/current/notifications/${id}`);
      let nextSelected = null;
      if (String(selectedNotifId) === String(id)) {
        const remaining = filteredNotifications.filter(
          (n) => String(n.id) !== String(id),
        );
        nextSelected = remaining[0]?.id ?? null;
      }
      syncNotificationsState((prev) =>
        prev.filter((n) => String(n.id) !== String(id)),
      );
      if (String(selectedNotifId) === String(id)) {
        setSelectedNotifId(nextSelected);
      }
      playUiSound("delete");
      toast.success("Notification deleted");
    } catch (e) {
      console.error("Failed to delete notification", e);
      playUiSound("error");
      toast.error("Failed to delete notification");
    }
  }, [
    deleteTargetNotif,
    filteredNotifications,
    selectedNotifId,
    syncNotificationsState,
  ]);

  const handleRequestDeleteNotif = useCallback((notif) => {
    if (!notif) return;
    setOptionsMenuOpen(false);
    setOptionsSnoozeOpen(false);
    setDeleteTargetNotif(notif);
  }, []);

  useEffect(() => {
    const entityId = selectedNotif?.entity_id;
    const entityType = selectedNotif?.entity_type;
    if (!entityId || (entityType !== "task" && entityType !== "project")) {
      return;
    }

    let cancelled = false;
    const targetKey = `${entityType}:${entityId}`;
    const reqOpts = detailRefreshTick > 0 ? { noCache: true } : undefined;

    if (entityType === "project") {
      const loadProjectContext = async () => {
        try {
          const projRes = await api.get(`/projects/${entityId}`, reqOpts);
          if (!cancelled && projRes) {
            setDetailState({
              key: targetKey,
              task: null,
              project: projRes,
              comments: [],
            });
          }
        } catch {
          // ignore
        }
      };
      loadProjectContext();
      return () => {
        cancelled = true;
      };
    }

    const loadTaskContext = async () => {
      try {
        const [taskRes, commentsRes] = await Promise.allSettled([
          api.get(`/tasks/${entityId}`, reqOpts),
          api.get(`/comments/task/${entityId}`, reqOpts),
        ]);
        if (cancelled) return;
        setDetailState({
          key: targetKey,
          task: taskRes.status === "fulfilled" ? taskRes.value : null,
          project: null,
          comments:
            commentsRes.status === "fulfilled" && Array.isArray(commentsRes.value)
              ? commentsRes.value
              : [],
        });
      } catch {
        // ignore
      }
    };
    loadTaskContext();
    return () => {
      cancelled = true;
    };
  }, [selectedNotif?.id, selectedNotif?.entity_id, selectedNotif?.entity_type, detailRefreshTick]);

  const handleSendReply = async (submittedText) => {
    const rawReply = typeof submittedText === "string" ? submittedText : replyText;
    if (!canComment || !hasNonEmptyTokenContent(rawReply) || !selectedNotif?.entity_id || isSubmittingReply) return;
    try {
      setIsSubmittingReply(true);
      const res = await api.post("/comments", {
        task_id: selectedNotif.entity_id,
        content: rawReply.trim(),
      });
      if (res) {
        const targetKey = `${selectedNotif.entity_type}:${selectedNotif.entity_id}`;
        const nextComment = {
          ...res,
          user_name: res.user_name || user?.fullName || "You",
          avatar_url: res.avatar_url || user?.imageUrl,
        };
        setDetailState((prev) => {
          const existing = prev.key === targetKey ? prev.comments : [];
          if (existing.some((c) => String(c.id) === String(res.id))) {
            return prev;
          }
          return {
            key: targetKey,
            task: prev.key === targetKey ? prev.task : null,
            project: prev.key === targetKey ? prev.project : null,
            comments: [...existing, nextComment],
          };
        });
        setReplyText("");
        playUiSound("notify");
      }
    } catch (err) {
      console.error("Failed to post reply", err);
      playUiSound("error");
      toast.error("Failed to send reply");
    } finally {
      setIsSubmittingReply(false);
    }
  };

  useListShortcuts({
    items: filteredNotifications,
    activeIndex,
    setActiveIndex,
    onOpenItem: (notif) => handleSelect(notif),
  });

  const showSkeleton = useDeferredSkeleton(loading && notifications.length === 0, 180);

  if (showSkeleton) {
    return <InboxSkeleton />;
  }

  return (
    <div className="flex h-full w-full gap-3 bg-background-full p-2 sm:p-3 text-text-primary text-[13px] font-sans antialiased">
      {/* Left Notification Feed Card */}
      <div
        className={`w-full md:w-[300px] lg:w-[340px] xl:w-[380px] 2xl:w-[410px] md:flex-shrink-0 flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-2 relative z-10 min-h-0 ${selectedNotif ? "hidden md:flex" : "flex"}`}
      >
        {/* Header */}
        <div className="h-11 flex items-center justify-between px-2 flex-shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-nav"))}
              className="md:hidden p-1.5 -ml-1 text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white rounded-md hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors shrink-0"
              aria-label="Open menu"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <h1 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-white">
              Inbox
            </h1>
            {unreadCount > 0 && (
              <span className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded-md bg-black/[0.06] dark:bg-white/[0.08] font-mono text-[11px] font-medium text-zinc-700 dark:text-[#d0d3d9]">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleRefreshInbox}
              disabled={isRefreshing}
              aria-label="Refresh inbox"
              title="Refresh inbox"
              className="h-[26px] w-[26px] flex items-center justify-center rounded-md transition-colors cursor-pointer bg-transparent text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] dark:text-[#8a8f98] dark:hover:bg-white/[0.06] dark:hover:text-[#e8e8e8] disabled:opacity-60"
            >
              <RotateCw size={13} className={isRefreshing ? "animate-spin text-[#5e6ad2]" : ""} />
            </button>

            <div className="relative flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setInboxActionsOpen((prev) => !prev);
                  setFilterOpen(false);
                  setDisplayOpen(false);
                  setAiFilterOpen(false);
                }}
                aria-label="Inbox actions"
                title="Inbox actions"
                className={`h-[26px] w-[26px] flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                  inboxActionsOpen
                    ? "bg-black/[0.08] text-zinc-900 dark:bg-white/[0.1] dark:text-white"
                    : "bg-transparent text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] dark:text-[#8a8f98] dark:hover:bg-white/[0.06] dark:hover:text-[#e8e8e8]"
                }`}
              >
                <MoreHorizontal size={14} />
              </button>
              {inboxActionsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setInboxActionsOpen(false)}
                  />
                  <div
                    className={cx(
                      MENU_POPOVER_SURFACE,
                      MENU_POPOVER_COMPACT,
                      "absolute right-0 md:left-0 md:right-auto top-full mt-1.5 w-[224px] z-50 flex flex-col gap-0.5",
                    )}
                  >
                    <button
                      type="button"
                      disabled={unreadCount === 0 || isMarkingAllRead}
                      onClick={markAllRead}
                      className={cx(
                        MENU_ITEM,
                        MENU_ITEM_COMPACT,
                        MENU_ITEM_INTERACTIVE,
                        "justify-between text-body-2-medium disabled:opacity-45 disabled:pointer-events-none",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <CheckCheck size={14} className="text-foreground-icon-secondary shrink-0" />
                        <span>Mark all as read</span>
                      </span>
                      {unreadCount > 0 && (
                        <Counter className="min-w-[18px] px-1.5 tabular-nums">{unreadCount}</Counter>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFilter((prev) => (prev === "unread" ? "all" : "unread"));
                        setInboxActionsOpen(false);
                      }}
                      className={cx(
                        MENU_ITEM,
                        MENU_ITEM_COMPACT,
                        filter === "unread" ? MENU_ITEM_ACTIVE : MENU_ITEM_INTERACTIVE,
                        "justify-between text-body-2-medium",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <InboxIconLucide size={14} className="text-foreground-icon-secondary shrink-0" />
                        <span>Show unreads only</span>
                      </span>
                      {filter === "unread" && (
                        <Check size={13} className="text-accent-500 shrink-0" strokeWidth={2.5} />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isRefreshing}
                      onClick={async () => {
                        setInboxActionsOpen(false);
                        await handleRefreshInbox();
                      }}
                      className={cx(
                        MENU_ITEM,
                        MENU_ITEM_COMPACT,
                        MENU_ITEM_INTERACTIVE,
                        "text-body-2-medium disabled:opacity-60",
                      )}
                    >
                      <RotateCw
                        size={14}
                        className={cx(
                          "text-foreground-icon-secondary shrink-0",
                          isRefreshing && "animate-spin text-accent-500",
                        )}
                      />
                      <span>Refresh inbox</span>
                    </button>

                    {(activeInboxFiltersCount > 0 || filter === "unread") && (
                      <>
                        <div className={cx("h-px bg-separator-border my-1", MENU_DIVIDER_COMPACT)} />
                        <button
                          type="button"
                          onClick={() => {
                            clearAllInboxFilters();
                            setFilter("all");
                            setInboxActionsOpen(false);
                          }}
                          className={cx(
                            MENU_ITEM,
                            MENU_ITEM_COMPACT,
                            "text-body-2-medium text-rose-500 hover:bg-rose-500/10",
                          )}
                        >
                          <RotateCcw size={14} className="shrink-0" />
                          <span>Clear active filters</span>
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="relative group flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setInboxActionsOpen(false);
                  setAiFilterOpen(false);
                  setFilterOpen(!filterOpen);
                  setDisplayOpen(false);
                  setActiveFilterSubmenu(null);
                  setFilterSearchTerm("");
                  setSubFilterSearchTerm("");
                }}
                aria-label="Filter notifications"
                className={`relative h-[26px] w-[26px] flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                  filterOpen || activeInboxFiltersCount > 0
                    ? "bg-black/[0.08] text-zinc-900 dark:bg-white/[0.1] dark:text-white"
                    : "bg-transparent text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] dark:hover:text-[#e8e8e8]"
                }`}
              >
                <Filter size={13} />
                {activeInboxFiltersCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-accent text-white text-[9px] font-bold flex items-center justify-center shadow-xs">
                    {activeInboxFiltersCount}
                  </span>
                )}
              </button>
              <div
                className={`absolute top-full mt-1.5 items-center gap-1.5 whitespace-nowrap px-2 py-1 bg-white dark:bg-[var(--surface-floating,#232429)] border border-black/10 dark:border-[var(--border,rgba(255,255,255,0.08))] rounded shadow-lg dark:shadow-xl z-50 ${filterOpen || aiFilterOpen ? "hidden" : "hidden group-hover:flex"}`}
              >
                <span className="text-[12px] font-medium text-zinc-800 dark:text-[#e8e8e8]">
                  Add Filter
                </span>
                <kbd className="h-[18px] px-1.5 rounded-[3px] flex items-center justify-center bg-black/[0.06] dark:bg-white/[0.08] text-[10px] text-zinc-600 dark:text-[#8a8f98] font-sans font-medium border border-black/[0.06] dark:border-white/[0.04]">
                  F
                </kbd>
              </div>
              {filterOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => {
                      setFilterOpen(false);
                      setActiveFilterSubmenu(null);
                      setFilterSearchTerm("");
                      setSubFilterSearchTerm("");
                    }}
                  />
                  <div
                    className={cx(
                      MENU_POPOVER_SURFACE,
                      MENU_POPOVER_COMPACT,
                      "absolute top-full right-0 md:right-auto md:left-0 mt-1.5 z-50 w-[256px] max-w-[calc(100vw-24px)] flex flex-col gap-0.5 overflow-visible overflow-y-visible",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2 border-b border-separator-border mb-1">
                      <input
                        type="text"
                        placeholder="Add Filter..."
                        value={filterSearchTerm}
                        onChange={(e) => setFilterSearchTerm(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            e.preventDefault();
                            e.stopPropagation();
                            setFilterOpen(false);
                            setActiveFilterSubmenu(null);
                            setFilterSearchTerm("");
                            setSubFilterSearchTerm("");
                            e.currentTarget.blur();
                            return;
                          }
                          if (e.key === "Enter" && filterSearchTerm.trim()) {
                            e.preventDefault();
                            setFilterState((prev) => ({
                              ...prev,
                              advanced: filterSearchTerm.trim(),
                            }));
                            setFilterOpen(false);
                            setFilterSearchTerm("");
                          }
                        }}
                        className="bg-transparent text-body-2-regular text-text-primary placeholder:text-text-placeholder outline-none w-full"
                        autoFocus
                      />
                      <Kbd className="px-1.5 py-0.5 rounded-md">F</Kbd>
                    </div>
                    <div className="relative flex flex-col gap-0.5">
                      {!filterSearchTerm.trim() ? (
                        <>
                          <div className="pb-1 border-b border-separator-border mb-1 flex flex-col gap-0.5">
                            <AiFilterMenuButton
                              onClick={() => {
                                setFilterOpen(false);
                                setActiveFilterSubmenu(null);
                                setAiFilterOpen(true);
                                setTimeout(() => aiFilterInputRef.current?.focus(), 50);
                              }}
                            />
                            <AdvancedFilterMenuItem
                              flyoutSide="right"
                              isOpen={activeFilterSubmenu === "Advanced filter"}
                              onToggleOpen={() =>
                                setActiveFilterSubmenu(
                                  activeFilterSubmenu === "Advanced filter"
                                    ? null
                                    : "Advanced filter",
                                )
                              }
                              onHoverOpen={() =>
                                setActiveFilterSubmenu("Advanced filter")
                              }
                              value={filterState.advanced || ""}
                              placeholder={FILTER_PRESETS.inbox.advancedPlaceholder}
                              examples={FILTER_PRESETS.inbox.advancedExamples}
                              onApply={(val) => {
                                setFilterState((prev) => ({
                                  ...prev,
                                  advanced: val,
                                }));
                                setActiveFilterSubmenu(null);
                                setFilterOpen(false);
                              }}
                              onClear={() =>
                                setFilterState((prev) => ({
                                  ...prev,
                                  advanced: "",
                                }))
                              }
                              onClose={() => setActiveFilterSubmenu(null)}
                            />
                          </div>

                          {[
                            {
                              label: "Notification type",
                              icon: <NotificationTypeIcon size={14} />,
                            },
                            { label: "Teammate", icon: <User size={14} /> },
                            { label: "Project", icon: <Box size={14} /> },
                          ].map((item, idx) => {
                            const isSubOpen = activeFilterSubmenu === item.label;
                            const subOptions =
                              item.label === "Notification type"
                                ? ["Assignments", "Comments", "Status changes"]
                                : item.label === "Teammate"
                                  ? allTeammates
                                  : item.label === "Project"
                                    ? allProjects
                                    : [];
                            const category =
                              item.label === "Notification type"
                                ? "types"
                                : item.label === "Teammate"
                                  ? "teammates"
                                  : "projects";

                            return (
                              <div key={idx} className="flex flex-col">
                                <div
                                  role="button"
                                  tabIndex={0}
                                  aria-expanded={isSubOpen}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSubFilterSearchTerm("");
                                    setActiveFilterSubmenu(isSubOpen ? null : item.label);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setSubFilterSearchTerm("");
                                      setActiveFilterSubmenu(isSubOpen ? null : item.label);
                                    }
                                  }}
                                  onMouseEnter={() => {
                                    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
                                      setSubFilterSearchTerm("");
                                      setActiveFilterSubmenu(item.label);
                                    }
                                  }}
                                  className={cx(
                                    MENU_ITEM,
                                    MENU_ITEM_COMPACT,
                                    isSubOpen ? MENU_ITEM_ACTIVE : MENU_ITEM_INTERACTIVE,
                                    "justify-between text-body-2-medium group/item",
                                  )}
                                >
                                  <div className="flex items-center gap-2">
                                    <div
                                      className={cx(
                                        "transition-colors",
                                        isSubOpen
                                          ? "text-foreground-icon-primary"
                                          : "text-foreground-icon-secondary group-hover/item:text-foreground-icon-primary",
                                      )}
                                    >
                                      {item.icon}
                                    </div>
                                    <span>{item.label}</span>
                                  </div>
                                  <ChevronRight
                                    size={14}
                                    className={cx(
                                      "transition-transform duration-150",
                                      isSubOpen
                                        ? "rotate-90 lg:rotate-0 text-foreground-icon-primary"
                                        : "text-foreground-icon-tertiary",
                                    )}
                                  />
                                </div>

                                {/* Mobile inline accordion */}
                                {isSubOpen && (
                                  <div className="lg:hidden flex flex-col py-1 pl-4 pr-1 bg-black/[0.02] dark:bg-white/[0.02] border-y border-black/[0.04] dark:border-white/[0.04]">
                                    {subOptions.map((sub) => {
                                      const isChecked = filterState[category]?.includes(sub);
                                      return (
                                        <button
                                          key={sub}
                                          onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            toggleFilter(category, sub);
                                          }}
                                          className="w-full text-left flex items-center gap-2.5 px-3 py-1.5 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer outline-none"
                                        >
                                          <div
                                            className={cx(
                                              "size-3.5 shrink-0 rounded-[4px] border flex items-center justify-center transition-colors",
                                              isChecked
                                                ? "bg-accent-500 border-accent-500 text-white"
                                                : "border-border-button-default bg-background-secondary-default/40",
                                            )}
                                          >
                                            {isChecked && (
                                              <Check
                                                size={10}
                                                strokeWidth={3}
                                              />
                                            )}
                                          </div>
                                          <span className="text-zinc-800 dark:text-[#e8e8e8] text-[12.5px] select-none truncate">
                                            {sub}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}

                          {/* Desktop flyout */}
                          {activeFilterSubmenu &&
                            activeFilterSubmenu !== "Advanced filter" && (
                              <div
                                className={cx(
                                  MENU_POPOVER_SURFACE,
                                  MENU_POPOVER_COMPACT,
                                  "hidden lg:flex absolute top-0 left-[calc(100%+8px)] w-[276px] flex-col z-50",
                                )}
                              >
                                <div className="flex items-center px-2.5 py-2 border-b border-separator-border mb-1">
                                  <input
                                    type="text"
                                    placeholder="Filter..."
                                    value={subFilterSearchTerm}
                                    onChange={(e) => setSubFilterSearchTerm(e.target.value)}
                                    className="bg-transparent text-body-2-regular text-text-primary placeholder:text-text-placeholder outline-none w-full"
                                  />
                                </div>
                                <div className="flex flex-col gap-0.5 max-h-64 overflow-y-auto custom-scrollbar">
                                  {(activeFilterSubmenu === "Notification type"
                                    ? ["Assignments", "Comments", "Status changes"]
                                    : activeFilterSubmenu === "Teammate"
                                      ? allTeammates
                                      : activeFilterSubmenu === "Project"
                                        ? allProjects
                                        : []
                                  )
                                    .filter((sub) => {
                                      const q = subFilterSearchTerm.trim().toLowerCase();
                                      if (!q) return true;
                                      const tm = teammateMetaMap[sub];
                                      return (
                                        sub.toLowerCase().includes(q) ||
                                        Boolean(tm?.email?.toLowerCase().includes(q))
                                      );
                                    })
                                    .map((sub) => {
                                      const category =
                                        activeFilterSubmenu === "Notification type"
                                          ? "types"
                                          : activeFilterSubmenu === "Teammate"
                                            ? "teammates"
                                            : "projects";
                                      const isChecked =
                                        filterState[category].includes(sub);
                                      const teammate =
                                        category === "teammates" ? teammateMetaMap[sub] : null;
                                      const projectMeta =
                                        category === "projects" ? projectMetaMap[sub] : null;
                                      return (
                                        <button
                                          key={sub}
                                          type="button"
                                          onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            playUiSound("select");
                                            toggleFilter(category, sub);
                                          }}
                                          className={cx(
                                            MENU_ITEM,
                                            MENU_ITEM_COMPACT,
                                            MENU_ITEM_INTERACTIVE,
                                            "text-body-2-medium",
                                          )}
                                        >
                                          <div
                                            className={cx(
                                              "size-3.5 shrink-0 rounded-[4px] border flex items-center justify-center transition-colors",
                                              isChecked
                                                ? "bg-accent-500 border-accent-500 text-white"
                                                : "border-border-button-default bg-background-secondary-default/40",
                                            )}
                                          >
                                            {isChecked && (
                                              <Check size={10} strokeWidth={3} />
                                            )}
                                          </div>
                                          {teammate ? (
                                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                              {teammate.avatar_url ? (
                                                <img
                                                  src={teammate.avatar_url}
                                                  alt={teammate.name}
                                                  className="size-5 shrink-0 rounded-full object-cover"
                                                />
                                              ) : (
                                                <span
                                                  className={cx(
                                                    "size-5 shrink-0 rounded-full flex items-center justify-center text-[9.5px] font-semibold text-white uppercase",
                                                    getAvatarColor(teammate.name),
                                                  )}
                                                >
                                                  {getInitial(teammate.name)}
                                                </span>
                                              )}
                                              <div className="min-w-0 flex flex-col">
                                                <span className="truncate text-[12.5px] font-medium text-text-primary leading-tight">
                                                  {teammate.name}
                                                </span>
                                                {teammate.email && (
                                                  <span className="truncate text-[11px] text-text-tertiary leading-tight">
                                                    {teammate.email}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          ) : projectMeta ? (
                                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                              <ProjectIconBadge
                                                icon={projectMeta.icon}
                                                color={projectMeta.icon_color}
                                                size="sm"
                                              />
                                              <span className="truncate text-[12.5px] text-text-primary select-none">
                                                {sub}
                                              </span>
                                            </div>
                                          ) : (
                                            <span className="truncate text-[12.5px] text-text-primary select-none">
                                              {sub}
                                            </span>
                                          )}
                                        </button>
                                      );
                                    })}
                                </div>
                              </div>
                            )}

                          {(activeInboxFiltersCount > 0 || filter === "unread") && (
                            <div className="mt-1 pt-1 px-1.5 border-t border-black/[0.06] dark:border-white/[0.06]">
                              <button
                                type="button"
                                onClick={() => {
                                  clearAllInboxFilters();
                                  setFilter("all");
                                  setFilterOpen(false);
                                }}
                                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 text-[12px] font-medium transition-colors cursor-pointer"
                              >
                                <span>Clear all filters</span>
                                <RotateCcw size={12} />
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="px-1.5 flex flex-col gap-0.5 max-h-64 overflow-y-auto">
                          <button
                            type="button"
                            onClick={() => {
                              setFilterState((prev) => ({
                                ...prev,
                                advanced: filterSearchTerm.trim(),
                              }));
                              setFilterOpen(false);
                              setFilterSearchTerm("");
                            }}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-[12px] bg-accent/10 text-accent hover:bg-accent/15 font-medium cursor-pointer"
                          >
                            <span>Filter notifications for "{filterSearchTerm.trim()}"</span>
                          </button>
                          {[
                            ...["Assignments", "Comments", "Status changes"].map((v) => ({
                              category: "types",
                              catLabel: "Type",
                              val: v,
                            })),
                            ...allTeammates.map((v) => ({
                              category: "teammates",
                              catLabel: "Teammate",
                              val: v,
                            })),
                            ...allProjects.map((v) => ({
                              category: "projects",
                              catLabel: "Project",
                              val: v,
                            })),
                          ]
                            .filter((item) =>
                              item.val
                                .toLowerCase()
                                .includes(filterSearchTerm.trim().toLowerCase()),
                            )
                            .slice(0, 12)
                            .map((item) => {
                              const isChecked = filterState[item.category]?.includes(item.val);
                              return (
                                <button
                                  key={`${item.category}-${item.val}`}
                                  type="button"
                                  onClick={() => toggleFilter(item.category, item.val)}
                                  className="w-full text-left flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer"
                                >
                                  <div
                                    className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 transition-colors ${isChecked ? "bg-zinc-900 border-zinc-900 dark:bg-white dark:border-white" : "border-black/20 dark:border-white/[0.2]"}`}
                                  >
                                    {isChecked && (
                                      <Check size={10} className="text-white dark:text-black stroke-[3]" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex flex-col">
                                    <span className="text-[10px] text-zinc-400 dark:text-[#8a8f98] leading-none">
                                      {item.catLabel}
                                    </span>
                                    <span className="text-[12.5px] text-zinc-800 dark:text-[#e8e8e8] truncate">
                                      {item.val}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
              <AnimatePresence>
                {aiFilterOpen && (
                  <AiFilterPopover
                    mode="inbox"
                    align="inbox"
                    popoverRef={aiFilterRef}
                    inputRef={aiFilterInputRef}
                    query={aiFilterQuery}
                    setQuery={setAiFilterQuery}
                    placeholder={FILTER_PRESETS.inbox.aiPlaceholder}
                    suggestions={FILTER_PRESETS.inbox.aiSuggestions}
                    onApply={applyInboxAiFilter}
                    onClose={() => {
                      setAiFilterOpen(false);
                      setAiFilterQuery("");
                    }}
                  />
                )}
              </AnimatePresence>
            </div>

            <div className="relative group flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setInboxActionsOpen(false);
                  setAiFilterOpen(false);
                  setDisplayOpen(!displayOpen);
                  setFilterOpen(false);
                  setActiveFilterSubmenu(null);
                }}
                aria-label="Display options"
                className={`h-[26px] w-[26px] flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                  displayOpen
                    ? "bg-black/[0.08] text-zinc-900 dark:bg-white/[0.1] dark:text-white"
                    : "bg-transparent text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] dark:hover:text-[#e8e8e8]"
                }`}
              >
                <SlidersHorizontal size={13} strokeWidth={2} />
              </button>
              <div
                className={`absolute top-full mt-1.5 left-0 items-center gap-1.5 whitespace-nowrap px-2 py-1 bg-white dark:bg-[var(--surface-floating,#232429)] border border-black/10 dark:border-[var(--border,rgba(255,255,255,0.08))] rounded shadow-lg dark:shadow-xl z-50 ${displayOpen ? "hidden" : "hidden group-hover:flex"}`}
              >
                <span className="text-[12px] font-medium text-zinc-800 dark:text-[#e8e8e8]">
                  Show display options
                </span>
                <div className="flex gap-0.5">
                  <kbd className="h-[18px] px-1.5 rounded-[3px] flex items-center justify-center bg-black/[0.06] dark:bg-white/[0.08] text-[10px] text-zinc-600 dark:text-[#8a8f98] font-sans font-medium border border-black/[0.06] dark:border-white/[0.04]">
                    ↑
                  </kbd>
                  <kbd className="h-[18px] px-1.5 rounded-[3px] flex items-center justify-center bg-black/[0.06] dark:bg-white/[0.08] text-[10px] text-zinc-600 dark:text-[#8a8f98] font-sans font-medium border border-black/[0.06] dark:border-white/[0.04]">
                    V
                  </kbd>
                </div>
              </div>
              {displayOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setDisplayOpen(false)}
                  />
                  <div
                    className={cx(
                      MENU_POPOVER_SURFACE,
                      "absolute top-full right-0 mt-1.5 z-50 w-[264px] flex flex-col gap-2.5 p-3 overflow-visible overflow-y-visible",
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-body-2-medium text-text-secondary">Group by</span>
                      <SelectDropdown
                        value={displayOptions.groupBy}
                        options={[
                          "No grouping",
                          "Project",
                          "Type",
                          "Read status",
                        ]}
                        onChange={(val) =>
                          setDisplayOptions((prev) => ({
                            ...prev,
                            groupBy: val,
                          }))
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-body-2-medium text-text-secondary">Ordering</span>
                      <SelectDropdown
                        value={displayOptions.ordering}
                        options={["Newest", "Oldest", "Priority"]}
                        onChange={(val) =>
                          setDisplayOptions((prev) => ({
                            ...prev,
                            ordering: val,
                          }))
                        }
                      />
                    </div>

                    <div className="-mx-3 h-px bg-separator-border" />

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-body-2-medium text-text-primary">
                        Show unread first
                      </span>
                      <Toggle
                        aria-label="Show unread first"
                        active={displayOptions.showUnreadFirst}
                        onChange={(val) =>
                          setDisplayOptions((prev) => ({
                            ...prev,
                            showUnreadFirst: val,
                          }))
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-body-2-medium text-text-primary">
                        Show snoozed
                      </span>
                      <Toggle
                        aria-label="Show snoozed"
                        active={displayOptions.showSnoozed}
                        onChange={(val) =>
                          setDisplayOptions((prev) => ({
                            ...prev,
                            showSnoozed: val,
                          }))
                        }
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {(activeInboxFiltersCount > 0 || filter === "unread") && (
          <div className="flex items-center flex-wrap gap-1.5 px-3 py-2 border-b border-black/[0.06] dark:border-white/[0.06] bg-black/[0.015] dark:bg-white/[0.015] text-[11px] shrink-0">
            {filter === "unread" && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/10 font-medium">
                Unread
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="hover:text-zinc-950 dark:hover:text-white cursor-pointer"
                  title="Show all"
                >
                  <X size={10} />
                </button>
              </span>
            )}
            {filterState.advanced?.trim() && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3b82f6]/10 text-[#3b82f6] dark:text-[#60a5fa] border border-[#3b82f6]/20 font-medium max-w-full">
                <span className="font-mono truncate max-w-[160px]">{filterState.advanced}</span>
                <button
                  type="button"
                  onClick={() => setFilterState((prev) => ({ ...prev, advanced: "" }))}
                  className="hover:opacity-75 cursor-pointer shrink-0"
                  title="Clear advanced filter"
                >
                  <X size={10} />
                </button>
              </span>
            )}
            {["types", "teammates", "projects"].flatMap((cat) =>
              (filterState[cat] || []).map((val) => (
                <span
                  key={`${cat}-${val}`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/10 font-medium max-w-full"
                >
                  <span className="truncate max-w-[140px]">{val}</span>
                  <button
                    type="button"
                    onClick={() => toggleFilter(cat, val)}
                    className="hover:text-zinc-950 dark:hover:text-white cursor-pointer shrink-0"
                    title="Remove filter"
                  >
                    <X size={10} />
                  </button>
                </span>
              )),
            )}
            <button
              type="button"
              onClick={() => {
                clearAllInboxFilters();
                setFilter("all");
              }}
              className="ml-auto text-[11px] font-medium text-zinc-500 hover:text-rose-500 dark:text-[#8a8f98] dark:hover:text-rose-400 cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar pb-24 md:pb-2">
          {loading ? (
            <div aria-busy className="flex flex-col p-2 gap-1.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-[60px] w-full rounded-lg" />
              ))}
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-zinc-500 dark:text-[#8a8f98] gap-4">
              <div className="w-40 h-40 relative overflow-visible">
                <Lockers theme={effectiveTheme} intensity={0.5} className="w-full h-full opacity-60" />
              </div>
              <span className="text-[13px]">All caught up</span>
            </div>
          ) : groupedNotifications ? (
            <div className="flex flex-col gap-2">
              {groupedNotifications.map((group) => (
                <div
                  key={group.label}
                  className="flex flex-col overflow-hidden rounded-2lg bg-background-inner-default shadow-card"
                >
                  <div className="sticky top-0 z-10 flex items-center justify-between border-b border-separator-border bg-background-inner-default/95 px-3 py-2 backdrop-blur-xs">
                    <span className="flex items-center gap-1.5 text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                      {group.label === "Unread" && (
                        <span className="size-1.5 rounded-full bg-accent-500" aria-hidden />
                      )}
                      {group.label === "Today" && (
                        <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
                      )}
                      <span className="truncate">{group.label}</span>
                    </span>
                    <Counter className="min-w-[20px] px-1.5 tabular-nums">{group.items.length}</Counter>
                  </div>
                  <div className="flex flex-col divide-y divide-separator-border">
                    {group.items.map(({ notif, flatIndex }) => (
                      <NotificationRow
                        key={notif.id}
                        notif={notif}
                        idx={flatIndex}
                        isSelected={Boolean(
                          selectedNotifId && String(selectedNotifId) === String(notif.id),
                        )}
                        isActive={activeIndex === flatIndex}
                        onSelect={handleSelect}
                        onMarkAsRead={markAsRead}
                        onOpenSnooze={handleOpenRowSnooze}
                        onRequestDelete={handleRequestDeleteNotif}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col py-1">
              {filteredNotifications.map((notif, idx) => (
                <NotificationRow
                  key={notif.id}
                  notif={notif}
                  idx={idx}
                  isSelected={Boolean(
                    selectedNotifId && String(selectedNotifId) === String(notif.id),
                  )}
                  isActive={activeIndex === idx}
                  onSelect={handleSelect}
                  onMarkAsRead={markAsRead}
                  onOpenSnooze={handleOpenRowSnooze}
                  onRequestDelete={handleRequestDeleteNotif}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Detail Card */}
      <div
        className={`flex-1 flex flex-col overflow-hidden rounded-2xl bg-background-secondary-default p-2 relative z-0 min-h-0 ${selectedNotif ? "flex" : "hidden md:flex"}`}
      >
        <div className="flex flex-1 flex-col overflow-hidden rounded-2lg bg-background-inner-default shadow-card min-h-0">
        {selectedNotif ? (
          (() => {
            const notifMeta = getNotifTypeMeta(selectedNotif);
            const isProjectNotif = selectedNotif.entity_type === "project";
            const isTaskNotif = selectedNotif.entity_type === "task";
            const issueId = isTaskNotif
              ? selectedNotif.entity_id || taskDetail?.id
              : null;
            const projectId = isProjectNotif
              ? projectDetail?.id || selectedNotif.entity_id || selectedNotif.project_id
              : selectedNotif.project_id || taskDetail?.project_id;
            const projectName = isProjectNotif
              ? projectDetail?.name || selectedNotif.project_name
              : taskDetail?.project_name || selectedNotif.project_name;
            const issueIdentifier = isProjectNotif
              ? projectDetail?.identifier ||
                selectedNotif.project_identifier ||
                projectDetail?.slug ||
                `PRJ-${selectedNotif.entity_id}`
              : taskDetail?.project_identifier ||
                selectedNotif.project_identifier ||
                (isTaskNotif ? `KRI-${selectedNotif.entity_id}` : "NOTIFICATION");
            const resolvedStatus = isProjectNotif
              ? projectDetail?.status || selectedNotif.project_status || null
              : taskDetail?.status || selectedNotif.task_status || null;
            const resolvedPriority = isProjectNotif
              ? projectDetail?.priority || selectedNotif.project_priority || "No priority"
              : taskDetail?.priority || selectedNotif.task_priority || "No priority";
            const resolvedHealth = isProjectNotif
              ? projectDetail?.health || selectedNotif.project_health || null
              : null;
            const resolvedDueDate = isProjectNotif
              ? projectDetail?.due_date || selectedNotif.project_due_date || null
              : taskDetail?.due_date || selectedNotif.task_due_date || null;
            const resolvedLeadName = isProjectNotif
              ? projectDetail?.lead?.name || selectedNotif.project_lead_name || "Unassigned"
              : taskDetail?.assignee_name || "Unassigned";
            const resolvedLeadAvatar = isProjectNotif
              ? projectDetail?.lead?.avatar_url || selectedNotif.project_lead_avatar_url
              : taskDetail?.assignee_avatar_url;
            const resolvedContextText = isProjectNotif
              ? projectDetail?.description || projectDetail?.short_summary
              : taskDetail?.description;
            const dueDateObj = resolvedDueDate ? new Date(resolvedDueDate) : null;
            const normStatus = (resolvedStatus || "").toLowerCase();
            const isOverdue =
              dueDateObj &&
              !Number.isNaN(dueDateObj.getTime()) &&
              isPastDueTimestamp(dueDateObj) &&
              normStatus !== "done" &&
              normStatus !== "completed" &&
              normStatus !== "canceled";

            return (
          <div className="flex-1 flex flex-col h-full overflow-hidden">
            {/* Top Bar Navigation & Quick Triage Actions */}
            <div className="h-12 border-b border-separator-border flex items-center justify-between px-4 sm:px-6 bg-background-inner-default/95 backdrop-blur-xs sticky top-0 z-20 flex-shrink-0">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 mr-2">
                <button
                  type="button"
                  onClick={handleBackToList}
                  className="md:hidden shrink-0 flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white px-2 py-1 -ml-1 rounded-md hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <ArrowLeft size={15} className="shrink-0" />
                  <span className="font-medium">Back</span>
                </button>

                {/* Animated Breadcrumbs */}
                <Breadcrumb className="md:-ml-2 min-w-0">
                  <BreadcrumbList
                    maxItems={3}
                    className="flex-nowrap text-[12px]"
                  >
                    <BreadcrumbItem key="inbox-root">
                      <BreadcrumbLink
                        render={(props) => (
                          <button
                            type="button"
                            onClick={handleBackToList}
                            {...props}
                          >
                            Inbox
                          </button>
                        )}
                      />
                    </BreadcrumbItem>

                    {projectName && (
                      <BreadcrumbItem key={`inbox-project-${projectId || "default"}`}>
                        <BreadcrumbSeparator />
                        <BreadcrumbLink
                          render={(props) => (
                            <button
                              type="button"
                              onClick={() => projectId && navigate(`/projects/${projectId}`)}
                              {...props}
                            >
                              <span className="truncate max-w-[90px] sm:max-w-[160px]">
                                {projectName}
                              </span>
                            </button>
                          )}
                        />
                      </BreadcrumbItem>
                    )}

                    <BreadcrumbItem key={`inbox-issue-${selectedNotif.id}`}>
                      <BreadcrumbSeparator />
                      {issueId ? (
                        <BreadcrumbPage className="p-0">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/tasks?task=${issueId}`, {
                                state: { taskId: issueId },
                              })
                            }
                            className="inline-flex min-h-6 sm:min-h-7 items-center rounded-full px-2 font-mono font-semibold text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.08] hover:text-[#5e6ad2] dark:hover:text-white transition-colors cursor-pointer truncate max-w-[130px] sm:max-w-[200px]"
                          >
                            {issueIdentifier}
                          </button>
                        </BreadcrumbPage>
                      ) : isProjectNotif && projectId ? (
                        <BreadcrumbPage className="p-0">
                          <button
                            type="button"
                            onClick={() => navigate(`/projects/${projectId}`)}
                            className="inline-flex min-h-6 sm:min-h-7 items-center rounded-full px-2 font-mono font-semibold text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.08] hover:text-[#5e6ad2] dark:hover:text-white transition-colors cursor-pointer truncate max-w-[130px] sm:max-w-[200px]"
                          >
                            {issueIdentifier}
                          </button>
                        </BreadcrumbPage>
                      ) : (
                        <BreadcrumbPage className="font-mono font-semibold truncate max-w-[130px] sm:max-w-[200px]">
                          {issueIdentifier}
                        </BreadcrumbPage>
                      )}
                    </BreadcrumbItem>
                  </BreadcrumbList>
                </Breadcrumb>
              </div>

              {/* Overflow Actions Header */}
              <div className="flex items-center gap-1 flex-shrink-0">
                {Boolean(issueId && isTaskNotif) && (
                  <button
                    type="button"
                    onClick={() => navigate(`/tasks/${issueId}`)}
                    className="hidden sm:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12px] font-medium text-zinc-600 dark:text-[#b4b8c2] hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <ExternalLink size={12} />
                    <span>Open issue</span>
                  </button>
                )}

                {Boolean(projectId && isProjectNotif) && (
                  <button
                    type="button"
                    onClick={() => navigate(`/projects/${projectId}`)}
                    className="hidden sm:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-[12px] font-medium text-zinc-600 dark:text-[#b4b8c2] hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <ExternalLink size={12} />
                    <span>Open project</span>
                  </button>
                )}

                <div className="relative flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setOptionsMenuOpen((prev) => !prev);
                      setOptionsSnoozeOpen(false);
                    }}
                    className={`h-7 w-7 flex items-center justify-center rounded-md text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-[#e8e8e8] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer ${
                      optionsMenuOpen ? "text-zinc-900 bg-black/[0.08] dark:text-[#e8e8e8] dark:bg-white/[0.08]" : ""
                    }`}
                    title="More actions"
                    aria-label="More actions"
                  >
                    <MoreHorizontal size={15} />
                  </button>

                  {optionsMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => {
                          setOptionsMenuOpen(false);
                          setOptionsSnoozeOpen(false);
                        }}
                      />
                      <div
                        className={cx(
                          MENU_POPOVER_SURFACE,
                          MENU_POPOVER_COMPACT,
                          "absolute right-0 top-full mt-1.5 w-[236px] z-50 flex flex-col gap-0.5",
                        )}
                      >
                        <button
                          type="button"
                          onClick={handleCopyLink}
                          className={cx(MENU_ITEM, MENU_ITEM_COMPACT, MENU_ITEM_INTERACTIVE, "text-body-2-medium")}
                        >
                          <Link size={14} className="text-foreground-icon-secondary shrink-0" />
                          <span>{isProjectNotif ? "Copy project link" : "Copy issue link"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleCopyKey}
                          className={cx(MENU_ITEM, MENU_ITEM_COMPACT, MENU_ITEM_INTERACTIVE, "text-body-2-medium")}
                        >
                          <Copy size={14} className="text-foreground-icon-secondary shrink-0" />
                          <span>{isProjectNotif ? "Copy project ID" : "Copy issue ID"}</span>
                        </button>

                        {Boolean(issueId && isTaskNotif) && (
                          <button
                            type="button"
                            onClick={() => {
                              setOptionsMenuOpen(false);
                              navigate(`/tasks?view=board&task=${issueId}&modal=true`, {
                                state: { taskId: issueId },
                              });
                            }}
                            className={cx(MENU_ITEM, MENU_ITEM_COMPACT, MENU_ITEM_INTERACTIVE, "text-body-2-medium")}
                          >
                            <ExternalLink size={14} className="text-foreground-icon-secondary shrink-0" />
                            <span>Open on Board</span>
                          </button>
                        )}

                        {Boolean(issueId && isTaskNotif) && (
                          <button
                            type="button"
                            onClick={() => {
                              setOptionsMenuOpen(false);
                              navigate(`/tasks/${issueId}`);
                            }}
                            className={cx(MENU_ITEM, MENU_ITEM_COMPACT, MENU_ITEM_INTERACTIVE, "text-body-2-medium")}
                          >
                            <Box size={14} className="text-foreground-icon-secondary shrink-0" />
                            <span>Open in Issues</span>
                          </button>
                        )}

                        {projectId && (
                          <button
                            type="button"
                            onClick={() => {
                              setOptionsMenuOpen(false);
                              navigate(`/projects/${projectId}`);
                            }}
                            className={cx(MENU_ITEM, MENU_ITEM_COMPACT, MENU_ITEM_INTERACTIVE, "text-body-2-medium")}
                          >
                            <FolderKanban size={14} className="text-foreground-icon-secondary shrink-0" />
                            <span>{isProjectNotif ? "Open project" : "View Project"}</span>
                          </button>
                        )}

                        <div className={cx("h-px bg-separator-border my-1", MENU_DIVIDER_COMPACT)} />

                        <button
                          type="button"
                          onClick={() => {
                            const nextRead = !selectedNotif.is_read;
                            markAsRead(selectedNotif.id, nextRead, { playCue: true });
                            setOptionsMenuOpen(false);
                            toast.info(nextRead ? "Marked as read" : "Marked as unread");
                          }}
                          className={cx(MENU_ITEM, MENU_ITEM_COMPACT, MENU_ITEM_INTERACTIVE, "text-body-2-medium")}
                        >
                          {selectedNotif.is_read ? (
                            <>
                              <CheckCheck size={14} className="text-emerald-500 shrink-0" />
                              <span>Mark as unread</span>
                            </>
                          ) : (
                            <>
                              <Check size={14} className="text-foreground-icon-secondary shrink-0" />
                              <span>Mark as read</span>
                            </>
                          )}
                        </button>

                        <div>
                          <button
                            type="button"
                            onClick={() => setOptionsSnoozeOpen((prev) => !prev)}
                            className={cx(
                              MENU_ITEM,
                              MENU_ITEM_COMPACT,
                              optionsSnoozeOpen ? MENU_ITEM_ACTIVE : MENU_ITEM_INTERACTIVE,
                              "justify-between text-body-2-medium",
                            )}
                          >
                            <span className="flex items-center gap-2">
                              <Clock
                                size={14}
                                className={cx(
                                  "shrink-0",
                                  isNotificationSnoozed(selectedNotif)
                                    ? "text-amber-500"
                                    : "text-foreground-icon-secondary",
                                )}
                              />
                              <span>
                                {isNotificationSnoozed(selectedNotif)
                                  ? "Snoozed"
                                  : "Snooze notification"}
                              </span>
                            </span>
                            <ChevronRight
                              size={13}
                              className={cx(
                                "text-foreground-icon-tertiary transition-transform duration-150",
                                optionsSnoozeOpen && "rotate-90",
                              )}
                            />
                          </button>

                          {optionsSnoozeOpen && (
                            <div className="mt-1 ml-3 pl-2 border-l border-separator-border flex flex-col gap-0.5 py-0.5">
                              {SNOOZE_PRESETS.map((preset) => (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => applySnooze(selectedNotif.id, preset.id)}
                                  className={cx(
                                    MENU_ITEM,
                                    MENU_ITEM_COMPACT,
                                    MENU_ITEM_INTERACTIVE,
                                    "justify-between text-caption-1-medium",
                                  )}
                                >
                                  <span>{preset.label}</span>
                                  <span className="text-[11px] text-text-tertiary tabular-nums">
                                    {preset.hint}
                                  </span>
                                </button>
                              ))}
                              {isNotificationSnoozed(selectedNotif) && (
                                <button
                                  type="button"
                                  onClick={() => applySnooze(selectedNotif.id, "unsnooze")}
                                  className={cx(
                                    MENU_ITEM,
                                    MENU_ITEM_COMPACT,
                                    "text-caption-1-medium text-amber-500 hover:bg-amber-500/10",
                                  )}
                                >
                                  Unsnooze
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        <div className={cx("h-px bg-separator-border my-1", MENU_DIVIDER_COMPACT)} />

                        <button
                          type="button"
                          onClick={() => handleRequestDeleteNotif(selectedNotif)}
                          className={cx(
                            MENU_ITEM,
                            MENU_ITEM_COMPACT,
                            "text-body-2-medium text-rose-500 hover:bg-rose-500/10",
                          )}
                        >
                          <Trash2 size={14} className="shrink-0" />
                          <span>Delete notification</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Main Detail Canvas */}
            <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-8 py-6 pb-24 md:pb-10">
              <div className="mx-auto w-full max-w-3xl flex flex-col gap-6">
                {/* Summary Card (BoardUI shell) */}
                <div className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-2">
                  <div className="flex items-center justify-between gap-3 px-2 pt-1.5 flex-wrap">
                    <div className="flex items-center gap-2 text-caption-1-medium">
                      <span className="font-mono text-text-secondary">
                        {issueIdentifier}
                      </span>
                      <span className="text-text-tertiary">•</span>
                      <Badge tone={notifMeta.tone} size="sm" className="h-[20px] px-2 text-[11px]">
                        {notifMeta.label}
                      </Badge>
                    </div>
                    <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                      {formatDetailDate(selectedNotif.created_at)}
                    </span>
                  </div>

                  <div className="rounded-2lg bg-background-inner-default p-4 sm:p-5 shadow-card flex flex-col gap-4">
                    <h1 className="text-[20px] sm:text-[22px] font-semibold text-text-primary tracking-[-0.02em] leading-snug">
                      {isProjectNotif
                        ? projectDetail?.name ||
                          selectedNotif.project_name ||
                          selectedNotif.title
                        : taskDetail?.title ||
                          selectedNotif.task_title ||
                          selectedNotif.title}
                    </h1>

                    {/* Properties Ribbon */}
                    <div className="flex items-center gap-2 flex-wrap">
                      {resolvedStatus && (
                        <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-background-secondary-default text-caption-1-medium text-text-primary">
                          <span className="shrink-0">{getStatusIcon(resolvedStatus)}</span>
                          <span>{resolvedStatus}</span>
                        </span>
                      )}

                      {(isTaskNotif || isProjectNotif) && (
                        <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-background-secondary-default text-caption-1-medium text-text-primary">
                          <span className="shrink-0">{getPriorityIcon(resolvedPriority)}</span>
                          <span>{resolvedPriority}</span>
                        </span>
                      )}

                      {resolvedHealth && (
                        <span className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-background-secondary-default text-caption-1-medium text-text-primary">
                          <span
                            className={`size-2 rounded-full shrink-0 ${
                              resolvedHealth === "On Track"
                                ? "bg-emerald-500"
                                : resolvedHealth === "At Risk"
                                  ? "bg-amber-500"
                                  : "bg-rose-500"
                            }`}
                          />
                          <span>{resolvedHealth}</span>
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1.5 h-7 pl-1.5 pr-2.5 rounded-lg bg-background-secondary-default text-caption-1-medium text-text-primary">
                        {resolvedLeadAvatar ? (
                          <img
                            src={resolvedLeadAvatar}
                            alt={resolvedLeadName}
                            className="size-4 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <span className="size-4 rounded-full bg-background-primary-default flex items-center justify-center shrink-0">
                            <User size={10} className="text-foreground-icon-tertiary" />
                          </span>
                        )}
                        <span>{isProjectNotif ? `Lead: ${resolvedLeadName}` : resolvedLeadName}</span>
                      </span>

                      {dueDateObj && !Number.isNaN(dueDateObj.getTime()) && (
                        <span
                          className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-caption-1-medium ${
                            isOverdue
                              ? "bg-status-rose-background text-status-rose-text"
                              : "bg-background-secondary-default text-text-secondary"
                          }`}
                        >
                          <Calendar size={12} />
                          <span>
                            {isProjectNotif ? "Target" : "Due"}{" "}
                            {dueDateObj.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          </span>
                        </span>
                      )}

                      {projectName && projectId && (
                        <button
                          type="button"
                          onClick={() => navigate(`/projects/${projectId}`)}
                          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-background-secondary-default hover:bg-background-secondary-hover text-caption-1-medium text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                        >
                          <FolderKanban size={12} className="text-accent-500" />
                          <span className="truncate max-w-[200px]">{projectName}</span>
                        </button>
                      )}
                    </div>

                    {/* Issue / Project Context */}
                    {resolvedContextText && (
                      <div className="border-t border-separator-border pt-3.5">
                        <p className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary mb-1">
                          {isProjectNotif ? "Project context" : "Issue context"}
                        </p>
                        <p className="text-body-2-regular text-text-secondary leading-relaxed">
                          {resolvedContextText}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Activity Thread Card */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2.5 px-1">
                    <span className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                      Activity
                    </span>
                    <span className="rounded-md bg-background-secondary-default px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-text-secondary tabular-nums">
                      {1 + comments.length}
                    </span>
                    <div className="flex-1 h-px bg-separator-border" />
                  </div>

                  {/* Activity Timeline Stream */}
                  <div className="relative flex flex-col gap-4">
                    {/* Original Notification Event */}
                    <div className="relative flex items-start gap-3">
                      {comments.length > 0 && (
                        <div className="absolute left-[13px] top-8 bottom-[-16px] w-px bg-separator-border" />
                      )}
                      <Avatar
                        name={selectedNotif.actor_name || "System"}
                        src={selectedNotif.actor_avatar}
                        size="sm"
                        className="mt-0.5 flex-shrink-0 relative z-10"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-body-2-medium font-semibold text-text-primary">
                            {selectedNotif.actor_name || "System"}
                          </span>
                          <span className="text-caption-1-medium text-text-tertiary">
                            {(() => {
                              const t = (selectedNotif.type || "").toLowerCase();
                              const title = selectedNotif.title || "";
                              const lowTitle = title.toLowerCase();
                              if (t === "mention" || lowTitle.includes("mentioned")) {
                                return "mentioned you in a comment";
                              }
                              if (t === "task_comment" || t === "comment" || lowTitle.includes("commented")) {
                                return "commented on this issue";
                              }
                              if (
                                t === "project_assigned" ||
                                (isProjectNotif && (t.includes("assign") || lowTitle.includes("assign")))
                              ) {
                                return "assigned you as project lead";
                              }
                              if (t === "task_assigned" || t === "assignment" || lowTitle.includes("assigned")) {
                                return "assigned you to this issue";
                              }
                              if (t === "task_completed" || lowTitle.includes("completed")) {
                                return "completed this issue";
                              }
                              if (t === "status_change" || lowTitle.includes("status")) {
                                return "updated status";
                              }
                              const actor = (selectedNotif.actor_name || "").trim();
                              if (actor && lowTitle.startsWith(actor.toLowerCase())) {
                                const stripped = title.slice(actor.length).trim();
                                if (stripped) return stripped;
                              }
                              return title;
                            })()}
                          </span>
                          <span className="text-caption-1-medium text-text-tertiary ml-auto tabular-nums">
                            {formatDetailDate(selectedNotif.created_at)}
                          </span>
                        </div>

                        <div className="mt-1.5 rounded-2xl bg-background-secondary-default px-4 py-3 text-body-2-regular text-text-primary leading-relaxed whitespace-pre-wrap">
                          {selectedNotif.message}
                        </div>
                      </div>
                    </div>

                    {/* Task Comments Stream */}
                    {comments.map((c, cIdx) => (
                      <div key={c.id} className="relative flex items-start gap-3">
                        {cIdx < comments.length - 1 && (
                          <div className="absolute left-[13px] top-8 bottom-[-16px] w-px bg-separator-border" />
                        )}
                        <Avatar
                          name={c.user_name || "Teammate"}
                          src={c.avatar_url}
                          size="sm"
                          className="mt-0.5 flex-shrink-0 relative z-10"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-body-2-medium font-semibold text-text-primary">
                              {c.user_name || "Teammate"}
                            </span>
                            <span className="text-caption-1-medium text-text-tertiary ml-auto tabular-nums">
                              {formatDetailDate(c.created_at)}
                            </span>
                          </div>
                          <div className="mt-1.5 rounded-2xl border border-border-button-default bg-background-primary-default px-4 py-3 text-body-2-regular text-text-primary leading-relaxed whitespace-pre-wrap shadow-2xs">
                            <RichTokenText content={c.content} />
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Reply Composer */}
                    {selectedNotif.entity_type === "task" &&
                      selectedNotif.entity_id &&
                      (canComment ? (
                        <div className="mt-2 pt-5 border-t border-separator-border flex items-start gap-3">
                          <Avatar
                            name={user?.fullName || user?.firstName || "You"}
                            src={user?.imageUrl}
                            size="sm"
                            className="flex-shrink-0 mt-1"
                          />
                          <CommentTokenComposer
                            inputRef={replyInputRef}
                            variant="inbox"
                            value={replyText}
                            onChange={setReplyText}
                            onSubmit={handleSendReply}
                            submitting={isSubmittingReply}
                            placeholder="Leave a comment... Type @ to mention"
                          />
                        </div>
                      ) : (
                        <RoleAccessNotice
                          role={workspaceRole}
                          variant="banner"
                          className="mt-4"
                        />
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
            );
          })()
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
            <div className="w-44 h-44 relative mb-2 overflow-visible">
              <Riffle
                theme={effectiveTheme}
                intensity={0.7}
                className="w-full h-full text-zinc-400 dark:text-[#8a8f98] opacity-70"
              />
            </div>
            <h3 className="text-lg font-semibold tracking-tight text-foreground">
              Inbox
            </h3>
            <p className="text-[13px] text-text-muted mt-1 max-w-[240px]">
              Select a notification to triage updates, inspect context, or reply
            </p>
          </div>
        )}
        </div>
      </div>

      {/* Anchored Row Snooze Menu */}
      {snoozePicker && (
        <>
          <div
            className="fixed inset-0 z-50"
            onClick={() => setSnoozePicker(null)}
          />
          <div
            style={{ top: snoozePicker.top, right: snoozePicker.right }}
            className="fixed z-50 w-52 py-1.5 px-1.5 bg-white dark:bg-[#1a1b1f] border border-black/10 dark:border-white/[0.1] rounded-xl shadow-2xl animate-in fade-in zoom-in-95 duration-100 flex flex-col gap-0.5 text-[12.5px]"
          >
            <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-[#6f7480]">
              Snooze until
            </div>
            {SNOOZE_PRESETS.map((preset) => {
              const isDefaultSnooze =
                (typeof window !== "undefined"
                  ? localStorage.getItem("kriri-default-snooze") || "later_today"
                  : "later_today") === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applySnooze(snoozePicker.notif.id, preset.id)}
                  className="w-full px-2.5 py-1.5 rounded-lg text-left text-zinc-700 dark:text-[#e2e4e9] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <span>{preset.label}</span>
                    {isDefaultSnooze && (
                      <span className="text-[10px] font-medium text-accent-600 dark:text-accent-400">
                        Default
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] text-zinc-400 dark:text-[#6f7480]">
                    {preset.hint}
                  </span>
                </button>
              );
            })}
            {isNotificationSnoozed(snoozePicker.notif) && (
              <>
                <div className="h-px bg-black/[0.06] dark:bg-white/[0.08] my-1" />
                <button
                  type="button"
                  onClick={() => applySnooze(snoozePicker.notif.id, "unsnooze")}
                  className="w-full px-2.5 py-1.5 rounded-lg text-left text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 font-medium transition-colors cursor-pointer"
                >
                  Unsnooze notification
                </button>
              </>
            )}
          </div>
        </>
      )}

      {/* Notification Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTargetNotif)}
        onClose={() => setDeleteTargetNotif(null)}
        onConfirm={confirmDeleteNotif}
        title="Delete notification"
        message={
          deleteTargetNotif?.title
            ? `Are you sure you want to delete "${deleteTargetNotif.title}"? This action cannot be undone.`
            : "Are you sure you want to delete this notification? This action cannot be undone."
        }
        confirmText="Delete"
        isDanger
      />
    </div>
  );
}
