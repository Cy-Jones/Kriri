import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Menu } from "lucide-react";
import {
  RiAddLine,
  RiAlertLine,
  RiDeleteBinLine,
  RiGroupFill,
  RiRadioButtonLine,
  RiSearchLine,
  RiTaskLine,
  RiCloseLine,
} from "@remixicon/react";
import { useUser, useOrganization } from "@clerk/react";
import { api, clearApiCache } from "../lib/api";
import { useSocket } from "../contexts/useSocket";
import { getAvatarColor } from "../lib/avatarUtils";
import ConfirmModal from "../components/ConfirmModal";
import TaskDetailsModal from "../components/TaskDetailsModal";
import { TeamSkeleton } from "../components/skeletons/PageSkeletons";
import TeamWorkloadCard from "../components/ai/TeamWorkloadCard";
import MemberDetailDrawer from "../components/team/MemberDetailDrawer";
import { useDeferredSkeleton } from "../hooks/useDeferredSkeleton";
import RoleDropdown from "../components/RoleDropdown";
import RoleAccessNotice from "../components/RoleAccessNotice";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";
import { StatCards } from "@/components/application/dashboard/stat-cards";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Pagination } from "@/components/base/pagination/pagination";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { cx } from "@/utils/cx";

const MEMBERS_PER_PAGE = 8;

const ROLE_CHIP_COLOR = {
  Owner: "purple",
  Admin: "blue",
  "Project Manager": "cyan",
  "Team Lead": "orange",
  Member: "neutral",
  Viewer: "soft",
  Guest: "yellow",
};

const ROLE_FILTER_OPTIONS = [
  "Owner",
  "Admin",
  "Project Manager",
  "Team Lead",
  "Member",
  "Viewer",
  "Guest",
];

