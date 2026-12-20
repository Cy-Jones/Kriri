import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  RiArrowRightUpLine,
  RiCloseLine,
  RiFolderLine,
  RiMailLine,
  RiTimeLine,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { getAvatarColor } from "@/lib/avatarUtils";
import { getStatusIcon } from "@/components/StatusPicker";
import { getPriorityIcon } from "@/components/PriorityPicker";
import { getHealthIcon } from "@/components/HealthPicker";
import RoleDropdown from "@/components/RoleDropdown";
import { cx } from "@/utils/cx";

const ROLE_CHIP_COLOR = {
  Owner: "purple",
  Admin: "blue",
  "Project Manager": "cyan",
  "Team Lead": "orange",
  Member: "neutral",
  Viewer: "soft",
  Guest: "yellow",
};

function formatRelative(dateStr) {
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
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function isTaskOverdue(task) {
  if (!task?.due_date) return false;
  if (task.status === "Done" || task.status === "Canceled") return false;
  return new Date(task.due_date).getTime() < Date.now();
}

export default function MemberDetailDrawer({
  member,
  isOpen,
  onClose,
  tasks = [],
  projects = [],
  workload = null,
  canManageRoles = false,
  isSelf = false,
  onRoleChange,
  onOpenTask,
  onOpenProject,
}) {
  const [taskTab, setTaskTab] = useState("active");

  useEffect(() => {
    setTaskTab("active");
  }, [member?.id, member?.clerk_user_id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const memberTasks = useMemo(() => {
    if (!member) return [];
    const mId = String(member.id ?? "");
    const mClerk = String(member.clerk_user_id ?? "");
    const mEmail = String(member.email ?? "").toLowerCase();

    return tasks.filter((t) => {
      const aId = String(t.assignee_id ?? t.assigneeId ?? "");
      const aClerk = String(t.assignee_clerk_id ?? t.assignee?.clerk_user_id ?? "");
      const aEmail = String(t.assignee_email ?? t.assignee?.email ?? "").toLowerCase();
      return (
        (mId && aId && aId === mId) ||
        (mClerk && aClerk && aClerk === mClerk) ||
        (mEmail && aEmail && aEmail === mEmail)
      );
    });
  }, [member, tasks]);

  const activeTasks = useMemo(
    () =>
      memberTasks.filter((t) => t.status !== "Done" && t.status !== "Canceled"),
    [memberTasks],
  );
  const overdueTasks = useMemo(
    () => activeTasks.filter(isTaskOverdue),
    [activeTasks],
  );
  const doneTasks = useMemo(
    () => memberTasks.filter((t) => t.status === "Done"),
    [memberTasks],
  );

  const visibleTasks =
    taskTab === "overdue"
      ? overdueTasks
      : taskTab === "done"
        ? doneTasks
        : activeTasks;

  const memberProjects = useMemo(() => {
    if (!member) return [];
    const mId = String(member.id ?? "");
    const mEmail = String(member.email ?? "").toLowerCase();
    const mName = String(member.name ?? "").toLowerCase();
    const taskProjectIds = new Set(memberTasks.map((t) => String(t.project_id)));

    return projects.filter((p) => {
      const leadId = String(p.lead_id ?? p.lead?.id ?? "");
      const leadEmail = String(p.lead_email ?? p.lead?.email ?? "").toLowerCase();
      const leadName = String(p.lead_name ?? p.lead?.name ?? "").toLowerCase();
      const isLead =
        (mId && leadId && leadId === mId) ||
        (mEmail && leadEmail && leadEmail === mEmail) ||
        (mName && leadName && leadName === mName);
      return isLead || taskProjectIds.has(String(p.id));
    });
  }, [member, projects, memberTasks]);

  const isOwner = member?.role === "Owner";
  const canEditThisRole = canManageRoles && !isOwner && !isSelf;

  return (
    <AnimatePresence>
      {isOpen && member && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
          />

          {/* Slide-over drawer */}
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`${member.name || "Member"} details`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex h-full w-full max-w-[480px] flex-col gap-3 overflow-hidden border-l border-border-button-default bg-background-full p-4 shadow-2xl"
          >
            {/* Profile card */}
            <div className="flex shrink-0 flex-col gap-3 rounded-2xl bg-background-secondary-default p-2">
              <div className="flex items-start justify-between gap-3 px-2 pt-2">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="relative shrink-0">
                    {member.avatar_url ? (
                      <img
                        src={member.avatar_url}
                        alt={member.name}
                        className="size-12 rounded-full border border-border-button-default object-cover"
                      />
                    ) : (
                      <div
                        className={cx(
                          "flex size-12 items-center justify-center rounded-full text-title-3-semibold text-white",
                          getAvatarColor(member.name, member.email),
                        )}
                      >
                        {(member.name || "U").charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span
                      className={cx(
                        "absolute right-0 bottom-0 size-3 rounded-full border-2 border-background-secondary-default",
                        member.is_online || isSelf ? "bg-emerald-500" : "bg-text-tertiary/60",
                      )}
                      aria-hidden
                    />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-headline-medium text-text-primary">
                      {member.name || "Unnamed member"}
                    </h2>
                    <p className="flex items-center gap-1.5 truncate text-caption-1-medium text-text-secondary">
                      <RiMailLine className="size-3.5 shrink-0 text-foreground-icon-tertiary" />
                      <span className="truncate">{member.email}</span>
                    </p>
                  </div>
                </div>

                <Button
                  variant="secondary"
                  size="small"
                  iconOnly
                  leadingIcon={RiCloseLine}
                  aria-label="Close member details"
                  onClick={onClose}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2lg bg-background-inner-default px-3 py-2.5 shadow-card">
                <div className="flex items-center gap-2">
                  {canEditThisRole ? (
                    <RoleDropdown
                      value={member.role || "Member"}
                      onChange={(newRole) => onRoleChange?.(member.id, newRole)}
                    />
                  ) : (
                    <Chip
                      variant="bold"
                      color={ROLE_CHIP_COLOR[member.role] || "neutral"}
                    >
                      {member.role || "Member"}
                    </Chip>
                  )}
                </div>

                <span className="flex items-center gap-1.5 text-caption-1-medium text-text-tertiary">
                  {member.is_online || isSelf ? (
                    <Chip variant="caption" color="lime" className="gap-1.5 py-0.5">
                      <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                      Online now
                    </Chip>
                  ) : (
                    <>
                      <RiTimeLine className="size-3.5 shrink-0" />
                      Last seen {formatRelative(member.last_seen_at)}
                    </>
                  )}
                </span>
              </div>

              {/* Quick stats strip */}
              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-2lg bg-separator-border shadow-card">
                <div className="flex flex-col gap-0.5 bg-background-inner-default px-3 py-2 text-center">
                  <span className="text-caption-1-medium text-text-tertiary">Active</span>
                  <span className="text-headline-medium text-text-primary tabular-nums">
                    {workload?.activeTasks ?? activeTasks.length}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 bg-background-inner-default px-3 py-2 text-center">
                  <span className="text-caption-1-medium text-text-tertiary">Overdue</span>
                  <span
                    className={cx(
                      "text-headline-medium tabular-nums",
                      (workload?.overdueTasks ?? overdueTasks.length) > 0
                        ? "text-rose-500"
                        : "text-text-primary",
                    )}
                  >
                    {workload?.overdueTasks ?? overdueTasks.length}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5 bg-background-inner-default px-3 py-2 text-center">
                  <span className="text-caption-1-medium text-text-tertiary">Done</span>
                  <span className="text-headline-medium text-emerald-500 tabular-nums">
                    {workload?.completedTasks ?? doneTasks.length}
                  </span>
                </div>
              </div>
            </div>

            {/* Assigned Tasks */}
            <div className="flex min-h-0 flex-[1.2] flex-col gap-2 rounded-2xl bg-background-secondary-default p-2">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-2 pt-1.5">
                <p className="text-body-medium text-text-secondary">Assigned tasks</p>
                <SegmentedControl
                  aria-label="Filter member tasks"
                  selectedKeys={[taskTab]}
                  onSelectionChange={(keys) => {
                    const next = Array.from(keys)[0];
                    if (next) setTaskTab(String(next));
                  }}
                >
                  <SegmentedControlItem id="active" className="px-2 text-caption-1-medium">
                    Active ({activeTasks.length})
                  </SegmentedControlItem>
                  <SegmentedControlItem id="overdue" className="px-2 text-caption-1-medium">
                    Overdue ({overdueTasks.length})
                  </SegmentedControlItem>
                  <SegmentedControlItem id="done" className="px-2 text-caption-1-medium">
                    Done ({doneTasks.length})
                  </SegmentedControlItem>
                </SegmentedControl>
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2lg bg-background-inner-default shadow-card">
                {visibleTasks.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center px-4 py-8 text-center text-body-2-medium text-text-tertiary">
                    No {taskTab} tasks assigned to {member.name?.split(" ")[0] || "this member"}.
                  </div>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col divide-y divide-separator-border overflow-y-auto scrollbar-hide">
                    {visibleTasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => onOpenTask?.(task.id)}
                        className="group flex w-full cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-background-primary-hover"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0">
                            {getPriorityIcon(task.priority || "No priority")}
                          </span>
                          <span className="shrink-0">
                            {getStatusIcon(task.status || "Todo")}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-body-2-medium text-text-primary">
                              {task.title}
                            </p>
                            <p className="truncate font-mono text-[11px] text-text-tertiary">
                              {task.task_identifier || task.identifier || `TASK-${task.id}`}
                              {isTaskOverdue(task) && (
                                <span className="ml-1.5 font-sans text-rose-500">Overdue</span>
                              )}
                            </p>
                          </div>
                        </div>
                        <RiArrowRightUpLine className="size-4 shrink-0 text-foreground-icon-tertiary transition-colors group-hover:text-foreground-icon-primary" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Projects they lead / join */}
            <div className="flex min-h-0 flex-1 flex-col gap-2 rounded-2xl bg-background-secondary-default p-2">
              <div className="flex shrink-0 items-center justify-between px-2 pt-1.5">
                <p className="flex items-center gap-1.5 text-body-medium text-text-secondary">
                  <RiFolderLine className="size-4 text-foreground-icon-tertiary" />
                  Projects ({memberProjects.length})
                </p>
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2lg bg-background-inner-default shadow-card">
                {memberProjects.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center px-4 py-6 text-center text-body-2-medium text-text-tertiary">
                    Not linked to any projects yet.
                  </div>
                ) : (
                  <div className="flex min-h-0 flex-1 flex-col divide-y divide-separator-border overflow-y-auto scrollbar-hide">
                    {memberProjects.map((proj) => {
                      const isLead =
                        String(proj.lead_id ?? proj.lead?.id ?? "") === String(member.id ?? "");
                      return (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() => onOpenProject?.(proj.slug || proj.id)}
                          className="group flex w-full cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-background-primary-hover"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="shrink-0">
                              {getHealthIcon(proj.health || "On Track")}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-body-2-medium text-text-primary">
                                {proj.name}
                              </p>
                              <p className="truncate font-mono text-[11px] text-text-tertiary">
                                {proj.identifier || `PRJ-${proj.id}`}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {isLead && (
                              <Chip variant="caption" color="blue" className="py-0.5">
                                Lead
                              </Chip>
                            )}
                            <RiArrowRightUpLine className="size-4 text-foreground-icon-tertiary transition-colors group-hover:text-foreground-icon-primary" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