function formatLastSeen(dateStr) {
  if (!dateStr) return "Never";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "Recently";
  const diffMs = Date.now() - d.getTime();
  if (diffMs < 0 || diffMs < 60 * 1000) return "Just now";
  const diffMins = Math.floor(diffMs / (60 * 1000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export default function Team() {
  const navigate = useNavigate();
  const { user } = useUser();
  const { organization } = useOrganization();
  const socket = useSocket();

  const [members, setMembers] = useState(() => {
    if (!organization?.id) {
      if (user) {
        return [
          {
            id: user.id || "personal",
            clerk_user_id: user.id,
            name: user.fullName || "User",
            email: user.primaryEmailAddress?.emailAddress || "",
            avatar_url: user.imageUrl,
            role: "Owner",
            is_online: true,
            last_seen_at: new Date().toISOString(),
            joined_at: new Date().toISOString(),
          },
        ];
      }
      return [];
    }
    const cached = api.getCached(`/workspaces/${organization.id}/members`);
    if (Array.isArray(cached) && cached.length > 0) return cached;
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem(`kriri:cache:members:${organization.id}`);
        if (stored) return JSON.parse(stored);
      } catch {}
    }
    return [];
  });

  const [loading, setLoading] = useState(() => members.length === 0);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(0);

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmails, setInviteEmails] = useState("");
  const [inviteRole, setInviteRole] = useState("org:member");
  const [inviteSending, setInviteSending] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState(null);

  const [workloadData, setWorkloadData] = useState(null);
  const [tasks, setTasks] = useState(() => api.getCached("/tasks") || []);
  const [projects, setProjects] = useState(() => api.getCached("/projects") || []);
  const [selectedMember, setSelectedMember] = useState(null);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    memberId: null,
  });

  const {
    role: activeWorkspaceRole,
    isGuest,
    isViewer,
    canViewTeam,
    canManageTeam,
    refreshRole,
  } = useWorkspaceRole();

  const currentUserEmail = user?.primaryEmailAddress?.emailAddress;
  const currentUserRole =
    activeWorkspaceRole ||
    members.find((m) => m.email === currentUserEmail)?.role;
  const canManageRoles =
    canManageTeam ||
    currentUserRole === "Admin" ||
    currentUserRole === "Owner" ||
    !organization;

  const fetchMembers = useCallback(async () => {
    if (!canViewTeam && organization?.id) {
      setLoading(false);
      return;
    }

    if (!organization) {
      setMembers([
        {
          id: user?.id || "personal",
          clerk_user_id: user?.id,
          name: user?.fullName || "User",
          email: user?.primaryEmailAddress?.emailAddress || "",
          avatar_url: user?.imageUrl,
          role: "Owner",
          is_online: true,
          last_seen_at: new Date().toISOString(),
          joined_at: new Date().toISOString(),
        },
      ]);
      setLoading(false);
      return;
    }

    try {
      if (members.length === 0) setLoading(true);
      const data = await api.get(`/workspaces/${organization.id}/members`);
      setMembers(data);
      api.setCached(`/workspaces/${organization.id}/members`, data);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(
            `kriri:cache:members:${organization.id}`,
            JSON.stringify(data),
          );
        } catch {}
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization?.id, user?.id]);

  const fetchTeamHubData = useCallback(async () => {
    if (!canViewTeam && organization?.id) return;
    try {
      const [wlRes, tasksRes, projectsRes] = await Promise.all([
        api.get("/ai/workload").catch(() => null),
        api.get("/tasks").catch(() => null),
        api.get("/projects").catch(() => null),
      ]);
      if (wlRes) setWorkloadData(wlRes);
      if (Array.isArray(tasksRes)) setTasks(tasksRes);
      else if (Array.isArray(tasksRes?.tasks)) setTasks(tasksRes.tasks);
      if (Array.isArray(projectsRes)) setProjects(projectsRes);
      else if (Array.isArray(projectsRes?.projects)) setProjects(projectsRes.projects);
    } catch {
      // Non-fatal auxiliary hub telemetry
    }
  }, [canViewTeam, organization?.id]);

  useEffect(() => {
    fetchMembers();
    fetchTeamHubData();
  }, [fetchMembers, fetchTeamHubData]);

  // Real-time member presence listener
  useEffect(() => {
    if (!socket) return;
    const handlePresence = (payload) => {
      if (!payload?.clerkUserId) return;
      setMembers((prev) =>
        prev.map((m) => {
          if (m.clerk_user_id === payload.clerkUserId) {
            return {
              ...m,
              is_online: Boolean(payload.isOnline),
              last_seen_at:
                payload.lastSeenAt ||
                (payload.isOnline ? new Date().toISOString() : m.last_seen_at),
            };
          }
          return m;
        }),
      );
    };

    socket.on?.("member_presence", handlePresence);
    return () => {
      socket.off?.("member_presence", handlePresence);
    };
  }, [socket]);

  const handleSendInvitations = async () => {
    const parsed = inviteEmails
      .split(/[\s,;]+/)
      .map((e) => e.trim())
      .filter(Boolean);
    const unique = [...new Set(parsed)];
    if (!unique.length) {
      setInviteFeedback({ type: "error", text: "Enter at least one email address." });
      return;
    }
    const invalid = unique.filter((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (invalid.length > 0) {
      setInviteFeedback({
        type: "error",
        text: `Invalid email: ${invalid[0]}`,
      });
      return;
    }
    if (!organization) return;

    setInviteSending(true);
    setInviteFeedback(null);
    try {
      if (typeof organization.inviteMembers === "function") {
        await organization.inviteMembers({
          emailAddresses: unique,
          role: inviteRole,
        });
      } else {
        await Promise.all(
          unique.map((emailAddress) =>
            organization.inviteMember({ emailAddress, role: inviteRole }),
          ),
        );
      }
      setInviteEmails("");
      setInviteFeedback({
        type: "success",
        text: `Sent ${unique.length} ${unique.length === 1 ? "invitation" : "invitations"}.`,
      });
      clearApiCache("/workspaces/");
      fetchMembers();
      setTimeout(() => {
        setIsInviteOpen(false);
        setInviteFeedback(null);
      }, 1200);
    } catch (err) {
      setInviteFeedback({
        type: "error",
        text: err?.errors?.[0]?.longMessage || err?.message || "Failed to send invitations.",
      });
    } finally {
      setInviteSending(false);
    }
  };

  const updateRole = async (userId, newRole) => {
    setActionError(null);
    try {
      await api.put(`/workspaces/${organization.id}/members/${userId}/role`, {
        role: newRole,
      });
      clearApiCache("/workspaces/");
      await fetchMembers();
      refreshRole?.();
      setSelectedMember((prev) =>
        prev && String(prev.id) === String(userId) ? { ...prev, role: newRole } : prev,
      );
    } catch (err) {
      setActionError("Failed to update role: " + err.message);
    }
  };

  const removeMember = (userId) => {
    setConfirmModal({ isOpen: true, memberId: userId });
  };

  const executeRemoveMember = async () => {
    const userId = confirmModal.memberId;
    if (!userId) return;
    setConfirmModal({ isOpen: false, memberId: null });
    setActionError(null);
    try {
      await api.delete(`/workspaces/${organization.id}/members/${userId}`);
      clearApiCache("/workspaces/");
      if (selectedMember && String(selectedMember.id) === String(userId)) {
        setSelectedMember(null);
      }
      fetchMembers();
    } catch (err) {
      setActionError("Failed to remove member: " + err.message);
    }
  };

  const workloadByKey = useMemo(() => {
    const map = new Map();
    const list = workloadData?.members || [];
    list.forEach((m) => {
      if (m.userId !== undefined && m.userId !== null) map.set(String(m.userId), m);
      if (m.email) map.set(String(m.email).toLowerCase(), m);
    });
    return map;
  }, [workloadData]);

  const getMemberWorkload = useCallback(
    (member) => {
      if (!member) return null;
      return (
        workloadByKey.get(String(member.id)) ||
        (member.email ? workloadByKey.get(String(member.email).toLowerCase()) : null) ||
        null
      );
    },
    [workloadByKey],
  );

  const isMemberSelf = useCallback(
    (m) =>
      Boolean(m) &&
      ((m.email && currentUserEmail && m.email.toLowerCase() === currentUserEmail.toLowerCase()) ||
        (m.clerk_user_id && user?.id && m.clerk_user_id === user.id)),
    [currentUserEmail, user?.id],
  );

  // KPI calculations
  const totalMembers = members.length;
  const onlineCount = useMemo(
    () => members.filter((m) => Boolean(m.is_online) || isMemberSelf(m)).length,
    [members, isMemberSelf],
  );
  const offlineCount = Math.max(0, totalMembers - onlineCount);
  const onlinePct =
    totalMembers > 0 ? Math.round((onlineCount / totalMembers) * 100) : 0;
  const adminOwnerCount = useMemo(
    () => members.filter((m) => m.role === "Owner" || m.role === "Admin").length,
    [members],
  );
  const uniqueRoleCount = useMemo(
    () => new Set(members.map((m) => m.role || "Member")).size,
    [members],
  );

  const wlMembers = workloadData?.members || [];
  const totalActiveTasks =
    workloadData?.summary?.totalActiveTasks ??
    wlMembers.reduce((sum, m) => sum + (m.activeTasks || 0), 0);
  const totalOverdueTasks =
    workloadData?.summary?.totalOverdueTasks ??
    wlMembers.reduce((sum, m) => sum + (m.overdueTasks || 0), 0);
  const totalCompletedTasks = wlMembers.reduce(
    (sum, m) => sum + (m.completedTasks || 0),
    0,
  );
  const overloadedCount = wlMembers.filter(
    (m) => m.capacityStatus === "Overloaded",
  ).length;
  const avgTasksPerMember =
    totalMembers > 0 ? Math.round((totalActiveTasks / totalMembers) * 10) / 10 : 0;

  const taskCompletionRate =
    totalActiveTasks + totalCompletedTasks > 0
      ? Math.round((totalCompletedTasks / (totalActiveTasks + totalCompletedTasks)) * 100)
      : 0;

  const teamStats = [
    {
      icon: RiGroupFill,
      label: "Total members",
      value: totalMembers.toLocaleString("en-US"),
      tone: "blue",
      hint: "All active members in this workspace",
      caption: `${adminOwnerCount} ${adminOwnerCount === 1 ? "admin/owner" : "admins/owners"}`,
      delta: `${uniqueRoleCount} ${uniqueRoleCount === 1 ? "role" : "roles"}`,
      deltaColor: "lime",
    },
    {
      icon: RiRadioButtonLine,
      label: "Online now",
      value: onlineCount.toLocaleString("en-US"),
      tone: "emerald",
      hint: "Members currently connected to this workspace",
      caption: `${offlineCount} offline`,
      delta: `${onlinePct}% active`,
      deltaColor: onlineCount > 0 ? "lime" : "neutral",
    },
    {
      icon: RiTaskLine,
      label: "Active tasks assigned",
      value: totalActiveTasks.toLocaleString("en-US"),
      tone: "orange",
      hint: "Open tasks currently assigned across team members",
      caption: `${totalCompletedTasks} completed`,
      delta: `${taskCompletionRate}% done`,
      deltaColor: taskCompletionRate >= 25 ? "lime" : "neutral",
    },
    {
      icon: RiAlertLine,
      label: "Overloaded / overdue",
      value: totalOverdueTasks.toLocaleString("en-US"),
      tone: totalOverdueTasks > 0 || overloadedCount > 0 ? "rose" : "emerald",
      hint: "Overdue assigned tasks and overloaded team members",
      caption: `${overloadedCount} overloaded`,
      delta: `${totalOverdueTasks} overdue`,
      deltaColor: totalOverdueTasks > 0 ? "rose" : "lime",
      trend: totalOverdueTasks > 0 ? "up" : "down",
    },
  ];

  // Role filter chips (only show roles that exist in the workspace)
  const roleCounts = useMemo(() => {
    const counts = {};
    members.forEach((m) => {
      const r = m.role || "Member";
      counts[r] = (counts[r] || 0) + 1;
    });
    return counts;
  }, [members]);

  const presentRoles = useMemo(
    () => ROLE_FILTER_OPTIONS.filter((r) => (roleCounts[r] || 0) > 0),
    [roleCounts],
  );

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== "all" && (m.role || "Member") !== roleFilter) return false;
      if (!q) return true;
      return (
        (m.name || "").toLowerCase().includes(q) ||
        (m.email || "").toLowerCase().includes(q) ||
        (m.role || "").toLowerCase().includes(q)
      );
    });
  }, [members, searchQuery, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / MEMBERS_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleMembers = filteredMembers.slice(
    safePage * MEMBERS_PER_PAGE,
    (safePage + 1) * MEMBERS_PER_PAGE,
  );

  const showSkeleton = useDeferredSkeleton(loading && members.length === 0, 180);

  if (showSkeleton) {
    return <TeamSkeleton />;
  }

  if (organization && !canViewTeam) {
    return (
      <RoleAccessNotice
        role={currentUserRole}
        variant="restricted"
        featureName="Team Directory & Member Management"
      />
    );
  }

  if (error) {
    return (
      <div className="w-full p-8 text-center text-body-medium text-rose-500">
        {error}
      </div>
    );
  }

  return (
    <div className="flex min-h-full w-full flex-col">
      <div className="flex w-full flex-col gap-5 pb-24 md:pb-12">
        {/* Clean BoardUI Header (no Role Guide) */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-nav"))}
              className="-ml-1 mt-0.5 shrink-0 cursor-pointer rounded-md p-1.5 text-foreground-icon-secondary transition-colors hover:bg-background-secondary-hover hover:text-text-primary md:hidden sm:mt-0"
              aria-label="Open menu"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-[22px] font-semibold leading-tight tracking-[-0.02em] text-text-primary sm:text-[24px]">
                Team
              </h1>
              <p className="mt-0.5 truncate text-[13.5px] text-text-secondary tabular-nums sm:text-[14px]">
                {totalMembers} {totalMembers === 1 ? "member" : "members"} · {onlineCount} online
                {organization?.name ? ` · ${organization.name}` : ""}
              </p>
            </div>
          </div>

          {canManageRoles && organization && (
            <div className="relative shrink-0">
              <Button
                variant="primary"
                size="small"
                leadingIcon={RiAddLine}
                className="!rounded-full px-3.5"
                onClick={() => {
                  setIsInviteOpen((prev) => !prev);
                  setInviteFeedback(null);
                }}
              >
                Invite Member
              </Button>

              {isInviteOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsInviteOpen(false)}
                  />
                  <div
                    role="dialog"
                    aria-label="Invite new members"
                    className="absolute right-0 top-[calc(100%+10px)] z-50 w-[400px] max-w-[calc(100vw-32px)] rounded-2xl border border-border-button-default bg-background-primary-default p-4 shadow-2xl"
                  >
                    <h2 className="text-body-medium font-semibold text-text-primary">
                      Invite new members
                    </h2>
                    <p className="mt-1 text-caption-1-regular text-text-secondary">
                      Enter or paste one or more email addresses, separated by spaces or commas.
                    </p>

                    <textarea
                      value={inviteEmails}
                      onChange={(e) => {
                        setInviteEmails(e.target.value);
                        if (inviteFeedback) setInviteFeedback(null);
                      }}
                      placeholder="name@company.com, teammate@company.com"
                      rows={3}
                      autoFocus
                      className="mt-3 w-full resize-none rounded-xl border border-border-button-default bg-background-inner-default px-3 py-2.5 text-body-2-regular text-text-primary placeholder:text-text-tertiary focus:border-border-focus-ring focus:outline-none"
                    />

                    {inviteFeedback && (
                      <p
                        className={cx(
                          "mt-2 text-caption-1-medium",
                          inviteFeedback.type === "error"
                            ? "text-rose-500"
                            : "text-emerald-500",
                        )}
                      >
                        {inviteFeedback.text}
                      </p>
                    )}

                    <div className="mt-3.5 flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-full border border-border-button-default bg-background-primary-default px-3 py-1 text-caption-1-medium text-text-secondary">
                        <span>Role:</span>
                        <select
                          value={inviteRole}
                          onChange={(e) => setInviteRole(e.target.value)}
                          aria-label="Invitation role"
                          style={{ outline: "none", boxShadow: "none" }}
                          className="cursor-pointer border-0 bg-transparent font-medium text-text-primary outline-none ring-0 focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0"
                        >
                          <option value="org:member">Member</option>
                          <option value="org:admin">Admin</option>
                        </select>
                      </label>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          size="small"
                          onClick={() => {
                            setIsInviteOpen(false);
                            setInviteFeedback(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          size="small"
                          disabled={inviteSending || !inviteEmails.trim()}
                          onClick={handleSendInvitations}
                          className="!rounded-full px-3.5"
                        >
                          {inviteSending ? "Sending…" : "Send invitations"}
                        </Button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </header>

        {(isGuest || isViewer) && (
          <RoleAccessNotice role={currentUserRole} variant="banner" />
        )}

        {actionError && (
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-2.5 text-body-2-medium text-rose-500">
            {actionError}
          </div>
        )}

        {/* Row 1: BoardUI Footer StatCards */}
        <StatCards variant="footer" stats={teamStats} />

        {/* Row 2: Members Directory */}
        <section className="flex min-w-0 flex-col gap-2 rounded-2xl bg-background-secondary-default p-2">
          {/* Directory Toolbar */}
          <div className="flex flex-col gap-2.5 px-2 pt-2 pb-1 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <p className="text-body-medium text-text-secondary">
                Members directory
              </p>
              <Chip variant="caption" color="neutral" className="tabular-nums">
                {filteredMembers.length}
              </Chip>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {/* Inline search */}
              <div className="relative flex items-center">
                <RiSearchLine className="pointer-events-none absolute left-2.5 size-4 text-foreground-icon-tertiary" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Search members..."
                  aria-label="Search members"
                  className="h-8 w-full rounded-lg border border-border-button-default bg-background-inner-default pr-8 pl-8 text-body-2-medium text-text-primary placeholder:text-text-tertiary focus:border-border-focus-ring focus:outline-none sm:w-[220px]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setPage(0);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 cursor-pointer text-foreground-icon-tertiary hover:text-text-primary"
                  >
                    <RiCloseLine className="size-3.5" />
                  </button>
                )}
              </div>

              {/* Role filter chips */}
              {presentRoles.length > 1 && (
                <div className="overflow-x-auto scrollbar-hide">
                  <SegmentedControl
                    aria-label="Filter members by role"
                    selectedKeys={[roleFilter]}
                    onSelectionChange={(keys) => {
                      const next = Array.from(keys)[0];
                      if (next) {
                        setRoleFilter(String(next));
                        setPage(0);
                      }
                    }}
                  >
                    <SegmentedControlItem id="all" className="px-2.5 text-caption-1-medium">
                      All ({totalMembers})
                    </SegmentedControlItem>
                    {presentRoles.map((role) => (
                      <SegmentedControlItem
                        key={role}
                        id={role}
                        className="px-2.5 text-caption-1-medium"
                      >
                        {role} ({roleCounts[role]})
                      </SegmentedControlItem>
                    ))}
                  </SegmentedControl>
                </div>
              )}
            </div>
          </div>

          {/* Inner Directory Table Tile */}
          <div className="overflow-hidden rounded-2lg bg-background-inner-default shadow-card">
            {visibleMembers.length === 0 ? (
              <div className="px-4 py-12 text-center text-body-regular text-text-tertiary">
                No members match the current search or role filter.
              </div>
            ) : (
              <div className="flex flex-col">
                {/* Desktop column labels */}
                <div className="hidden grid-cols-12 items-center gap-3 border-b border-separator-border px-4 py-2.5 text-caption-1-medium text-text-tertiary md:grid">
                  <div className="col-span-4">Member</div>
                  <div className="col-span-2">Role</div>
                  <div className="col-span-3">Workload</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-1 text-right">Actions</div>
                </div>

                <div className="flex flex-col divide-y divide-separator-border">
                  {visibleMembers.map((member) => {
                    const wl = getMemberWorkload(member);
                    const isSelf = isMemberSelf(member);
                    const isOnline = Boolean(member.is_online) || isSelf;
                    const isOwner = member.role === "Owner";
                    const canModify = canManageRoles && !isOwner && !isSelf && organization;

                    return (
                      <div
                        key={member.id}
                        className="group grid grid-cols-1 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-background-primary-hover md:grid-cols-12"
                      >
                        {/* Identity */}
                        <div className="flex min-w-0 items-center gap-3 md:col-span-4">
                          <div className="relative shrink-0">
                            {member.avatar_url ? (
                              <img
                                src={member.avatar_url}
                                alt={member.name}
                                className="size-9 rounded-full border border-border-button-default object-cover"
                              />
                            ) : (
                              <div
                                className={cx(
                                  "flex size-9 items-center justify-center rounded-full text-caption-1-semibold text-white",
                                  getAvatarColor(member.name, member.email),
                                )}
                              >
                                {(member.name || "U").charAt(0).toUpperCase()}
                              </div>
                            )}
                            <span
                              className={cx(
                                "absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-background-inner-default",
                                isOnline ? "bg-emerald-500" : "bg-text-tertiary/50",
                              )}
                              aria-hidden
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-body-medium text-text-primary">
                              {member.name || "Unnamed member"}
                              {isSelf && (
                                <span className="ml-1.5 text-caption-1-medium text-text-tertiary">
                                  (you)
                                </span>
                              )}
                            </p>
                            <p className="truncate text-caption-1-medium text-text-tertiary">
                              {member.email}
                            </p>
                          </div>
                        </div>

                        {/* Role */}
                        <div
                          className="flex items-center md:col-span-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {canModify ? (
                            <RoleDropdown
                              value={member.role || "Member"}
                              onChange={(newRole) => updateRole(member.id, newRole)}
                            />
                          ) : (
                            <Chip
                              variant="caption"
                              color={ROLE_CHIP_COLOR[member.role] || "neutral"}
                              className="py-0.5"
                            >
                              {member.role || "Member"}
                            </Chip>
                          )}
                        </div>

                        {/* Inline workload indicator */}
                        <div className="flex flex-wrap items-center gap-1.5 tabular-nums md:col-span-3">
                          {wl ? (
                            <>
                              <Chip variant="caption" color="soft" className="py-0.5">
                                {wl.activeTasks || 0} active
                              </Chip>
                              {(wl.overdueTasks || 0) > 0 && (
                                <Chip variant="caption" color="rose" className="py-0.5">
                                  {wl.overdueTasks} overdue
                                </Chip>
                              )}
                            </>
                          ) : (
                            <span className="text-caption-1-medium text-text-tertiary">
                              No tasks
                            </span>
                          )}
                        </div>

                        {/* Presence / last seen */}
                        <div className="flex items-center md:col-span-2">
                          {isOnline ? (
                            <Chip variant="caption" color="lime" className="gap-1.5 py-0.5">
                              <span
                                className="size-1.5 shrink-0 rounded-full bg-emerald-500"
                                aria-hidden
                              />
                              Online
                            </Chip>
                          ) : (
                            <span className="flex items-center gap-1.5 text-caption-1-medium text-text-secondary">
                              <span
                                className="size-1.5 shrink-0 rounded-full bg-text-tertiary/60"
                                aria-hidden
                              />
                              <span className="truncate">
                                {formatLastSeen(member.last_seen_at)}
                              </span>
                            </span>
                          )}
                        </div>

                        {/* Actions */}
                        <div
                          className="flex items-center justify-end gap-1 md:col-span-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {canModify && (
                            <Button
                              variant="secondary"
                              size="small"
                              iconOnly
                              leadingIcon={RiDeleteBinLine}
                              aria-label={`Remove ${member.name || "member"}`}
                              onClick={() => removeMember(member.id)}
                              className="text-text-tertiary hover:text-rose-500"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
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
                aria-label="Team members pagination"
              />
            </div>
          )}
        </section>

        {/* Row 3: Restyled Team Workload Card */}
        <TeamWorkloadCard
          workspaceMembers={members}
          onSelectMember={(member) => setSelectedMember(member)}
        />
      </div>

      {/* Member Detail Slide-Over Drawer */}
      <MemberDetailDrawer
        member={selectedMember}
        isOpen={!!selectedMember}
        onClose={() => setSelectedMember(null)}
        tasks={tasks}
        projects={projects}
        workload={getMemberWorkload(selectedMember)}
        canManageRoles={canManageRoles && Boolean(organization)}
        isSelf={
          Boolean(selectedMember) &&
          ((selectedMember.email && selectedMember.email === currentUserEmail) ||
            (selectedMember.clerk_user_id && selectedMember.clerk_user_id === user?.id))
        }
        onRoleChange={updateRole}
        onOpenTask={(taskId) => setSelectedTaskId(taskId)}
        onOpenProject={(slug) => {
          setSelectedMember(null);
          navigate(`/projects/${slug}`);
        }}
      />

      <TaskDetailsModal
        isOpen={!!selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        taskId={selectedTaskId}
        onTaskUpdated={() => fetchTeamHubData()}
      />

      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title="Remove member"
        message="Are you sure you want to remove this member from the workspace? They will lose access immediately."
        confirmText="Remove member"
        isDanger
        onConfirm={executeRemoveMember}
        onClose={() => setConfirmModal({ isOpen: false, memberId: null })}
      />
    </div>
  );
}
