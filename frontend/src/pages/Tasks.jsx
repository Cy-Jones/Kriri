import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback, startTransition, memo } from "react";
import { AnimatePresence } from "motion/react";
import { useOutletContext, useLocation, useSearchParams, useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  CheckSquare,
  FileText,
  Menu,
  X,
  AlignJustify,
  LayoutGrid,
  Filter,
  ListFilter,
  SlidersHorizontal,
  Settings2,
  Check,
  ChevronRight,
  ChevronDown,
  User,
  UserCheck,
  Calendar,
  Clock,
  Building,
  Box,
  Signal,
  CircleDashed,
  RotateCcw,
  GitFork,
  Type,
  Link2,
  Tag,
  AlertCircle,
} from "lucide-react";
import StatusPicker, { getStatusIcon } from "../components/StatusPicker";
import PriorityPicker, { getPriorityIcon } from "../components/PriorityPicker";
import LeadPicker from "../components/LeadPicker";
import DatePicker from "../components/DatePicker";
import ProgressPicker from "../components/ProgressPicker";
import ViewSwitcher from "../components/ViewSwitcher";
import ActionTooltip from "../components/ActionTooltip";
import { playUiSound } from "../lib/sound";
import { getAvatarColor, getInitial } from "../lib/avatarUtils";
import { api } from "../lib/api";
import { toast } from "../lib/toast";
import { HatchProgressTrack } from "../components/ui/ChartPrimitives";
import { Button } from "@/components/base/buttons/button";
import { Switch } from "@/components/base/switch/switch";
import { Kbd } from "@/components/base/kbd/kbd";
import { Counter } from "@/components/base/badges/counter";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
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
import TaskDetailsModal from "../components/TaskDetailsModal";
import RoleAccessNotice from "../components/RoleAccessNotice";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";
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
import { isInsideTokenMenu } from "../lib/tokenInputs";
import CreateTaskModal from "../components/CreateTaskModal";
import { TasksListSkeleton, TasksBoardSkeleton } from "../components/skeletons/PageSkeletons";
import { useDeferredSkeleton } from "../hooks/useDeferredSkeleton";
import Kanban from "./Kanban";
import { useUser, useOrganization } from "@clerk/react";
import { useSocket } from "../contexts/useSocket";
import { useListShortcuts } from "../hooks/useListShortcuts";
import { isBlockingOverlayOpen, isInputFocused } from "../hooks/useGlobalShortcuts";
import { useTheme } from "../contexts/ThemeContext";
import { formatKririDate, formatMemberDisplayName } from "../lib/userPreferences";
import { Format as Checklist } from "@lucasmarkes/hairline/react";
import { KririAgentIcon } from "../components/ai/KririAgentIcon";
import { useTasksStore, useProjectsStore, dataStore } from "../lib/dataStore";
import { viewStateStore } from "../lib/viewStateStore";

const SCOPE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "assigned", label: "Assigned to me" },
  { value: "created", label: "Created by me" },
];

const QUICK_FILTERS = [
  { value: "all", label: "All priorities & dates" },
  { value: "high", label: "High & Urgent priority" },
  { value: "due_week", label: "Due this week" },
  { value: "overdue", label: "Overdue" },
];

const TASK_STATUS_OPTIONS = [
  { value: "Backlog", number: 1 },
  { value: "Todo", number: 2 },
  { value: "In Progress", number: 3 },
  { value: "In Review", number: 4 },
  { value: "Done", number: 5 },
  { value: "Canceled", number: 6 },
];

const calculateTimeInStatus = (task) => {
  if (!task) return "1h";
  const dateStr = task.updated_at || task.created_at;
  if (!dateStr) return "1h";
  const diff = Math.max(0, Date.now() - new Date(dateStr).getTime());
  const minutes = Math.floor(diff / (1000 * 60));
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  return `${months}mo`;
};

let cachedTodayStartMs = 0;
let cachedNextMidnightMs = 0;
const getTodayStartMs = () => {
  const now = Date.now();
  if (now >= cachedNextMidnightMs) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    cachedTodayStartMs = d.getTime();
    cachedNextMidnightMs = cachedTodayStartMs + 86400000;
  }
  return cachedTodayStartMs;
};

const areTaskRowPropsEqual = (prevProps, nextProps) => {
  if (prevProps.task !== nextProps.task) {
    const p = prevProps.task;
    const n = nextProps.task;
    if (p.id !== n.id) return false;
    if (p.title !== n.title) return false;
    if (p.status !== n.status) return false;
    if (p.priority !== n.priority) return false;
    if (p.due_date !== n.due_date) return false;
    if (p.assignee_id !== n.assignee_id) return false;
    if (p.assignee_name !== n.assignee_name) return false;
    if (p.assignee_avatar_url !== n.assignee_avatar_url) return false;
    if (p.subtask_count !== n.subtask_count) return false;
    if (p.completed_subtask_count !== n.completed_subtask_count) return false;
    if (p.blocked_count !== n.blocked_count) return false;
    if (p.blocked_by_count !== n.blocked_by_count) return false;
    if (p.project_identifier !== n.project_identifier) return false;
    if (p.project_name !== n.project_name) return false;
    if (p.start_date !== n.start_date) return false;
    if (p.created_at !== n.created_at) return false;
    if (p.progress !== n.progress) return false;
    if (p.labels !== n.labels) return false;
    if (p.description !== n.description) return false;
  }
  if (prevProps.isHighlighted !== nextProps.isHighlighted) return false;
  if (prevProps.isSelected !== nextProps.isSelected) return false;
  if (prevProps.isChecked !== nextProps.isChecked) return false;
  if (prevProps.visibleProperties !== nextProps.visibleProperties) return false;
  if (prevProps.activePickerType !== nextProps.activePickerType) return false;
  if (prevProps.canManageIssues !== nextProps.canManageIssues) return false;
  if (prevProps.availableMembers !== nextProps.availableMembers) return false;
  if (prevProps.organization !== nextProps.organization) return false;
  if (prevProps.onMouseEnter !== nextProps.onMouseEnter) return false;
  if (prevProps.onMouseLeave !== nextProps.onMouseLeave) return false;
  if (prevProps.onClick !== nextProps.onClick) return false;
  if (prevProps.onTaskClick !== nextProps.onTaskClick) return false;
  if (prevProps.onToggleSelection !== nextProps.onToggleSelection) return false;
  if (prevProps.onTogglePicker !== nextProps.onTogglePicker) return false;
  if (prevProps.onUpdateProperty !== nextProps.onUpdateProperty) return false;
  if (prevProps.onUpdateAssignee !== nextProps.onUpdateAssignee) return false;
  if (prevProps.getAssigneeUsername !== nextProps.getAssigneeUsername) return false;
  if (prevProps.navigate !== nextProps.navigate) return false;
  return true;
};

const TaskRow = memo(function TaskRow({
  task,
  idx,
  isHighlighted,
  isSelected,
  isChecked,
  visibleProperties,
  activePickerType,
  availableMembers,
  organization,
  onMouseEnter,
  onMouseLeave,
  onClick,
  onTaskClick,
  onToggleSelection,
  onTogglePicker,
  onUpdateProperty,
  onUpdateAssignee,
  getAssigneeUsername,
  navigate,
  canManageIssues = true,
}) {
  const isDone = task.status === "Done";
  const isOverdue =
    task.due_date &&
    !isDone &&
    new Date(task.due_date).getTime() < getTodayStartMs();

  return (
    <div
      id={`task-row-desktop-${task.id}`}
      onMouseEnter={onMouseEnter ? () => onMouseEnter(task.id) : undefined}
      onMouseLeave={onMouseLeave}
      onClick={onClick || (() => onTaskClick?.(task.id))}
      className={`group relative flex items-center px-4 py-2.5 transition-colors cursor-pointer text-[13px] rounded-lg mx-1 ${
        activePickerType ? "z-40" : "z-0"
      } ${
        isHighlighted
          ? "bg-black/[0.05] dark:bg-white/[0.08]"
          : isChecked
            ? "bg-black/[0.04] dark:bg-white/[0.06]"
            : isSelected
              ? "bg-black/[0.03] dark:bg-white/[0.05]"
              : "hover:bg-black/[0.025] dark:hover:bg-white/[0.035]"
      }`}
      style={{ contentVisibility: activePickerType ? "visible" : "auto", containIntrinsicSize: "0 40px" }}
    >
      {/* 1. Selection Checkbox */}
      {canManageIssues ? (
        <ActionTooltip label={isChecked ? "Deselect issue" : "Select issue"} shortcut="X">
          <div
            role="checkbox"
            aria-checked={Boolean(isChecked)}
            aria-label={isChecked ? "Deselect issue" : "Select issue"}
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelection(task.id);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onToggleSelection(task.id);
              }
            }}
            className={`w-5 shrink-0 mr-3 flex items-center justify-start text-zinc-400 cursor-pointer transition-opacity focus-visible:opacity-100 ${
              isChecked ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            }`}
          >
            <div
              className={`w-3.5 h-3.5 rounded border transition-colors flex items-center justify-center hover:bg-black/[0.04] dark:hover:bg-white/[0.06] ${
                isChecked
                  ? "bg-accent border-accent text-white"
                  : "border-zinc-400/60 dark:border-zinc-600 hover:border-zinc-300"
              }`}
            >
              {isChecked && <Check size={10} strokeWidth={3} />}
            </div>
          </div>
        </ActionTooltip>
      ) : (
        <div className="w-5 shrink-0 mr-3" />
      )}

      {/* 2. Priority Column */}
      {visibleProperties.priority && (
        <div className="kriri-row-picker relative w-[85px] shrink-0 mr-3 flex items-center">
          <ActionTooltip
            label={
              canManageIssues
                ? `Priority: ${task.priority || "No priority"}`
                : `Priority: ${task.priority || "No priority"} (Read-only)`
            }
            shortcut={canManageIssues ? "P" : undefined}
          >
            <button
              type="button"
              disabled={!canManageIssues}
              onClick={
                canManageIssues
                  ? (e) => {
                      e.stopPropagation();
                      onTogglePicker(task.id, "priority");
                    }
                  : undefined
              }
              className={`flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-full text-zinc-600 dark:text-[#8a8f98] transition-colors text-[12px] font-medium max-w-full ${
                canManageIssues
                  ? "hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  : "cursor-default"
              }`}
            >
              {getPriorityIcon(task.priority || "No priority")}
              <span className="capitalize truncate">{task.priority || "None"}</span>
            </button>
          </ActionTooltip>

          {/* Inline Priority Picker */}
          {canManageIssues && activePickerType === "priority" && (
            <div className="absolute top-[calc(100%+4px)] left-0 z-50" onClick={(e) => e.stopPropagation()}>
              <PriorityPicker
                value={task.priority || "No priority"}
                onChange={(val) => {
                  onUpdateProperty(task.id, "priority", val);
                  onTogglePicker(task.id, null);
                }}
                onClose={() => onTogglePicker(task.id, null)}
              />
            </div>
          )}
        </div>
      )}

      {/* 3. Task Identifier */}
      {visibleProperties.id && (
        <div className="w-[110px] shrink-0 mr-3 flex items-center">
          <ActionTooltip label={`Copy issue ID (${task.project_identifier ? `${task.project_identifier}-${task.id}` : `TASK-${task.id}`})`}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const text = task.project_identifier
                  ? `${task.project_identifier}-${task.id}`
                  : `TASK-${task.id}`;
                navigator.clipboard?.writeText(text);
              }}
              className="font-mono text-[11px] text-zinc-500 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-white transition-colors truncate px-2 py-1 -ml-2 rounded-full hover:bg-black/[0.04] dark:hover:bg-white/[0.04] cursor-pointer"
            >
              {task.project_identifier
                ? `${task.project_identifier}-${task.id}`
                : `TASK-${task.id}`}
            </button>
          </ActionTooltip>
        </div>
      )}

      {/* 4. Status Column */}
      {visibleProperties.status && (
        <div className="kriri-row-picker relative w-[85px] shrink-0 mr-3 flex items-center">
          <ActionTooltip
            label={
              canManageIssues
                ? `Status: ${task.status || "Todo"}`
                : `Status: ${task.status || "Todo"} (Read-only)`
            }
            shortcut={canManageIssues ? "S" : undefined}
          >
            <button
              type="button"
              disabled={!canManageIssues}
              onClick={
                canManageIssues
                  ? (e) => {
                      e.stopPropagation();
                      onTogglePicker(task.id, "status");
                    }
                  : undefined
              }
              className={`flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-full text-zinc-600 dark:text-[#8a8f98] transition-colors text-[12px] font-medium max-w-full ${
                canManageIssues
                  ? "hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                  : "cursor-default"
              }`}
            >
              {getStatusIcon(task.status)}
              <span className="truncate">{task.status || "Todo"}</span>
            </button>
          </ActionTooltip>

          {/* Inline Status Picker */}
          {canManageIssues && activePickerType === "status" && (
            <div className="absolute top-[calc(100%+4px)] left-0 z-50" onClick={(e) => e.stopPropagation()}>
              <StatusPicker
                value={task.status || "Todo"}
                options={TASK_STATUS_OPTIONS}
                onChange={(val) => {
                  onUpdateProperty(task.id, "status", val);
                  onTogglePicker(task.id, null);
                }}
                onClose={() => onTogglePicker(task.id, null)}
              />
            </div>
          )}
        </div>
      )}

      {/* 5. Title & Summary */}
      <div className="flex-1 min-w-[200px] sm:min-w-[240px] mr-4 flex flex-col justify-center min-w-0">
        <span
          className={`truncate font-medium text-[13px] sm:text-[13.5px] transition-colors ${
            isDone
              ? "line-through text-zinc-400 dark:text-[#8a8f98]"
              : "text-zinc-900 dark:text-[#e8e8e8] group-hover:text-zinc-900 dark:group-hover:text-white"
          }`}
          title={task.title}
        >
          {task.title}
        </span>

        {visibleProperties.summary && (
          <p className="text-[11.5px] text-zinc-400 dark:text-[#8a8f98] truncate mt-0.5 line-clamp-1 max-w-full">
            {task.description
              ? task.description.split("\n\n")[0].replace(/[#*`_]/g, "")
              : "No description provided."}
          </p>
        )}
      </div>

      {/* 6. Project Column */}
      {visibleProperties.project && (
        <div className="w-[180px] lg:w-[220px] shrink-0 mr-4 hidden md:flex items-center text-[12px] text-zinc-500 dark:text-[#8a8f98] truncate">
          {task.project_name ? (
            <ActionTooltip label={`Project: ${task.project_name}`}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (task.project_id) {
                    navigate?.(`/projects/${task.project_id}`);
                  }
                }}
                className="flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-full hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer truncate max-w-full text-left"
              >
                <FileText size={12} className="shrink-0 text-zinc-400 dark:text-[#6e737d]" />
                <span className="truncate">{task.project_name}</span>
              </button>
            </ActionTooltip>
          ) : (
            <span className="text-zinc-400/40 dark:text-zinc-600/40 text-[11px] px-2 py-1 -ml-2">No project</span>
          )}
        </div>
      )}

      {/* 7. Subtasks Column */}
      {visibleProperties.subtasks && (
        <div className="w-[85px] shrink-0 mr-4 hidden sm:flex items-center text-[12px] text-zinc-600 dark:text-[#8a8f98]">
          {(task.subtask_count || 0) > 0 ? (
            <ActionTooltip label={`${task.subtask_count} subtask${task.subtask_count === 1 ? "" : "s"} (${task.completed_subtask_count || 0} completed)`}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTaskClick?.(task.id);
                }}
                className="flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-full hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer group/sub"
              >
                <CheckSquare
                  size={13}
                  strokeWidth={1.8}
                  className={
                    (task.completed_subtask_count || 0) === task.subtask_count
                      ? "text-emerald-500"
                      : (task.completed_subtask_count || 0) > 0
                        ? "text-emerald-500"
                        : "text-zinc-400 dark:text-[#6e737d] group-hover/sub:text-zinc-300"
                  }
                />
                <span className="tabular-nums font-medium">
                  {task.completed_subtask_count || 0}/{task.subtask_count}
                </span>
              </button>
            </ActionTooltip>
          ) : (
            <span className="text-zinc-300 dark:text-zinc-700 select-none px-2 py-1 -ml-2">—</span>
          )}
        </div>
      )}

      {/* 8. Dependencies Column */}
      {visibleProperties.dependencies && (
        <div className="w-[100px] shrink-0 mr-4 hidden md:flex items-center text-[12px]">
          {task.blocked_by_count > 0 && !isDone ? (
            <ActionTooltip label={`Blocked by ${task.blocked_by_count} incomplete task${task.blocked_by_count === 1 ? "" : "s"}`}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTaskClick?.(task.id);
                }}
                className="flex items-center gap-1.5 px-2 py-1 -ml-2 rounded-full text-amber-600 dark:text-amber-400 hover:text-amber-500 hover:bg-amber-500/10 dark:hover:bg-amber-400/10 transition-colors cursor-pointer"
                data-testid={`task-dependencies-badge-${task.id}`}
              >
                <AlertCircle size={13} strokeWidth={2} className="shrink-0" />
                <span className="font-medium">Blocked</span>
              </button>
            </ActionTooltip>
          ) : (
            <span className="text-zinc-300 dark:text-zinc-700 select-none px-2 py-1 -ml-2">—</span>
          )}
        </div>
      )}

      {/* 9. Progress Meter with ProgressPicker */}
      {visibleProperties.progress && (
        <div className="kriri-row-picker relative w-[90px] shrink-0 mr-4 hidden sm:flex items-center">
          <ActionTooltip label={canManageIssues ? `Progress: ${task.progress || 0}%` : `Progress: ${task.progress || 0}% (Read-only)`}>
            <button
              type="button"
              disabled={!canManageIssues}
              onClick={
                canManageIssues
                  ? (e) => {
                      e.stopPropagation();
                      onTogglePicker(task.id, "progress");
                    }
                  : undefined
              }
              className={`w-full flex items-center gap-2 px-2 py-1 -ml-2 rounded-full transition-colors text-left ${
                canManageIssues
                  ? "hover:bg-black/[0.04] dark:hover:bg-white/[0.04] cursor-pointer"
                  : "cursor-default"
              }`}
            >
              <HatchProgressTrack
                pct={task.progress || 0}
                tone={
                  (task.progress || 0) === 100
                    ? "emerald"
                    : (task.progress || 0) > 50
                      ? "accent"
                      : (task.progress || 0) > 0
                        ? "amber"
                        : "neutral"
                }
                heightClass="h-1.5"
                className="flex-1"
              />
              <span className="text-[11px] font-mono tabular-nums text-zinc-400 dark:text-[#8a8f98] w-7 text-right">
                {task.progress || 0}%
              </span>
            </button>
          </ActionTooltip>

          {/* Inline Progress Picker */}
          {canManageIssues && activePickerType === "progress" && (
            <div className="absolute top-[calc(100%+4px)] right-0 z-50" onClick={(e) => e.stopPropagation()}>
              <ProgressPicker
                value={task.progress || 0}
                onChange={(val) => {
                  onUpdateProperty(task.id, "progress", val);
                  onTogglePicker(task.id, null);
                }}
                onClose={() => onTogglePicker(task.id, null)}
                align="right"
              />
            </div>
          )}
        </div>
      )}

      {/* 10. Assignee Column with Avatar AND Name */}
      {visibleProperties.assignee && (
        <div className="kriri-row-picker relative w-[130px] lg:w-[150px] shrink-0 mr-4 flex items-center">
          <ActionTooltip
            label={
              canManageIssues
                ? task.assignee_name
                  ? `Assigned to ${task.assignee_name}`
                  : "Assign issue"
                : `${task.assignee_name ? `Assigned to ${task.assignee_name}` : "Unassigned"} (Read-only)`
            }
            shortcut={canManageIssues ? "A" : undefined}
          >
            <button
              type="button"
              disabled={!canManageIssues}
              onClick={
                canManageIssues
                  ? (e) => {
                      e.stopPropagation();
                      onTogglePicker(task.id, "assignee");
                    }
                  : undefined
              }
              className={`flex items-center gap-2 px-2 py-1 -ml-2 rounded-full transition-colors w-full text-left max-w-full ${
                canManageIssues
                  ? "hover:bg-black/[0.04] dark:hover:bg-white/[0.04] cursor-pointer"
                  : "cursor-default"
              }`}
            >
              {task.assignee_name ? (
                <>
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white uppercase shrink-0 overflow-hidden ${getAvatarColor(
                      task.assignee_name,
                      task.assignee_email
                    )}`}
                  >
                    {task.assignee_avatar_url || task.assignee_avatar ? (
                      <img
                        src={task.assignee_avatar_url || task.assignee_avatar}
                        alt={task.assignee_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      getInitial(task.assignee_name, task.assignee_email)
                    )}
                  </div>
                  <span className="text-[12.5px] text-zinc-700 dark:text-[#c0c4cc] truncate">
                    {task.assignee_name}
                  </span>
                </>
              ) : (
                <div className="flex items-center gap-1.5 text-zinc-400 dark:text-[#8a8f98]">
                  <div className="w-[18px] h-[18px] rounded-[4px] border border-dashed border-zinc-400/50 dark:border-zinc-700 flex items-center justify-center">
                    <User size={10} />
                  </div>
                  <span className="text-[12px]">Unassigned</span>
                </div>
              )}
            </button>
          </ActionTooltip>

          {/* Inline Assignee Picker */}
          {canManageIssues && activePickerType === "assignee" && (
            <div className="absolute top-[calc(100%+4px)] right-0 z-50" onClick={(e) => e.stopPropagation()}>
              <LeadPicker
                value={
                  task.assignee_id
                    ? {
                        id: task.assignee_id,
                        name: task.assignee_name,
                        username: task.assignee_username,
                        email: task.assignee_email,
                        avatar_url: task.assignee_avatar_url,
                      }
                    : null
                }
                availableMembers={availableMembers}
                onChange={(member) => {
                  onUpdateAssignee(task.id, member);
                  onTogglePicker(task.id, null);
                }}
                onClose={() => onTogglePicker(task.id, null)}
                align="right"
                title="Assign to..."
                emptyLabel="No assignee"
                roleLabel=""
              />
            </div>
          )}
        </div>
      )}

      {/* 11. Due Date */}
      {visibleProperties.dueDate && (
        <div className="kriri-row-picker relative w-[110px] shrink-0 flex items-center justify-start text-[12px]">
          <ActionTooltip
            label={
              canManageIssues
                ? task.due_date
                  ? `Due: ${formatKririDate(task.due_date)}`
                  : "Set due date"
                : `${task.due_date ? `Due: ${formatKririDate(task.due_date)}` : "No due date"} (Read-only)`
            }
            shortcut={canManageIssues ? "D" : undefined}
          >
            <button
              type="button"
              disabled={!canManageIssues}
              onClick={
                canManageIssues
                  ? (e) => {
                      e.stopPropagation();
                      onTogglePicker(task.id, "due_date");
                    }
                  : undefined
              }
              className={`flex items-center justify-start gap-1.5 text-[11.5px] font-medium whitespace-nowrap py-1 px-2 -ml-2 rounded-full transition-colors text-left ${
                canManageIssues ? "cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.04]" : "cursor-default"
              } ${
                isOverdue
                  ? "text-rose-500 font-semibold"
                  : canManageIssues
                    ? "text-zinc-500 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-white"
                    : "text-zinc-500 dark:text-[#8a8f98]"
              }`}
            >
              <Calendar
                size={12}
                strokeWidth={1.75}
                className={`shrink-0 ${
                  isOverdue
                    ? "text-rose-500"
                    : "text-zinc-400 dark:text-[#6e737d] group-hover:text-zinc-600 dark:group-hover:text-zinc-400"
                }`}
              />
              <span className="whitespace-nowrap">
                {task.due_date ? formatKririDate(task.due_date) : "---"}
              </span>
            </button>
          </ActionTooltip>

          {/* Inline Date Picker */}
          {canManageIssues && activePickerType === "due_date" && (
            <div className="absolute top-[calc(100%+4px)] right-0 z-50" onClick={(e) => e.stopPropagation()}>
              <DatePicker
                value={task.due_date}
                placeholder="Due date"
                onChange={(date) => {
                  const val = date
                    ? date instanceof Date
                      ? date.toISOString()
                      : (() => {
                          const d = new Date(date);
                          return !isNaN(d.getTime()) ? d.toISOString() : String(date);
                        })()
                    : null;
                  onUpdateProperty(task.id, "due_date", val);
                  onTogglePicker(task.id, null);
                }}
                onClose={() => onTogglePicker(task.id, null)}
                align="right"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}, areTaskRowPropsEqual);

const TaskGroupSection = memo(function TaskGroupSection({
  groupTitle,
  groupTasks,
  isCollapsed,
  grouping,
  toggleGroupCollapse,
  setCreateInitialStatus,
  setIsCreateModalOpen,
  highlightedTaskId,
  selectedTaskId,
  activeTaskId,
  selectedTaskIds,
  visibleProperties,
  setHoveredTaskId,
  activePicker,
  setActivePicker,
  handleUpdateTaskProperty,
  handleUpdateTaskAssignee,
  toggleTaskSelection,
  navigate,
  availableMembers,
  organization,
  getAssigneeUsername,
  canManageIssues = true,
}) {
  const [renderLimit, setRenderLimit] = useState(18);

  useEffect(() => {
    if (groupTasks.length <= 18) {
      setRenderLimit(groupTasks.length);
    } else {
      setRenderLimit((prev) => Math.min(Math.max(prev, 18), groupTasks.length));
    }
  }, [groupTasks.length]);

  const targetIdx = useMemo(() => {
    if (!highlightedTaskId) return -1;
    return groupTasks.findIndex((t) => String(t.id) === String(highlightedTaskId));
  }, [groupTasks, highlightedTaskId]);

  const effectiveLimit = Math.max(renderLimit, targetIdx >= 0 ? targetIdx + 5 : 0);
  const visibleTasks = groupTasks.slice(0, effectiveLimit);

  const handleTaskClick = useCallback((taskId) => {
    navigate(`/tasks/${taskId}`);
  }, [navigate]);

  const handleMouseEnter = useCallback((taskId) => {
    setHoveredTaskId(taskId);
  }, [setHoveredTaskId]);

  const handleMouseLeave = useCallback(() => {
    setHoveredTaskId(null);
  }, [setHoveredTaskId]);

  const handleTogglePicker = useCallback((taskId, type) => {
    setActivePicker((prev) =>
      !type || (prev.type === type && prev.taskId === taskId)
        ? { type: null, taskId: null }
        : { type, taskId }
    );
  }, [setActivePicker]);

  return (
    <div className="flex flex-col mb-3">
      {grouping !== "none" && (
        <div
          role="button"
          tabIndex={0}
          aria-expanded={!isCollapsed}
          onClick={() => toggleGroupCollapse(groupTitle)}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleGroupCollapse(groupTitle);
            }
          }}
          className="flex items-center justify-between px-3 py-1.5 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-pointer text-[12.5px] font-semibold text-zinc-900 dark:text-white transition-colors select-none group rounded-md"
        >
          <div className="flex items-center gap-2">
            {isCollapsed ? (
              <ChevronRight size={13} className="text-zinc-400 dark:text-[#8a8f98]" />
            ) : (
              <ChevronDown size={13} className="text-zinc-400 dark:text-[#8a8f98]" />
            )}
            <div className="flex items-center gap-1.5">
              {grouping === "status" && getStatusIcon(groupTitle)}
              {grouping === "priority" && getPriorityIcon(groupTitle)}
              <span>{groupTitle}</span>
            </div>
            <span className="text-zinc-500 dark:text-[#8a8f98] text-[11px] font-mono px-1.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06]">
              {groupTasks.length}
            </span>
          </div>

          {canManageIssues && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCreateInitialStatus(grouping === "status" ? groupTitle : "Todo");
                setIsCreateModalOpen(true);
              }}
              className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white rounded hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-[opacity,color,background-color] cursor-pointer"
              title={`Add task to ${groupTitle}`}
            >
              <Plus size={13} />
            </button>
          )}
        </div>
      )}

      {!isCollapsed && (
        <>
          {visibleTasks.map((task, idx) => (
            <TaskRow
              key={task.id}
              task={task}
              idx={idx}
              isHighlighted={String(highlightedTaskId) === String(task.id)}
              isSelected={
                String(selectedTaskId) === String(task.id) ||
                (activeTaskId !== null && String(activeTaskId) === String(task.id))
              }
              isChecked={selectedTaskIds.has(task.id)}
              visibleProperties={visibleProperties}
              activePickerType={activePicker.taskId === task.id ? activePicker.type : null}
              availableMembers={availableMembers}
              organization={organization}
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
              onTaskClick={handleTaskClick}
              onToggleSelection={toggleTaskSelection}
              onTogglePicker={handleTogglePicker}
              onUpdateProperty={handleUpdateTaskProperty}
              onUpdateAssignee={handleUpdateTaskAssignee}
              getAssigneeUsername={getAssigneeUsername}
              navigate={navigate}
              canManageIssues={canManageIssues}
            />
          ))}

          {groupTasks.length > effectiveLimit && (
            <div className="flex justify-center py-1.5">
              <button
                type="button"
                onClick={() => setRenderLimit((prev) => prev + 35)}
                className="text-[11.5px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white px-3 py-1 rounded-full border border-black/10 dark:border-white/10 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
              >
                Load {Math.min(35, groupTasks.length - effectiveLimit)} more ({groupTasks.length - effectiveLimit} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
});

export default memo(function Tasks({ isActive = true }) {
  const { effectiveTheme } = useTheme();
  const outletCtx = useOutletContext();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useUser();
  const { organization } = useOrganization();
  const socket = useSocket();

  const [activeView, setActiveView] = useState(() => {
    const fromParam = searchParams.get("view");
    if (fromParam === "board" || fromParam === "list") return fromParam;
    const savedViewState = viewStateStore.getTasksView();
    if (savedViewState.activeView) return savedViewState.activeView;
    try {
      const saved = localStorage.getItem("kriri-task-view");
      if (saved === "board" || saved === "list") return saved;
    } catch {}
    return "list";
  });

  // Synchronize explicit ?view= query param changes (e.g. "Open on Board" from Inbox)
  useEffect(() => {
    const viewParam = searchParams.get("view");
    if ((viewParam === "board" || viewParam === "list") && viewParam !== activeView) {
      setActiveView(viewParam);
      viewStateStore.setTasksView({ activeView: viewParam });
    }
  }, [searchParams, activeView]);

  // Synchronize browser back/forward buttons with activeView
  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const view = params.get("view");
      if (view && (view === "board" || view === "list")) {
        setActiveView(view);
        viewStateStore.setTasksView({ activeView: view });
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleViewChange = (newView) => {
    if (newView === activeView) return;
    setActiveView(newView);
    viewStateStore.setTasksView({ activeView: newView });
    try {
      localStorage.setItem("kriri-task-view", newView);
    } catch {}

    // Update URL query parameter silently without triggering React Router page navigation / re-render lag
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("view", newView);
      window.history.replaceState(null, "", url.pathname + url.search);
    } catch {}
  };

  const isAuditMock = typeof window !== "undefined" && import.meta.env.DEV && (window.__AUDIT_MOCK_AUTH__ || window.localStorage?.getItem("audit_mock_auth") === "true");
  const scopeKey = user?.id ? `${user.id}:${organization?.id || "personal"}` : (isAuditMock ? "mock_user:personal" : null);
  const {
    role: workspaceRole,
    isGuest,
    canManageIssues,
    canViewTeam,
  } = useWorkspaceRole();

  // Authoritative server-state subscription (DataStore)
  const { tasks, setTasks, fetchTasks, tasksLoading } = useTasksStore();
  const loading = tasksLoading && tasks.length === 0;
  const showSkeleton = useDeferredSkeleton(loading, 180);

  useEffect(() => {
    const handleCreated = (e) => {
      if (e.detail) {
        dataStore.handleTaskCreated(e.detail);
      }
    };
    window.addEventListener("kriri:task-created", handleCreated);
    return () => window.removeEventListener("kriri:task-created", handleCreated);
  }, []);

  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [highlightedTaskId, setHighlightedTaskId] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createInitialStatus, setCreateInitialStatus] = useState("Todo");

  const [searchQuery, setSearchQueryState] = useState(() => {
    return viewStateStore.getTasksView().searchQuery || "";
  });
  const setSearchQuery = useCallback((val) => {
    setSearchQueryState((prev) => {
      const next = typeof val === "function" ? val(prev) : val;
      viewStateStore.setTasksView({ searchQuery: next });
      return next;
    });
  }, []);

  const [activeIndex, setActiveIndex] = useState(null);
  const hoveredTaskIdRef = useRef(null);
  const setHoveredTaskId = useCallback((taskId) => {
    hoveredTaskIdRef.current = taskId;
  }, []);

  const [selectedTaskIds, setSelectedTaskIds] = useState(() => {
    return viewStateStore.getTasksView().selectedTaskIds || new Set();
  });
  const [bulkMenu, setBulkMenu] = useState(null); // null | "status" | "assign" | "move"
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  const toggleTaskSelection = useCallback((id) => {
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      viewStateStore.setTasksView({ selectedTaskIds: next });
      return next;
    });
  }, []);

  const clearTaskSelection = useCallback(() => {
    setBulkMenu(null);
    setSelectedTaskIds(() => {
      const next = new Set();
      viewStateStore.setTasksView({ selectedTaskIds: next });
      return next;
    });
  }, []);

  const [activeFilter, setActiveFilterState] = useState(() => {
    return viewStateStore.getTasksView().activeFilter || "all";
  });
  const setActiveFilter = useCallback((val) => {
    setActiveFilterState(val);
    viewStateStore.setTasksView({ activeFilter: val });
  }, []);

  const [filterState, setFilterStateInternal] = useState(() => {
    const savedViewState = viewStateStore.getTasksView();
    if (savedViewState.filterState) return savedViewState.filterState;
    try {
      const saved = localStorage.getItem("kriri_tasks_filters");
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      status: [],
      priority: [],
      assignee: [],
      creator: [],
      project: [],
      dates: [],
      relations: [],
      content: "",
      advanced: "",
    };
  });

  const setFilterState = useCallback((updater) => {
    setFilterStateInternal((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      viewStateStore.setTasksView({ filterState: next });
      return next;
    });
  }, []);

  useEffect(() => {
    const statusParam = searchParams.get("status");
    if (!statusParam) return;
    setActiveFilter("all");
    setFilterState({
      status: [statusParam],
      priority: [],
      assignee: [],
      creator: [],
      project: [],
      dates: [],
      relations: [],
      content: "",
      advanced: "",
    });
  }, [searchParams, setActiveFilter, setFilterState]);

  const listScrollContainerRef = useRef(null);

  const handleListScroll = useCallback((e) => {
    viewStateStore.setTasksView({
      scrollTop: e.currentTarget.scrollTop,
      scrollLeft: e.currentTarget.scrollLeft,
    });
  }, []);

  useLayoutEffect(() => {
    const saved = viewStateStore.getTasksView();
    if (listScrollContainerRef.current) {
      if (saved.scrollTop > 0) {
        listScrollContainerRef.current.scrollTop = saved.scrollTop;
      }
      if (saved.scrollLeft > 0) {
        listScrollContainerRef.current.scrollLeft = saved.scrollLeft;
      }
    }
  }, [activeView]);

  const activeFiltersCount = useMemo(() => {
    return (
      (filterState.status?.length || 0) +
      (filterState.priority?.length || 0) +
      (filterState.assignee?.length || 0) +
      (filterState.creator?.length || 0) +
      (filterState.project?.length || 0) +
      (filterState.dates?.length || 0) +
      (filterState.relations?.length || 0) +
      (filterState.content?.trim() ? 1 : 0) +
      (filterState.advanced?.trim() ? 1 : 0)
    );
  }, [filterState]);

  const toggleFilter = (category, value) => {
    playUiSound("toggle");
    setFilterState((prev) => {
      const currentList = prev[category] || [];
      const exists = currentList.includes(value);
      const nextList = exists
        ? currentList.filter((v) => v !== value)
        : [...currentList, value];
      const nextState = { ...prev, [category]: nextList };
      try {
        localStorage.setItem("kriri_tasks_filters", JSON.stringify(nextState));
      } catch {}
      return nextState;
    });
  };

  const clearAllFilters = () => {
    playUiSound("toggle");
    setSearchQuery("");
    const emptyState = {
      status: [],
      priority: [],
      assignee: [],
      creator: [],
      project: [],
      dates: [],
      relations: [],
      content: "",
      advanced: "",
    };
    setFilterState(emptyState);
    try {
      localStorage.setItem("kriri_tasks_filters", JSON.stringify(emptyState));
    } catch {}
  };

  const [activeFilterCategory, setActiveFilterCategory] = useState(null);
  const [filterSearchTerm, setFilterSearchTerm] = useState("");
  const filterSearchInputRef = useRef(null);
  const [isAiFilterOpen, setIsAiFilterOpen] = useState(false);
  const [aiFilterQuery, setAiFilterQuery] = useState("");
  const aiFilterRef = useRef(null);
  const aiFilterInputRef = useRef(null);

  const applyAiFilter = (q) => {
    const parsed = parseAiFilterQuery(q, "tasks");
    if (!parsed) return;
    playUiSound("success");
    if (parsed.scope) {
      setActiveFilter(parsed.scope);
    }
    const hasFilterFields =
      (parsed.priorities?.length || 0) > 0 ||
      (parsed.statuses?.length || 0) > 0 ||
      (parsed.dates?.length || 0) > 0 ||
      (parsed.relations?.length || 0) > 0 ||
      (parsed.assigneeIds?.length || 0) > 0 ||
      (parsed.projectIds?.length || 0) > 0;
    if (hasFilterFields) {
      setFilterState((prev) => {
        const next = {
          ...prev,
          priority: Array.from(new Set([...(prev.priority || []), ...(parsed.priorities || [])])),
          status: Array.from(new Set([...(prev.status || []), ...(parsed.statuses || [])])),
          dates: Array.from(new Set([...(prev.dates || []), ...(parsed.dates || [])])),
          relations: Array.from(new Set([...(prev.relations || []), ...(parsed.relations || [])])),
          assignee: Array.from(new Set([...(prev.assignee || []), ...(parsed.assigneeIds || [])])),
          project: Array.from(new Set([...(prev.project || []), ...(parsed.projectIds || [])])),
        };
        try {
          localStorage.setItem("kriri_tasks_filters", JSON.stringify(next));
        } catch {}
        return next;
      });
    } else if (parsed.searchQuery) {
      setSearchQuery(parsed.searchQuery);
    }
    setIsAiFilterOpen(false);
    setIsFilterOpen(false);
    setAiFilterQuery("");
  };

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isDisplayOptionsOpen, setIsDisplayOptionsOpen] = useState(false);
  const [currentUserDb, setCurrentUserDb] = useState(() => api.getCached("/auth/me") || null);

  const DEFAULT_VISIBLE_PROPERTIES = useMemo(() => ({
    id: true,
    status: true,
    priority: true,
    assignee: true,
    dueDate: true,
    project: true,
    subtasks: true,
    dependencies: true,
    progress: false,
    summary: true,
  }), []);

  const [visibleProperties, setVisibleProperties] = useState(() => {
    const savedViewState = viewStateStore.getTasksView();
    if (savedViewState.visibleProperties) {
      return {
        id: true,
        status: true,
        priority: true,
        assignee: true,
        dueDate: true,
        project: true,
        subtasks: true,
        dependencies: true,
        progress: false,
        summary: true,
        ...savedViewState.visibleProperties,
      };
    }
    try {
      const saved = localStorage.getItem("kriri_tasks_display_properties");
      if (saved) {
        return {
          id: true,
          status: true,
          priority: true,
          assignee: true,
          dueDate: true,
          project: true,
          subtasks: true,
          dependencies: true,
          progress: false,
          summary: true,
          ...JSON.parse(saved),
        };
      }
    } catch {}
    return {
      id: true,
      status: true,
      priority: true,
      assignee: true,
      dueDate: true,
      project: true,
      subtasks: true,
      dependencies: true,
      progress: false,
      summary: true,
    };
  });

  const isNonDefaultDisplay = useMemo(() => {
    return Object.keys(DEFAULT_VISIBLE_PROPERTIES).some(
      (key) => Boolean(visibleProperties[key]) !== Boolean(DEFAULT_VISIBLE_PROPERTIES[key])
    );
  }, [visibleProperties, DEFAULT_VISIBLE_PROPERTIES]);

  const handleResetToDefaults = () => {
    playUiSound("toggle");
    setVisibleProperties(DEFAULT_VISIBLE_PROPERTIES);
    viewStateStore.setTasksView({ visibleProperties: DEFAULT_VISIBLE_PROPERTIES });
    try {
      localStorage.removeItem("kriri_tasks_display_properties");
    } catch {}
  };

  const handleSetDefaultProperties = () => {
    playUiSound("success");
    try {
      localStorage.setItem("kriri_tasks_display_properties", JSON.stringify(visibleProperties));
      localStorage.setItem("kriri_tasks_workspace_default_properties", JSON.stringify(visibleProperties));
    } catch {}
  };

  const toggleVisibleProperty = (propKey) => {
    playUiSound("toggle");
    setVisibleProperties((prev) => {
      const next = { ...prev, [propKey]: !prev[propKey] };
      viewStateStore.setTasksView({ visibleProperties: next });
      try {
        localStorage.setItem("kriri_tasks_display_properties", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const [showSubIssues, setShowSubIssues] = useState(() => {
    const savedViewState = viewStateStore.getTasksView();
    if (savedViewState.showSubIssues !== null) return savedViewState.showSubIssues;
    try {
      const saved = localStorage.getItem("kriri_tasks_show_sub_issues");
      if (saved !== null) return JSON.parse(saved);
    } catch {}
    return true;
  });

  const handleToggleSubIssues = () => {
    playUiSound("toggle");
    setShowSubIssues((prev) => {
      const next = !prev;
      viewStateStore.setTasksView({ showSubIssues: next });
      try {
        localStorage.setItem("kriri_tasks_show_sub_issues", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const [showColumnBackgrounds, setShowColumnBackgrounds] = useState(() => {
    const savedViewState = viewStateStore.getTasksView();
    if (savedViewState.showColumnBackgrounds !== null) return savedViewState.showColumnBackgrounds;
    try {
      return localStorage.getItem("kriri-task-show-column-backgrounds") === "true";
    } catch {
      return false;
    }
  });

  const handleToggleColumnBackgrounds = () => {
    playUiSound("toggle");
    setShowColumnBackgrounds((prev) => {
      const next = !prev;
      viewStateStore.setTasksView({ showColumnBackgrounds: next });
      try {
        localStorage.setItem("kriri-task-show-column-backgrounds", String(next));
      } catch {}
      return next;
    });
  };

  const [showEmptyColumns, setShowEmptyColumns] = useState(() => {
    const savedViewState = viewStateStore.getTasksView();
    if (savedViewState.showEmptyColumns !== null) return savedViewState.showEmptyColumns;
    try {
      const val = localStorage.getItem("kriri-task-show-empty-columns");
      return val !== null ? val === "true" : false;
    } catch {
      return false;
    }
  });

  const handleToggleEmptyColumns = () => {
    playUiSound("toggle");
    setShowEmptyColumns((prev) => {
      const next = !prev;
      viewStateStore.setTasksView({ showEmptyColumns: next });
      try {
        localStorage.setItem("kriri-task-show-empty-columns", String(next));
      } catch {}
      return next;
    });
  };

  const { projects: availableProjects } = useProjectsStore();

  useEffect(() => {
    if (!user && !isAuditMock) return;
    if (currentUserDb?.id) return;
    api
      .get("/auth/me", { ttl: 300000 })
      .then((me) => {
        if (me?.id) setCurrentUserDb(me);
      })
      .catch((err) => console.error("Failed to load user profile:", err));
  }, [user, currentUserDb?.id]);

  // Inline Interactive Pickers State (Linear Style)
  const [activePicker, setActivePicker] = useState({ type: null, taskId: null });
  const [availableMembers, setAvailableMembers] = useState(() => {
    if (organization?.id) {
      const cached = api.getCached(`/workspaces/${organization.id}/members`);
      if (Array.isArray(cached) && cached.length > 0) return cached;
    }
    return [];
  });

  const currentDbUserId = useMemo(() => {
    if (currentUserDb?.id) return currentUserDb.id;
    if (availableMembers.length > 0 && user) {
      const userEmail = (user.primaryEmailAddress?.emailAddress || user.emailAddresses?.[0]?.emailAddress || "").toLowerCase();
      const matched = availableMembers.find(
        (m) =>
          (user.id && (m.clerk_user_id === user.id || String(m.clerk_user_id) === String(user.id))) ||
          (userEmail && m.email && m.email.toLowerCase() === userEmail) ||
          (user.username && m.username && m.username.toLowerCase() === user.username.toLowerCase())
      );
      if (matched?.id) return matched.id;
    }
    return null;
  }, [currentUserDb, availableMembers, user]);

  // Load available members for inline Assignee Picker
  useEffect(() => {
    if (organization?.id) {
      if (!canViewTeam) {
        setAvailableMembers([]);
        return;
      }
      const cached = api.getCached(`/workspaces/${organization.id}/members`);
      if (Array.isArray(cached) && cached.length > 0) {
        setAvailableMembers((prev) => (prev === cached ? prev : cached));
        return;
      }
      api
        .get(`/workspaces/${organization.id}/members`, { ttl: 300000 })
        .then((data) => {
          if (Array.isArray(data)) setAvailableMembers(data);
        })
        .catch((err) => console.error("Failed to load members", err));
    } else if (user) {
      const myUsername =
        (typeof window !== "undefined" && localStorage.getItem("kriri-user-username")) ||
        user.username ||
        user.unsafeMetadata?.username ||
        "";
      setAvailableMembers([
        {
          id: user.id || "personal",
          name: user.fullName || "User",
          username: myUsername,
          email: user.primaryEmailAddress?.emailAddress || "",
          avatar_url: user.imageUrl,
          role: "Owner",
        },
      ]);
    }
  }, [organization?.id, user]);

  const getAssigneeUsername = useCallback(
    (task) => {
      if (!task) return "";

      // 1. Direct from task assignee_username if available from backend
      if (task.assignee_username) {
        return task.assignee_username.replace(/^@/, "");
      }

      // 2. Check in availableMembers by matching unique id or email
      if (availableMembers && availableMembers.length > 0) {
        const member = availableMembers.find(
          (m) =>
            (task.assignee_id != null && String(m.id) === String(task.assignee_id)) ||
            (task.assignee_clerk_user_id && m.clerk_user_id === task.assignee_clerk_user_id) ||
            (task.assignee_email && m.email && m.email.toLowerCase() === task.assignee_email.toLowerCase())
        );
        if (member?.username) {
          return member.username.replace(/^@/, "");
        }
        if (member?.email) {
          return member.email.split("@")[0].toLowerCase().replace(/[^a-z0-9_.-]/g, "");
        }
      }

      // 3. Check if assignee matches current logged-in user by strict ID or email
      const userEmail = (user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress || "").toLowerCase();
      const isCurrentUser =
        (user && task.assignee_id && (String(task.assignee_id) === String(currentDbUserId) || task.assignee_id === user.id)) ||
        (userEmail && task.assignee_email && task.assignee_email.toLowerCase() === userEmail);

      if (isCurrentUser) {
        const savedUsername =
          (typeof window !== "undefined" && localStorage.getItem("kriri-user-username")) ||
          user?.username ||
          user?.unsafeMetadata?.username;
        if (savedUsername) {
          return savedUsername.replace(/^@/, "");
        }
      }

      if (task.assignee_email) {
        return task.assignee_email.split("@")[0].toLowerCase().replace(/[^a-z0-9_.-]/g, "");
      }

      // 4. Fallback to clean name handle
      if (task.assignee_name) {
        return task.assignee_name.toLowerCase().replace(/\s+/g, "").replace(/[^a-z0-9_.-]/g, "");
      }

      return "user";
    },
    [availableMembers, user, currentDbUserId]
  );

  const handleUpdateTaskProperty = useCallback(async (taskId, property, value) => {
    setActivePicker({ type: null, taskId: null });
    if (!canManageIssues) {
      toast.error("Read-only access: Viewers and Guests cannot edit issues");
      return;
    }
    const prevTask = tasks.find((t) => String(t.id) === String(taskId));
    if (property === "status" && (value === "Done" || value === "Completed")) {
      playUiSound("success");
    } else {
      playUiSound("toggle");
    }

    // 0ms Optimistic UI update
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, [property]: value } : t))
    );

    try {
      const updated = await api.put(`/tasks/${taskId}`, { [property]: value });
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, ...updated } : t))
      );
    } catch (err) {
      if (prevTask) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? prevTask : t))
        );
      }
      toast.error(err?.message || `Failed to update issue ${property}`);
    }
  }, [canManageIssues, tasks, setTasks]);

  const handleUpdateTaskAssignee = useCallback(async (taskId, member) => {
    setActivePicker({ type: null, taskId: null });
    if (!canManageIssues) {
      toast.error("Read-only access: Viewers and Guests cannot reassign issues");
      return;
    }
    const prevTask = tasks.find((t) => String(t.id) === String(taskId));
    playUiSound("toggle");

    const patch = {
      assignee_id: member ? member.id : null,
      assignee_name: member ? member.name : null,
      assignee_username: member ? member.username : null,
      assignee_email: member ? member.email : null,
      assignee_clerk_user_id: member ? member.clerk_user_id : null,
      assignee_avatar_url: member ? member.avatar_url : null,
    };

    // 0ms Optimistic UI update
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, ...patch } : t))
    );

    try {
      const updated = await api.put(`/tasks/${taskId}`, patch);
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, ...updated } : t))
      );
    } catch (err) {
      if (prevTask) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? prevTask : t))
        );
      }
      toast.error(err?.message || "Failed to update assignee");
    }
  }, [canManageIssues, tasks, setTasks]);

  const handleBulkUpdateTasks = useCallback(async (apiPatch, optimisticPatch, successLabel) => {
    const ids = Array.from(selectedTaskIds);
    if (!canManageIssues || ids.length === 0 || isBulkUpdating) return;
    setBulkMenu(null);
    setIsBulkUpdating(true);
    const idSet = new Set(ids);
    const prevTasks = tasks;
    playUiSound(apiPatch.status === "Done" ? "success" : "toggle");

    // Optimistic update
    setTasks((prev) =>
      prev.map((t) => (idSet.has(t.id) ? { ...t, ...optimisticPatch } : t))
    );

    try {
      const results = await Promise.all(
        ids.map((id) => api.put(`/tasks/${id}`, apiPatch))
      );
      const updatedById = new Map(results.map((r) => [r.id, r]));
      setTasks((prev) =>
        prev.map((t) => (updatedById.has(t.id) ? { ...t, ...updatedById.get(t.id) } : t))
      );
      toast.success(`${successLabel} for ${ids.length} issue${ids.length === 1 ? "" : "s"}`);
      clearTaskSelection();
    } catch (err) {
      setTasks(prevTasks);
      toast.error(err?.message || "Bulk update failed");
    } finally {
      setIsBulkUpdating(false);
    }
  }, [selectedTaskIds, canManageIssues, isBulkUpdating, tasks, setTasks, clearTaskSelection]);

  const handleSelectKanbanTask = useCallback((id) => {
    navigate(`/tasks/${id}`);
  }, [navigate]);

  const [grouping, setGrouping] = useState(() => {
    const savedViewState = viewStateStore.getTasksView();
    if (savedViewState.grouping) return savedViewState.grouping;
    return (
      (typeof window !== "undefined" &&
        localStorage.getItem("kriri_tasks_grouping")) ||
      "status"
    );
  });
  const [collapsedGroups, setCollapsedGroups] = useState(() => {
    return viewStateStore.getTasksView().collapsedGroups || {};
  });
  const [sortOrder, setSortOrder] = useState(() => {
    return typeof window !== "undefined"
      ? localStorage.getItem("kriri-default-sort-order") || "priority_desc"
      : "priority_desc";
  });

  const toggleGroupCollapse = useCallback((groupKey) => {
    startTransition(() => {
      setCollapsedGroups((prev) => {
        const next = {
          ...prev,
          [groupKey]: !prev[groupKey],
        };
        viewStateStore.setTasksView({ collapsedGroups: next });
        return next;
      });
    });
  }, []);

  const handleGroupingChange = useCallback((val) => {
    startTransition(() => {
      setGrouping(val);
      viewStateStore.setTasksView({ grouping: val });
    });
    try {
      localStorage.setItem("kriri_tasks_grouping", val);
    } catch {}
  }, []);

  const filterRef = useRef(null);
  const displayOptionsRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setIsFilterOpen(false);
        setActiveFilterCategory(null);
        setFilterSearchTerm("");
      }
      if (
        aiFilterRef.current &&
        !aiFilterRef.current.contains(e.target) &&
        !isInsideTokenMenu(e.target)
      ) {
        setIsAiFilterOpen(false);
        setAiFilterQuery("");
      }
      if (displayOptionsRef.current && !displayOptionsRef.current.contains(e.target)) {
        setIsDisplayOptionsOpen(false);
      }
      if (!e.target.closest(".kriri-row-picker")) {
        setActivePicker({ type: null, taskId: null });
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleFilterShortcut = (e) => {
      if (e.defaultPrevented) return;
      if (typeof window !== "undefined" && localStorage.getItem("kriri-shortcuts-enabled") === "false") {
        return;
      }
      if (!/^\/(tasks|issues)\/?$/.test(window.location.pathname)) return;
      if (isInputFocused() || isBlockingOverlayOpen() || selectedTaskId) return;

      const key = e.key ? e.key.toLowerCase() : "";
      const isMod = e.metaKey || e.ctrlKey;

      // View switching: mod+1 (List), mod+2 (Board)
      if (isMod && !e.shiftKey && !e.altKey) {
        if (key === "1" || e.code === "Digit1") {
          e.preventDefault();
          handleViewChange("list");
          return;
        }
        if (key === "2" || e.code === "Digit2") {
          e.preventDefault();
          handleViewChange("board");
          return;
        }
      }

      // AI Filter: Alt+F (does not hijack global Cmd+K Command Palette)
      if (e.altKey && !isMod && !e.shiftKey && key === "f") {
        e.preventDefault();
        setIsFilterOpen(false);
        setIsDisplayOptionsOpen(false);
        setIsAiFilterOpen((prev) => {
          const next = !prev;
          if (next) {
            setTimeout(() => aiFilterInputRef.current?.focus(), 50);
          } else {
            setAiFilterQuery("");
          }
          return next;
        });
        return;
      }

      if (isMod || e.altKey || e.shiftKey) return;

      if (key === "f") {
        e.preventDefault();
        setIsDisplayOptionsOpen(false);
        setIsAiFilterOpen(false);
        setIsFilterOpen((prev) => {
          const next = !prev;
          if (next) {
            setTimeout(() => filterSearchInputRef.current?.focus(), 50);
          } else {
            setActiveFilterCategory(null);
            setFilterSearchTerm("");
          }
          return next;
        });
        return;
      }

      if (key === "v" || key === "o") {
        e.preventDefault();
        setIsFilterOpen(false);
        setIsAiFilterOpen(false);
        setIsDisplayOptionsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleFilterShortcut);
    return () => window.removeEventListener("keydown", handleFilterShortcut);
  }, [activeView, selectedTaskId]);

  // Asynchronous background revalidation using centralized DataStore
  useEffect(() => {
    if (!user && !isAuditMock) return;
    fetchTasks(scopeKey).catch((err) => {
      console.warn("Background tasks fetch error:", err);
    });
  }, [user?.id, organization?.id, scopeKey, fetchTasks, isAuditMock]);

  const availableCreators = useMemo(() => {
    const map = new Map();
    if (user) {
      map.set(user.id || "personal", {
        id: user.id || "personal",
        name: user.fullName || "User",
        avatar: user.imageUrl,
      });
    }
    tasks.forEach((t) => {
      const id = t.reporter_id || t.reporter_name;
      if (id && !map.has(id)) {
        map.set(id, {
          id: id,
          name: t.reporter_name || (typeof id === "string" ? id : "Creator"),
          avatar: null,
        });
      }
    });
    availableMembers.forEach((m) => {
      if (m.id && !map.has(m.id)) {
        map.set(m.id, {
          id: m.id,
          name: m.name || m.username || "Member",
          avatar: m.avatar_url,
        });
      }
    });
    return Array.from(map.values());
  }, [tasks, user, availableMembers]);

  const filterCounts = useMemo(() => {
    const counts = {
      status: {},
      priority: {},
      assignee: {},
      creator: {},
      relations: {},
      project: {},
      dates: {},
    };
    const todayStart = new Date().setHours(0, 0, 0, 0);
    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    tasks.forEach((t) => {
      // status
      const s = t.status || "Todo";
      counts.status[s] = (counts.status[s] || 0) + 1;

      // priority
      const p = t.priority || "No priority";
      counts.priority[p] = (counts.priority[p] || 0) + 1;

      // assignee
      if (!t.assignee_id && !t.assignee_name) {
        counts.assignee["unassigned"] = (counts.assignee["unassigned"] || 0) + 1;
      } else if (t.assignee_id) {
        counts.assignee[t.assignee_id] = (counts.assignee[t.assignee_id] || 0) + 1;
      }

      // creator
      if (!t.reporter_id && !t.reporter_name) {
        counts.creator["unknown"] = (counts.creator["unknown"] || 0) + 1;
      } else {
        if (t.reporter_id) counts.creator[t.reporter_id] = (counts.creator[t.reporter_id] || 0) + 1;
        if (t.reporter_name) counts.creator[t.reporter_name] = (counts.creator[t.reporter_name] || 0) + 1;
      }

      // relations
      if ((t.blocked_by_count || 0) > 0) {
        counts.relations["blocked"] = (counts.relations["blocked"] || 0) + 1;
      }
      if ((t.subtask_count || 0) > 0) {
        counts.relations["has_subtasks"] = (counts.relations["has_subtasks"] || 0) + 1;
      }
      if (t.parent_task_id) {
        counts.relations["is_subtask"] = (counts.relations["is_subtask"] || 0) + 1;
      }

      // project
      if (!t.project_id && !t.project_name) {
        counts.project["no_project"] = (counts.project["no_project"] || 0) + 1;
      } else {
        if (t.project_id) counts.project[t.project_id] = (counts.project[t.project_id] || 0) + 1;
        if (t.project_name) counts.project[t.project_name] = (counts.project[t.project_name] || 0) + 1;
      }

      // dates
      if (!t.due_date) {
        counts.dates["no_date"] = (counts.dates["no_date"] || 0) + 1;
      } else {
        counts.dates["has_date"] = (counts.dates["has_date"] || 0) + 1;
        const dueTime = new Date(t.due_date).getTime();
        if (t.status !== "Done" && dueTime < todayStart) {
          counts.dates["overdue"] = (counts.dates["overdue"] || 0) + 1;
        }
        if (dueTime >= todayStart && dueTime < todayStart + 24 * 60 * 60 * 1000) {
          counts.dates["due_today"] = (counts.dates["due_today"] || 0) + 1;
        }
        if (dueTime >= todayStart && dueTime <= nextWeek.getTime()) {
          counts.dates["due_week"] = (counts.dates["due_week"] || 0) + 1;
        }
        if (dueTime >= todayStart && dueTime <= nextMonth.getTime()) {
          counts.dates["due_month"] = (counts.dates["due_month"] || 0) + 1;
        }
      }
    });
    return counts;
  }, [tasks]);

  const FILTER_SECTIONS = useMemo(
    () => [
      {
        id: "core",
        categories: [
          {
            id: "status",
            label: "Status",
            icon: CircleDashed,
            items: [
              { value: "Backlog", label: "Backlog", icon: getStatusIcon("Backlog") },
              { value: "Todo", label: "Todo", icon: getStatusIcon("Todo") },
              { value: "In Progress", label: "In Progress", icon: getStatusIcon("In Progress") },
              { value: "In Review", label: "In Review", icon: getStatusIcon("In Review") },
              { value: "Done", label: "Done", icon: getStatusIcon("Done") },
              { value: "Canceled", label: "Canceled", icon: getStatusIcon("Canceled") },
            ],
          },
          {
            id: "assignee",
            label: "Assignee",
            icon: User,
            items: [
              { value: "unassigned", label: "Unassigned", isUnassigned: true },
              ...availableMembers.map((m) => {
                const subtext = m.username ? `@${m.username.replace(/^@/, "")}` : m.email;
                return {
                  value: m.id,
                  label: m.name ? (subtext ? `${m.name} (${subtext})` : m.name) : (m.username || m.email || "Member"),
                  name: m.name,
                  avatar: m.avatar_url,
                };
              }),
            ],
          },
          {
            id: "creator",
            label: "Creator",
            icon: UserCheck,
            items: availableCreators.map((c) => ({
              value: c.id,
              label: c.name,
              name: c.name,
              avatar: c.avatar,
            })),
          },
          {
            id: "priority",
            label: "Priority",
            icon: Signal,
            items: [
              { value: "No priority", label: "No priority", icon: getPriorityIcon("No priority") },
              { value: "Urgent", label: "Urgent", icon: getPriorityIcon("Urgent") },
              { value: "High", label: "High", icon: getPriorityIcon("High") },
              { value: "Medium", label: "Medium", icon: getPriorityIcon("Medium") },
              { value: "Low", label: "Low", icon: getPriorityIcon("Low") },
            ],
          },
          {
            id: "relations",
            label: "Relations",
            icon: GitFork,
            items: [
              { value: "blocked", label: "Blocked" },
              { value: "has_subtasks", label: "Has subtasks" },
              { value: "is_subtask", label: "Is a subtask" },
            ],
          },
          {
            id: "dates",
            label: "Dates",
            icon: Calendar,
            items: [
              { value: "due_today", label: "Due today" },
              { value: "due_week", label: "Due this week" },
              { value: "due_month", label: "Due this month" },
              { value: "overdue", label: "Overdue" },
              { value: "has_date", label: "Has due date" },
              { value: "no_date", label: "No due date" },
            ],
          },
        ],
      },
      {
        id: "projects",
        categories: [
          {
            id: "project",
            label: "Project",
            icon: Box,
            items: [
              { value: "no_project", label: "No project" },
              ...availableProjects.map((p) => ({
                value: p.id,
                label: p.name,
                identifier: p.identifier,
              })),
            ],
          },
        ],
      },
      {
        id: "content",
        categories: [
          {
            id: "content",
            label: "Content",
            icon: Type,
            isCustomContent: true,
            items: [],
          },
        ],
      },
    ],
    [availableMembers, availableCreators, availableProjects]
  );

  const FILTER_CATEGORIES = useMemo(
    () => FILTER_SECTIONS.flatMap((s) => s.categories),
    [FILTER_SECTIONS]
  );

  const flatSearchMatches = useMemo(() => {
    const q = filterSearchTerm.trim().toLowerCase();
    if (!q) return [];
    const matches = [];
    FILTER_CATEGORIES.forEach((cat) => {
      cat.items.forEach((item) => {
        if (
          item.label.toLowerCase().includes(q) ||
          cat.label.toLowerCase().includes(q)
        ) {
          matches.push({
            ...item,
            categoryId: cat.id,
            categoryLabel: cat.label,
            categoryIcon: cat.icon,
          });
        }
      });
    });
    return matches;
  }, [FILTER_CATEGORIES, filterSearchTerm]);

  const filteredTasks = useMemo(() => {
    let list = tasks;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (t) =>
          (t.title || "").toLowerCase().includes(q) ||
          (t.assignee_name || "").toLowerCase().includes(q) ||
          (t.status || "").toLowerCase().includes(q) ||
          (t.project_name || "").toLowerCase().includes(q) ||
          (t.project_identifier || "").toLowerCase().includes(q) ||
          String(t.id).includes(q)
      );
    }

    // Ownership Scope filtering
    if (activeFilter === "assigned" || activeFilter === "mine") {
      const userEmail = (user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress || "").toLowerCase();
      const clerkId = user?.id;
      list = list.filter((t) => {
        if (currentDbUserId && (t.assignee_id === currentDbUserId || String(t.assignee_id) === String(currentDbUserId))) return true;
        if (clerkId && (t.assignee_id === clerkId || t.assignee_clerk_user_id === clerkId || t.assignee_id === "personal")) return true;
        if (userEmail && t.assignee_email && t.assignee_email.toLowerCase() === userEmail) return true;
        return false;
      });
    } else if (activeFilter === "created") {
      const userEmail = (user?.primaryEmailAddress?.emailAddress || user?.emailAddresses?.[0]?.emailAddress || "").toLowerCase();
      const clerkId = user?.id;
      list = list.filter((t) => {
        if (currentDbUserId && (t.reporter_id === currentDbUserId || String(t.reporter_id) === String(currentDbUserId))) return true;
        if (clerkId && (t.reporter_id === clerkId || t.reporter_clerk_user_id === clerkId || t.reporter_id === "personal")) return true;
        if (userEmail && t.reporter_email && t.reporter_email.toLowerCase() === userEmail) return true;
        return false;
      });
    }

    // Rich multi-filters:
    // Status filter
    if (filterState.status?.length > 0) {
      list = list.filter((t) => filterState.status.includes(t.status || "Todo"));
    }

    // Priority filter
    if (filterState.priority?.length > 0) {
      list = list.filter((t) => {
        const p = t.priority || "No priority";
        return filterState.priority.includes(p);
      });
    }

    // Assignee filter
    if (filterState.assignee?.length > 0) {
      list = list.filter((t) => {
        if (filterState.assignee.includes("unassigned") && !t.assignee_id && !t.assignee_name) {
          return true;
        }
        return filterState.assignee.some((val) => {
          return (
            (t.assignee_id != null && String(t.assignee_id) === String(val)) ||
            (t.assignee_clerk_user_id && t.assignee_clerk_user_id === val) ||
            (t.assignee_email && t.assignee_email.toLowerCase() === String(val).toLowerCase())
          );
        });
      });
    }

    // Creator filter
    if (filterState.creator?.length > 0) {
      list = list.filter((t) => {
        return filterState.creator.some((val) => {
          return (
            (t.reporter_id != null && String(t.reporter_id) === String(val)) ||
            (t.reporter_clerk_user_id && t.reporter_clerk_user_id === val) ||
            (t.reporter_email && t.reporter_email.toLowerCase() === String(val).toLowerCase())
          );
        });
      });
    }

    // Relations filter
    if (filterState.relations?.length > 0) {
      list = list.filter((t) => {
        return filterState.relations.some((rel) => {
          if (rel === "blocked") return (t.blocked_by_count || 0) > 0;
          if (rel === "has_subtasks") return (t.subtask_count || 0) > 0;
          if (rel === "is_subtask") return !!t.parent_task_id;
          return false;
        });
      });
    }

    // Content filter
    if (filterState.content && filterState.content.trim()) {
      const cq = filterState.content.trim().toLowerCase();
      list = list.filter(
        (t) =>
          (t.title || "").toLowerCase().includes(cq) ||
          (t.description || "").toLowerCase().includes(cq)
      );
    }

    // Advanced structured filter
    if (filterState.advanced && filterState.advanced.trim()) {
      const todayMs = getTodayStartMs();
      list = list.filter((t) =>
        matchesAdvancedQuery(filterState.advanced, t, {
          isClosed: (item) =>
            ["Done", "Completed", "Canceled", "Cancelled"].includes(item.status),
          isOverdue: (item) => {
            if (["Done", "Completed", "Canceled", "Cancelled"].includes(item.status))
              return false;
            return Boolean(item.due_date) && new Date(item.due_date).getTime() < todayMs;
          },
          getStatus: (item) => item.status || "Todo",
          getPriority: (item) => item.priority || "No priority",
          getAssignee: (item) =>
            item.assignee_name || item.assignee_email
              ? { name: item.assignee_name, email: item.assignee_email }
              : null,
          getCreator: (item) =>
            item.reporter_name || item.reporter_email
              ? { name: item.reporter_name, email: item.reporter_email }
              : null,
          getProject: (item) =>
            [item.project_name, item.project_identifier]
              .filter(Boolean)
              .join(" "),
          getTextFields: (item) => [item.title, item.description, item.identifier],
        }),
      );
    }

    // Project filter
    if (filterState.project?.length > 0) {
      list = list.filter((t) => {
        if (filterState.project.includes("no_project") && !t.project_id && !t.project_name) {
          return true;
        }
        return filterState.project.some((val) => {
          return (
            t.project_id === val ||
            String(t.project_id) === String(val) ||
            (t.project_name && t.project_name.toLowerCase() === String(val).toLowerCase())
          );
        });
      });
    }

    // Dates filter
    if (filterState.dates?.length > 0) {
      const todayStart = new Date().setHours(0, 0, 0, 0);
      const now = new Date();
      const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      list = list.filter((t) => {
        return filterState.dates.some((dFilter) => {
          if (dFilter === "no_date") return !t.due_date;
          if (dFilter === "has_date") return !!t.due_date;
          if (!t.due_date) return false;
          const dueTime = new Date(t.due_date).getTime();
          if (dFilter === "overdue") {
            return t.status !== "Done" && dueTime < todayStart;
          }
          if (dFilter === "due_today") {
            return dueTime >= todayStart && dueTime < todayStart + 24 * 60 * 60 * 1000;
          }
          if (dFilter === "due_week") {
            return dueTime >= todayStart && dueTime <= nextWeek.getTime();
          }
          if (dFilter === "due_month") {
            return dueTime >= todayStart && dueTime <= nextMonth.getTime();
          }
          return false;
        });
      });
    }

    // Show sub-issues toggle
    if (!showSubIssues) {
      list = list.filter((t) => !t.parent_task_id);
    }

    const priorityWeights = { urgent: 4, high: 3, medium: 2, low: 1 };

    return [...list].sort((a, b) => {
      if (sortOrder === "priority_desc") {
        const pA = priorityWeights[(a.priority || "").toLowerCase()] || 0;
        const pB = priorityWeights[(b.priority || "").toLowerCase()] || 0;
        if (pA !== pB) return pB - pA;
      } else if (sortOrder === "due_date_asc") {
        if (a.due_date && b.due_date) return new Date(a.due_date) - new Date(b.due_date);
        if (a.due_date) return -1;
        if (b.due_date) return 1;
      } else if (sortOrder === "title_asc") {
        return (a.title || "").localeCompare(b.title || "");
      }
      return (new Date(b.created_at || 0) - new Date(a.created_at || 0)) || ((b.id || 0) - (a.id || 0));
    });
  }, [tasks, searchQuery, activeFilter, filterState, showSubIssues, sortOrder, user, currentDbUserId]);

  // Group tasks based on grouping configuration
  const groupedTasks = useMemo(() => {
    if (grouping === "none") {
      return { "All Tasks": filteredTasks };
    }

    const groups = {};

    if (grouping === "status") {
      const statusOrder = ["Backlog", "Todo", "In Progress", "In Review", "Done", "Canceled"];
      statusOrder.forEach((s) => {
        groups[s] = [];
      });
      filteredTasks.forEach((t) => {
        const s = t.status || "Todo";
        if (!groups[s]) groups[s] = [];
        groups[s].push(t);
      });
      const result = {};
      Object.keys(groups).forEach((key) => {
        if (groups[key].length > 0) {
          result[key] = groups[key];
        }
      });
      return Object.keys(result).length > 0 ? result : { Todo: [] };
    }

    if (grouping === "priority") {
      const priorityOrder = ["Urgent", "High", "Medium", "Low", "No priority"];
      priorityOrder.forEach((p) => {
        groups[p] = [];
      });
      filteredTasks.forEach((t) => {
        const p = t.priority || "No priority";
        if (!groups[p]) groups[p] = [];
        groups[p].push(t);
      });
      const result = {};
      Object.keys(groups).forEach((key) => {
        if (groups[key].length > 0) {
          result[key] = groups[key];
        }
      });
      return Object.keys(result).length > 0 ? result : { "No priority": [] };
    }

    if (grouping === "project") {
      filteredTasks.forEach((t) => {
        const p = t.project_name || "No Project";
        if (!groups[p]) groups[p] = [];
        groups[p].push(t);
      });
      return groups;
    }

    return { Tasks: filteredTasks };
  }, [filteredTasks, grouping]);

  const visualTasks = useMemo(
    () => Object.entries(groupedTasks).flatMap(([groupTitle, list]) => (collapsedGroups[groupTitle] ? [] : list)),
    [groupedTasks, collapsedGroups],
  );
  const activeTaskId =
    activeIndex !== null && visualTasks[activeIndex] ? visualTasks[activeIndex].id : null;

  // Keyboard navigation & Shortcuts for inline properties (S, P, A, D, X, Space, Enter)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.defaultPrevented) return;
      if (typeof window !== "undefined" && localStorage.getItem("kriri-shortcuts-enabled") === "false") {
        return;
      }
      if (!/^\/(tasks|issues)\/?$/.test(window.location.pathname)) return;
      if (isInputFocused() || isBlockingOverlayOpen() || selectedTaskId) return;

      if (e.key === "Escape") {
        if (activePicker.type) {
          e.preventDefault();
          setActivePicker({ type: null, taskId: null });
          return;
        }
        if (isFilterOpen || isDisplayOptionsOpen || isAiFilterOpen) {
          e.preventDefault();
          setIsFilterOpen(false);
          setIsDisplayOptionsOpen(false);
          setIsAiFilterOpen(false);
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // If an inline picker is open, let the picker handle its keys
      if (activePicker.type) return;

      const targetTask =
        visualTasks.find((t) => t.id === hoveredTaskIdRef.current) ||
        (activeIndex !== null && visualTasks[activeIndex] ? visualTasks[activeIndex] : null);

      if (!targetTask) return;

      switch (e.key.toLowerCase()) {
        case "s":
          if (!canManageIssues) return;
          e.preventDefault();
          setActivePicker({ type: "status", taskId: targetTask.id });
          break;
        case "p":
          if (!canManageIssues) return;
          e.preventDefault();
          setActivePicker({ type: "priority", taskId: targetTask.id });
          break;
        case "a":
          if (!canManageIssues) return;
          e.preventDefault();
          setActivePicker({ type: "assignee", taskId: targetTask.id });
          break;
        case "d":
          if (!canManageIssues) return;
          e.preventDefault();
          setActivePicker({ type: "due_date", taskId: targetTask.id });
          break;
        case "x":
        case " ":
          if (!canManageIssues) return;
          e.preventDefault();
          toggleTaskSelection(targetTask.id);
          break;
        case "enter":
          e.preventDefault();
          navigate(`/tasks/${targetTask.id}`);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    visualTasks,
    activeIndex,
    activePicker,
    isFilterOpen,
    isDisplayOptionsOpen,
    isAiFilterOpen,
    selectedTaskId,
    navigate,
    toggleTaskSelection,
    canManageIssues,
  ]);

  const [, setPreferencesTick] = useState(0);

  useEffect(() => {
    const handlePrefChange = () => setPreferencesTick((t) => t + 1);
    window.addEventListener("kriri-preferences-changed", handlePrefChange);
    window.addEventListener("storage", handlePrefChange);
    return () => {
      window.removeEventListener("kriri-preferences-changed", handlePrefChange);
      window.removeEventListener("storage", handlePrefChange);
    };
  }, []);

  useEffect(() => {
    const taskIdParam = searchParams.get("task") || location.state?.taskId;
    if (taskIdParam) {
      const parsedId = Number(taskIdParam) || taskIdParam;
      setHighlightedTaskId(parsedId);
      const targetIdx = filteredTasks.findIndex((t) => String(t.id) === String(parsedId));
      if (targetIdx !== -1) {
        setActiveIndex(targetIdx);
      }
      if (searchParams.get("modal") === "true" || searchParams.get("view") === "board") {
        startTransition(() => {
          setSelectedTaskId(parsedId);
        });
      } else {
        navigate(`/tasks/${parsedId}`, { replace: true });
      }
    }
  }, [location.search, location.state, filteredTasks.length, navigate]);

  useEffect(() => {
    if (!loading && highlightedTaskId) {
      const timer = setTimeout(() => {
        const desktopEl = document.getElementById(`task-row-desktop-${highlightedTaskId}`);
        const mobileEl = document.getElementById(`task-row-mobile-${highlightedTaskId}`);
        const el = (desktopEl && desktopEl.offsetParent !== null) ? desktopEl : (mobileEl && mobileEl.offsetParent !== null ? mobileEl : (desktopEl || mobileEl));
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [loading, highlightedTaskId]);

  useListShortcuts({
    items: visualTasks,
    activeIndex,
    setActiveIndex,
    onOpenItem: (task) => navigate(`/tasks/${task.id}`),
    onCreateItem: () => {
      if (canManageIssues) setIsCreateModalOpen(true);
    },
  });


  const openMobileNav = () => {
    if (outletCtx?.openMobileNav) {
      outletCtx.openMobileNav();
    } else {
      window.dispatchEvent(new CustomEvent("open-mobile-nav"));
    }
  };

  return (
    <div className="w-full flex-1 flex flex-col h-full min-h-0 min-w-0 overflow-hidden">
      {/* ROW 1: BoardUI Header matching Dashboard / Analytics / Team */}
      <header className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={openMobileNav}
            className="md:hidden p-1.5 -ml-1 text-foreground-icon-secondary hover:text-text-primary rounded-md hover:bg-background-secondary-hover transition-colors shrink-0 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu size={18} strokeWidth={1.75} />
          </button>
          <div className="min-w-0">
            <h1 className="text-[22px] sm:text-[24px] leading-tight font-semibold tracking-[-0.02em] text-text-primary truncate">
              Issues
            </h1>
            <p className="text-[12.5px] sm:text-[13px] text-text-secondary truncate tabular-nums">
              {filteredTasks.length} {filteredTasks.length === 1 ? "issue" : "issues"}
              {activeFiltersCount > 0 || searchQuery ? " matching filters" : " across workspace"}
            </p>
          </div>
        </div>

        {canManageIssues && (
          <ActionTooltip label="Create new issue" shortcut="C">
            <Button
              variant="primary"
              size="small"
              onClick={() => {
                setCreateInitialStatus("Todo");
                setIsCreateModalOpen(true);
              }}
              className="!rounded-full px-3.5 shrink-0"
            >
              <Plus size={13} strokeWidth={2.2} />
              New Issue
            </Button>
          </ActionTooltip>
        )}
      </header>

      <div className="h-px bg-separator-border w-full my-3 shrink-0" />

      {/* ROW 2: BoardUI SegmentedControl Scope Tabs on Left & Controls on Right */}
      <div className="flex items-center justify-between gap-3 mb-3 relative z-50 shrink-0">
        <div className="overflow-x-auto no-scrollbar max-w-full">
          <SegmentedControl
            aria-label="Issue scope"
            selectedKeys={[activeFilter]}
            onSelectionChange={(keys) => {
              const next = Array.from(keys)[0];
              if (next) {
                startTransition(() => {
                  setActiveFilter(String(next));
                });
              }
            }}
            className="w-fit shrink-0"
          >
            {SCOPE_OPTIONS.map((opt) => (
              <SegmentedControlItem key={opt.value} id={opt.value} className="text-caption-1-medium whitespace-nowrap">
                {opt.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>

        {/* Right: Controls (Filter & Display Options - Linear Style) */}
        <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0">
          {/* Filter Popover Button (Linear ListFilter) */}
          <div className="relative">
            <ActionTooltip label="Filter issues" shortcut="F">
              <button
                type="button"
                onClick={() => {
                  setIsDisplayOptionsOpen(false);
                  setIsFilterOpen((prev) => {
                    const next = !prev;
                    if (next) {
                      if (availableProjects.length === 0) {
                        dataStore.fetchProjects().catch(() => {});
                      }
                      setTimeout(() => filterSearchInputRef.current?.focus(), 50);
                    } else {
                      setActiveFilterCategory(null);
                      setFilterSearchTerm("");
                    }
                    return next;
                  });
                }}
                className={`w-[28px] h-[28px] rounded-md flex items-center justify-center transition-colors cursor-pointer relative ${
                  isFilterOpen || activeFiltersCount > 0 || !!searchQuery
                    ? "bg-black/[0.08] text-zinc-900 dark:bg-white/[0.12] dark:text-white"
                    : "bg-transparent text-zinc-500 hover:bg-black/[0.05] hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:bg-white/[0.06] dark:hover:text-white"
                }`}
              >
                <Filter size={13} />
                {(activeFiltersCount > 0 || !!searchQuery) && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-accent text-white text-[9.5px] font-bold flex items-center justify-center shadow-xs">
                    {activeFiltersCount + (searchQuery ? 1 : 0)}
                  </span>
                )}
              </button>
            </ActionTooltip>

            {/* Filter Popover (BoardUI) */}
            {isFilterOpen && (
              <div
                ref={filterRef}
                className={cx(
                  MENU_POPOVER_SURFACE,
                  MENU_POPOVER_COMPACT,
                  "absolute top-[calc(100%+8px)] right-0 w-[252px] max-w-[calc(100vw-24px)] z-50 flex flex-col gap-0.5 overflow-visible overflow-y-visible",
                )}
              >
                {/* Search Filter Header */}
                <div className="relative flex items-center gap-2 px-2.5 py-2 border-b border-separator-border mb-1">
                  <input
                    ref={filterSearchInputRef}
                    type="text"
                    aria-label="Search filters"
                    placeholder="Add Filter..."
                    value={filterSearchTerm}
                    onChange={(e) => setFilterSearchTerm(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsFilterOpen(false);
                        setActiveFilterCategory(null);
                        setFilterSearchTerm("");
                        e.currentTarget.blur();
                        return;
                      }
                      if (e.key === "Enter") {
                        const q = filterSearchTerm.trim();
                        if (q) {
                          setSearchQuery(q);
                          setIsFilterOpen(false);
                          setFilterSearchTerm("");
                        }
                      }
                    }}
                    className="w-full bg-transparent text-body-2-regular text-text-primary placeholder:text-text-placeholder outline-none"
                  />
                  <Kbd className="px-1.5 py-0.5 rounded-md shrink-0 pointer-events-none">F</Kbd>
                </div>

                {/* Filter items: Flat search list when typing, otherwise Category rows */}
                {filterSearchTerm.trim() ? (
                  <div className="flex flex-col gap-0.5 max-h-[280px] overflow-y-auto overflow-x-hidden custom-scrollbar">
                    {/* Instant Text Search Option */}
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery(filterSearchTerm.trim());
                        setIsFilterOpen(false);
                        setFilterSearchTerm("");
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer text-[12px] bg-accent/10 text-accent hover:bg-accent/15 font-medium mb-1 w-full"
                    >
                      <Search size={12} className="shrink-0" />
                      <span className="truncate">Search tasks for "{filterSearchTerm.trim()}"</span>
                    </button>

                    {flatSearchMatches.length === 0 ? (
                      <div className="px-3 py-2 text-[12px] text-zinc-400 dark:text-[#8a8f98]">
                        No matching filters
                      </div>
                    ) : (
                      flatSearchMatches.map((match) => {
                        const isSelected = (filterState[match.categoryId] || []).includes(match.value);
                        return (
                          <button
                            key={`${match.categoryId}-${match.value}`}
                            type="button"
                            onClick={() => toggleFilter(match.categoryId, match.value)}
                            className="flex items-center justify-between px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer text-[12px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-zinc-900 dark:text-[#e8e8e8] group"
                          >
                            <div className="flex items-center gap-2 truncate">
                              <div
                                className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? "bg-accent border-accent text-white"
                                    : "border-zinc-300 dark:border-zinc-600 group-hover:border-zinc-400"
                                }`}
                              >
                                {isSelected && <Check size={10} strokeWidth={3} />}
                              </div>
                              {match.avatar ? (
                                <div
                                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white uppercase shrink-0 ${getAvatarColor(
                                    match.name || match.label
                                  )}`}
                                >
                                  {getInitial(match.name || match.label)}
                                </div>
                              ) : match.icon ? (
                                <span className="shrink-0">{match.icon}</span>
                              ) : null}
                              <div className="flex flex-col min-w-0">
                                <span className="text-[10px] font-medium text-zinc-400 dark:text-[#8a8f98] leading-none">
                                  {match.categoryLabel}
                                </span>
                                <span className="truncate leading-tight font-medium">
                                  {match.label}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-0.5 relative">
                    {/* Top: AI filter & Advanced filter */}
                    <AiFilterMenuButton
                      onClick={() => {
                        setIsFilterOpen(false);
                        setActiveFilterCategory(null);
                        setIsAiFilterOpen(true);
                        setTimeout(() => aiFilterInputRef.current?.focus(), 50);
                      }}
                    />
                    <AdvancedFilterMenuItem
                      isOpen={activeFilterCategory === "__advanced__"}
                      onToggleOpen={() =>
                        setActiveFilterCategory(
                          activeFilterCategory === "__advanced__"
                            ? null
                            : "__advanced__",
                        )
                      }
                      onHoverOpen={() =>
                        setActiveFilterCategory("__advanced__")
                      }
                      value={filterState.advanced || ""}
                      placeholder={FILTER_PRESETS.tasks.advancedPlaceholder}
                      examples={FILTER_PRESETS.tasks.advancedExamples}
                      onApply={(val) => {
                        playUiSound("success");
                        setFilterState((prev) => {
                          const next = { ...prev, advanced: val };
                          try {
                            localStorage.setItem(
                              "kriri_tasks_filters",
                              JSON.stringify(next),
                            );
                          } catch {}
                          return next;
                        });
                        setActiveFilterCategory(null);
                        setIsFilterOpen(false);
                      }}
                      onClear={() => {
                        setFilterState((prev) => {
                          const next = { ...prev, advanced: "" };
                          try {
                            localStorage.setItem(
                              "kriri_tasks_filters",
                              JSON.stringify(next),
                            );
                          } catch {}
                          return next;
                        });
                      }}
                      onClose={() => setActiveFilterCategory(null)}
                    />
                    <div className={cx("h-px bg-separator-border my-1", MENU_DIVIDER_COMPACT)} />

                    {/* Category Sections */}
                    {FILTER_SECTIONS.map((section, sIdx) => (
                      <div key={section.id} className="flex flex-col gap-0.5">
                        {sIdx > 0 && (
                          <div className={cx("h-px bg-separator-border my-1", MENU_DIVIDER_COMPACT)} />
                        )}
                        {section.categories.map((cat) => {
                          const CatIcon = cat.icon;
                          const isOpen = activeFilterCategory === cat.id;
                          const catActiveCount = cat.isCustomContent
                            ? filterState.content?.trim()
                              ? 1
                              : 0
                            : (filterState[cat.id] || []).length;
                          return (
                            <div
                              key={cat.id}
                              className="relative"
                              onMouseEnter={() => {
                                if (typeof window !== "undefined" && window.innerWidth >= 768) {
                                  setActiveFilterCategory(cat.id);
                                }
                              }}
                            >
                              {/* Hover bridge (desktop/tablet flyout only) */}
                              {isOpen && (
                                <div className="hidden md:block absolute top-0 -left-2 w-2 h-full z-[55] pointer-events-auto" />
                              )}

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveFilterCategory(isOpen ? null : cat.id);
                                }}
                                className={cx(
                                  MENU_ITEM,
                                  MENU_ITEM_COMPACT,
                                  isOpen || catActiveCount > 0 ? MENU_ITEM_ACTIVE : MENU_ITEM_INTERACTIVE,
                                  "justify-between text-body-2-medium group",
                                )}
                              >
                                <div className="flex items-center gap-2">
                                  <CatIcon
                                    size={14}
                                    className={cx(
                                      "shrink-0 transition-colors",
                                      isOpen || catActiveCount > 0
                                        ? "text-foreground-icon-primary"
                                        : "text-foreground-icon-secondary group-hover:text-foreground-icon-primary",
                                    )}
                                  />
                                  <span>{cat.label}</span>
                                  {catActiveCount > 0 && (
                                    <Counter color="primary" className="min-w-[18px] px-1.5 tabular-nums">
                                      {catActiveCount}
                                    </Counter>
                                  )}
                                </div>
                                <ChevronRight
                                  size={13}
                                  className={cx(
                                    "text-foreground-icon-tertiary transition-transform duration-150",
                                    isOpen ? "rotate-90 md:rotate-0 text-foreground-icon-primary" : "opacity-70 group-hover:opacity-100",
                                  )}
                                />
                              </button>

                              {/* Responsive Submenu: inline accordion on mobile (<md), left flyout on md+ */}
                              {isOpen &&
                                (() => {
                                  const submenuBody = cat.isCustomContent ? (
                                    <>
                                      <div className="px-1 text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98]">
                                        Filter by content
                                      </div>
                                      <input
                                        type="text"
                                        aria-label="Filter by content"
                                        placeholder="Title or description..."
                                        value={filterState.content || ""}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setFilterState((prev) => {
                                            const next = { ...prev, content: val };
                                            try {
                                              localStorage.setItem("kriri_tasks_filters", JSON.stringify(next));
                                            } catch {}
                                            return next;
                                          });
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter") {
                                            setIsFilterOpen(false);
                                            setActiveFilterCategory(null);
                                          }
                                        }}
                                        className="w-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/10 dark:border-white/10 rounded-lg px-2.5 py-1.5 text-[12px] text-zinc-900 dark:text-white placeholder:text-zinc-400 outline-none font-medium"
                                        autoFocus
                                      />
                                      <div className="flex items-center justify-between px-1 text-[11px] pt-1 border-t border-black/[0.06] dark:border-white/[0.06]">
                                        {filterState.content ? (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setFilterState((prev) => {
                                                const next = { ...prev, content: "" };
                                                try {
                                                  localStorage.setItem("kriri_tasks_filters", JSON.stringify(next));
                                                } catch {}
                                                return next;
                                              });
                                            }}
                                            className="text-rose-500 hover:text-rose-600 font-medium cursor-pointer"
                                          >
                                            Clear
                                          </button>
                                        ) : (
                                          <span className="text-zinc-400">Type keywords</span>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setIsFilterOpen(false);
                                            setActiveFilterCategory(null);
                                          }}
                                          className="px-2.5 py-1 rounded-md bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-medium cursor-pointer ml-auto"
                                        >
                                          Done
                                        </button>
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div className="hidden md:block px-2 py-1 text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98]">
                                        {cat.label}
                                      </div>
                                      {cat.items.map((item) => {
                                        const isSelected = (filterState[cat.id] || []).includes(item.value);
                                        const count = filterCounts[cat.id]?.[item.value];
                                        return (
                                          <button
                                            key={item.value}
                                            type="button"
                                            onClick={() => toggleFilter(cat.id, item.value)}
                                            className="flex items-center justify-between px-2 py-1.5 rounded-lg text-left transition-colors cursor-pointer text-[12px] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-zinc-900 dark:text-[#e8e8e8] group"
                                          >
                                            <div className="flex items-center gap-2 truncate">
                                              <div
                                                className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                                  isSelected
                                                    ? "bg-accent border-accent text-white"
                                                    : "border-zinc-300 dark:border-zinc-600 group-hover:border-zinc-400"
                                                }`}
                                              >
                                                {isSelected && <Check size={10} strokeWidth={3} />}
                                              </div>
                                              {item.icon && <span className="shrink-0">{item.icon}</span>}
                                              {item.avatar ? (
                                                <div
                                                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white uppercase shrink-0 ${getAvatarColor(
                                                    item.name || item.label
                                                  )}`}
                                                >
                                                  {getInitial(item.name || item.label)}
                                                </div>
                                              ) : null}
                                              <span className="truncate font-medium">{item.label}</span>
                                            </div>
                                            {count !== undefined && (
                                              <span className="text-[10.5px] font-mono text-zinc-400 dark:text-[#8a8f98] ml-2">
                                                {count}
                                              </span>
                                            )}
                                          </button>
                                        );
                                      })}
                                    </>
                                  );

                                  return (
                                    <>
                                      <div
                                        className="md:hidden mt-0.5 mb-1 ml-2.5 pl-2 border-l border-black/[0.08] dark:border-white/[0.08] flex flex-col gap-1 max-h-[220px] overflow-y-auto overflow-x-hidden custom-scrollbar py-1"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        {submenuBody}
                                      </div>
                                      <div
                                        className={`hidden md:flex absolute top-0 right-[calc(100%+8px)] w-[220px] bg-white dark:bg-[#1a1b1e] border border-black/[0.08] dark:border-white/10 rounded-xl shadow-2xl z-[60] flex-col animate-in fade-in zoom-in-95 duration-100 overflow-x-hidden ${
                                          cat.isCustomContent
                                            ? "p-2.5 gap-2"
                                            : "p-1.5 gap-0.5 max-h-[320px] overflow-y-auto custom-scrollbar"
                                        }`}
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        {submenuBody}
                                      </div>
                                    </>
                                  );
                                })()}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}

                {/* Clear All Filters */}
                {activeFiltersCount > 0 && (
                  <div className="pt-1 mt-1 border-t border-black/[0.06] dark:border-white/[0.06]">
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 text-[11.5px] font-medium transition-colors cursor-pointer"
                    >
                      <span>Clear all filters</span>
                      <RotateCcw size={12} />
                    </button>
                  </div>
                )}
              </div>
            )}

            <AnimatePresence>
              {isAiFilterOpen && (
                <AiFilterPopover
                  mode="tasks"
                  popoverRef={aiFilterRef}
                  inputRef={aiFilterInputRef}
                  query={aiFilterQuery}
                  setQuery={setAiFilterQuery}
                  placeholder={FILTER_PRESETS.tasks.aiPlaceholder}
                  suggestions={FILTER_PRESETS.tasks.aiSuggestions}
                  onApply={applyAiFilter}
                  onClose={() => {
                    setIsAiFilterOpen(false);
                    setAiFilterQuery("");
                  }}
                />
              )}
            </AnimatePresence>
          </div>

          {/* Display Options Popover Button (Linear style with view switcher inside) */}
          <div className="relative">
            <ActionTooltip label="Display options" shortcut="V">
              <button
                type="button"
                onClick={() => {
                  setIsFilterOpen(false);
                  setIsDisplayOptionsOpen(!isDisplayOptionsOpen);
                }}
                className={`w-[28px] h-[28px] rounded-md flex items-center justify-center transition-colors cursor-pointer relative ${
                  isDisplayOptionsOpen
                    ? "bg-black/[0.08] text-zinc-900 dark:bg-white/[0.12] dark:text-white"
                    : "bg-transparent text-zinc-500 hover:bg-black/[0.05] hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:bg-white/[0.06] dark:hover:text-white"
                }`}
              >
                <SlidersHorizontal size={13} strokeWidth={2} />
              </button>
            </ActionTooltip>

            {/* Display Options Popover (BoardUI) */}
            {isDisplayOptionsOpen && (
              <div
                ref={displayOptionsRef}
                className={cx(
                  MENU_POPOVER_SURFACE,
                  "absolute top-[calc(100%+8px)] right-0 w-[288px] max-w-[calc(100vw-24px)] p-3 z-50 flex flex-col gap-3 overflow-visible overflow-y-visible",
                )}
              >
                {/* Centralized ViewSwitcher matching Project screen */}
                <ViewSwitcher
                  views={[
                    {
                      value: "list",
                      label: "List",
                      icon: <AlignJustify size={14} />,
                    },
                    {
                      value: "board",
                      label: "Board",
                      icon: <LayoutGrid size={14} />,
                    },
                  ]}
                  activeView={activeView}
                  onViewChange={handleViewChange}
                  layoutId="tasksViewActivePill"
                />

                {/* Grouping Select */}
                <div className="flex items-center justify-between pt-2.5 border-t border-separator-border">
                  <span className="text-body-2-medium text-text-secondary">Grouping</span>
                  <div className="relative">
                    <select
                      aria-label="Grouping"
                      value={grouping}
                      onChange={(e) => handleGroupingChange(e.target.value)}
                      className="rounded-lg border border-border-button-default bg-background-secondary-default pl-2.5 pr-7 py-1 text-caption-1-medium text-text-primary outline-none h-7 appearance-none cursor-pointer hover:bg-dropdown-item-hover-background transition-colors"
                    >
                      <option value="status">Status</option>
                      <option value="priority">Priority</option>
                      <option value="project">Project</option>
                      <option value="none">No grouping</option>
                    </select>
                    <ChevronDown
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-foreground-icon-secondary pointer-events-none"
                      size={13}
                    />
                  </div>
                </div>

                {/* Ordering Select */}
                <div className="flex items-center justify-between">
                  <span className="text-body-2-medium text-text-secondary">Ordering</span>
                  <div className="relative">
                    <select
                      aria-label="Ordering"
                      value={sortOrder}
                      onChange={(e) => {
                        setSortOrder(e.target.value);
                        localStorage.setItem("kriri-default-sort-order", e.target.value);
                      }}
                      className="rounded-lg border border-border-button-default bg-background-secondary-default pl-2.5 pr-7 py-1 text-caption-1-medium text-text-primary outline-none h-7 appearance-none cursor-pointer hover:bg-dropdown-item-hover-background transition-colors"
                    >
                      <option value="priority_desc">Priority</option>
                      <option value="due_date_asc">Due date</option>
                      <option value="created_desc">Newest first</option>
                      <option value="title_asc">Title</option>
                    </select>
                    <ChevronDown
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-foreground-icon-secondary pointer-events-none"
                      size={13}
                    />
                  </div>
                </div>

                {/* Show sub-issues Toggle Switch */}
                <div className="flex items-center justify-between pt-2.5 border-t border-separator-border">
                  <span className="text-body-2-medium text-text-primary">Show sub-issues</span>
                  <Switch
                    size="sm"
                    isSelected={Boolean(showSubIssues)}
                    onChange={handleToggleSubIssues}
                    aria-label="Show sub-issues"
                  />
                </div>

                {/* Board options (visible when activeView === 'board') */}
                {activeView === "board" && (
                  <div className="flex flex-col gap-2.5 pt-2.5 border-t border-separator-border">
                    <span className="text-caption-1-semibold text-text-tertiary">
                      Board options
                    </span>
                    <div className="flex items-center justify-between">
                      <span className="text-body-2-medium text-text-primary">
                        Show empty columns
                      </span>
                      <Switch
                        size="sm"
                        isSelected={Boolean(showEmptyColumns)}
                        onChange={handleToggleEmptyColumns}
                        aria-label="Show empty columns"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-body-2-medium text-text-primary">
                        Show background
                      </span>
                      <Switch
                        size="sm"
                        isSelected={Boolean(showColumnBackgrounds)}
                        onChange={handleToggleColumnBackgrounds}
                        aria-label="Show background"
                      />
                    </div>
                  </div>
                )}

                {/* Display Properties Pills */}
                <div className="flex flex-col gap-2 pt-2.5 border-t border-separator-border">
                  <span className="text-caption-1-semibold text-text-tertiary">
                    Display properties
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: "id", label: "ID" },
                      { key: "status", label: "Status" },
                      { key: "priority", label: "Priority" },
                      { key: "assignee", label: "Assignee" },
                      { key: "dueDate", label: "Due date" },
                      { key: "project", label: "Project" },
                      { key: "subtasks", label: "Subtasks" },
                      { key: "dependencies", label: "Dependencies" },
                      { key: "progress", label: "Progress" },
                      { key: "summary", label: "Summary" },
                    ].map((prop) => {
                      const isVisible = visibleProperties[prop.key];
                      return (
                        <button
                          key={prop.key}
                          type="button"
                          onClick={() => {
                            playUiSound("select");
                            toggleVisibleProperty(prop.key);
                          }}
                          className={cx(
                            "rounded-lg border px-2.5 py-1 text-caption-1-medium transition-colors cursor-pointer",
                            isVisible
                              ? "border-accent-500/30 bg-accent-500/12 text-accent-500"
                              : "border-border-button-default bg-background-secondary-default/50 text-text-secondary hover:bg-dropdown-item-hover-background hover:text-text-primary",
                          )}
                        >
                          {prop.label}
                        </button>
                      );
                    })}
                  </div>

                  {isNonDefaultDisplay && (
                    <div className="flex items-center justify-between pt-2.5 mt-2.5 border-t border-black/[0.06] dark:border-white/5">
                      <button
                        type="button"
                        onClick={handleResetToDefaults}
                        className="text-[12px] font-medium text-zinc-500 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-[#e8e8e8] px-1 cursor-pointer transition-colors"
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={handleSetDefaultProperties}
                        className="text-[12px] font-medium text-[#6e8eeb] hover:text-[#84a1f5] px-1 cursor-pointer transition-colors"
                      >
                        Set default for everyone
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Filter Chips Bar (Linear Style) */}
      {(activeFiltersCount > 0 || !!searchQuery) && (
        <div className="flex items-center flex-wrap gap-1.5 mb-3 px-1 text-[11.5px] animate-in fade-in duration-150 shrink-0">
          <span className="text-zinc-400 dark:text-[#8a8f98] text-[11px] font-medium mr-1">
            Filtered by:
          </span>
          {searchQuery && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/10">
              <span className="text-zinc-400 dark:text-[#8a8f98] font-medium">Search:</span>
              <span className="font-semibold truncate max-w-[140px]">"{searchQuery}"</span>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="p-0.5 hover:bg-black/10 dark:hover:bg-white/15 rounded-full cursor-pointer text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                title="Clear search"
              >
                <X size={11} />
              </button>
            </span>
          )}
          {filterState.content && filterState.content.trim() && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/10">
              <span className="text-zinc-400 dark:text-[#8a8f98] font-medium">Content:</span>
              <span className="font-semibold truncate max-w-[140px]">"{filterState.content}"</span>
              <button
                type="button"
                onClick={() =>
                  setFilterState((prev) => {
                    const next = { ...prev, content: "" };
                    try {
                      localStorage.setItem("kriri_tasks_filters", JSON.stringify(next));
                    } catch {}
                    return next;
                  })
                }
                className="p-0.5 hover:bg-black/10 dark:hover:bg-white/15 rounded-full cursor-pointer text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                title="Remove filter"
              >
                <X size={11} />
              </button>
            </span>
          )}
          {filterState.advanced && filterState.advanced.trim() && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#3b82f6]/10 text-[#3b82f6] dark:text-[#60a5fa] border border-[#3b82f6]/20">
              <span className="font-medium opacity-80">Advanced:</span>
              <span className="font-semibold font-mono truncate max-w-[180px]">{filterState.advanced}</span>
              <button
                type="button"
                onClick={() =>
                  setFilterState((prev) => {
                    const next = { ...prev, advanced: "" };
                    try {
                      localStorage.setItem("kriri_tasks_filters", JSON.stringify(next));
                    } catch {}
                    return next;
                  })
                }
                className="p-0.5 hover:bg-[#3b82f6]/15 rounded-full cursor-pointer transition-colors"
                title="Remove advanced filter"
              >
                <X size={11} />
              </button>
            </span>
          )}
          {Object.entries(filterState).map(([catKey, values]) => {
            if (!Array.isArray(values)) return null;
            const category = FILTER_CATEGORIES.find((c) => c.id === catKey);
            return values.map((val) => {
              const item = category?.items.find((i) => i.value === val);
              const label = item?.label || String(val);
              return (
                <span
                  key={`${catKey}-${val}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-zinc-800 dark:text-zinc-200 border border-black/[0.06] dark:border-white/10"
                >
                  <span className="text-zinc-400 dark:text-[#8a8f98] font-medium">
                    {category?.label || catKey}:
                  </span>
                  <span className="font-semibold">{label}</span>
                  <button
                    type="button"
                    onClick={() => toggleFilter(catKey, val)}
                    className="p-0.5 hover:bg-black/10 dark:hover:bg-white/15 rounded-full cursor-pointer text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
                    title="Remove filter"
                  >
                    <X size={11} />
                  </button>
                </span>
              );
            });
          })}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-zinc-500 hover:text-rose-500 dark:text-[#8a8f98] dark:hover:text-rose-400 ml-1.5 text-[11px] font-medium cursor-pointer transition-colors"
          >
            Clear all
          </button>
        </div>
      )}

      {/* Main Content Area: Board & Linear List */}
      {organization && !canManageIssues && (
        <RoleAccessNotice
          role={workspaceRole}
          variant="banner"
          className="mb-3 shrink-0"
        />
      )}

      {activeView === "board" ? (
        <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
          <Kanban
            embedded={true}
            tasks={tasks}
            setTasks={setTasks}
            activeFilter={activeFilter}
            searchQuery={searchQuery}
            showColumnBackgrounds={showColumnBackgrounds}
            showEmptyColumns={showEmptyColumns}
            onSelectTask={handleSelectKanbanTask}
            availableMembers={availableMembers}
            onUpdateTaskProperty={handleUpdateTaskProperty}
            onUpdateTaskAssignee={handleUpdateTaskAssignee}
            visibleProperties={visibleProperties}
            canManageIssues={canManageIssues}
            workspaceRole={workspaceRole}
          />
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
          {showSkeleton ? (
            <TasksListSkeleton />
          ) : tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center flex-1 max-w-sm mx-auto text-center gap-6 mt-10 animate-in fade-in zoom-in-95 duration-500">
          <div className="w-64 h-64 flex items-center justify-center relative overflow-visible">
            <Checklist theme={effectiveTheme} intensity={0.7} className="w-full h-full text-zinc-400 dark:text-[#8a8f98] opacity-80" />
          </div>

          <div className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-white tracking-tight">
              {canManageIssues
                ? "Create your first issue"
                : isGuest
                  ? "No assigned or shared issues"
                  : "No issues in this workspace yet"}
            </h2>
            <p className="text-[14px] text-zinc-500 dark:text-[#8a8f98] leading-relaxed">
              {canManageIssues
                ? "Issues are used to track work, bugs, and feature requests. Get started by organizing your work."
                : isGuest
                  ? "Issues assigned to or reported by you, or inside shared projects, will appear here in read-only mode."
                  : "Issues created by workspace contributors will appear here for you to inspect."}
            </p>
          </div>

          {canManageIssues && (
            <div className="flex items-center gap-3 mt-4">
              <Button
                variant="primary"
                size="small"
                onClick={() => setIsCreateModalOpen(true)}
                className="rounded-full px-4 text-[13px]"
              >
                <Plus size={14} strokeWidth={2.2} />
                New Issue
              </Button>
            </div>
          )}
        </div>
      ) : (
        /* Linear Style List View (Matches Images 4, 9, 10 & ListViewRenderer.jsx) */
        <div
          ref={listScrollContainerRef}
          onScroll={handleListScroll}
          className="flex-1 overflow-auto custom-scrollbar flex flex-col pb-24 md:pb-16 min-h-0"
        >
          <div className="min-w-max flex flex-col min-h-full pr-4">
            {/* Sticky Table Column Header */}
            <div className="flex items-center px-4 py-2 bg-[var(--card-bg,var(--background))] text-[12px] font-medium text-zinc-500 dark:text-[#8a8f98] select-none sticky top-0 z-20 shrink-0 mx-1 mt-1">
              <div className="w-5 shrink-0 mr-3" />
              {visibleProperties.priority && (
                <div className="w-[85px] shrink-0 mr-3">Priority</div>
              )}
              {visibleProperties.id && <div className="w-[110px] shrink-0 mr-3">ID</div>}
              {visibleProperties.status && (
                <div className="w-[85px] shrink-0 mr-3">Status</div>
              )}
              <div className="flex-1 min-w-[200px] sm:min-w-[240px] mr-4">Title</div>
              {visibleProperties.project && <div className="w-[180px] lg:w-[220px] shrink-0 mr-4 hidden md:block">Project</div>}
              {visibleProperties.subtasks && <div className="w-[85px] shrink-0 mr-4 hidden sm:block">Subtasks</div>}
              {visibleProperties.dependencies && <div className="w-[100px] shrink-0 mr-4 hidden md:block">Dependencies</div>}
              {visibleProperties.progress && <div className="w-[90px] shrink-0 mr-4 hidden sm:block">Progress</div>}
              {visibleProperties.assignee && <div className="w-[130px] lg:w-[150px] shrink-0 mr-4">Assignee</div>}
              {visibleProperties.dueDate && <div className="w-[110px] shrink-0 text-left">Due Date</div>}
            </div>

            {Object.entries(groupedTasks).map(([groupTitle, groupTasks]) => (
              <TaskGroupSection
                key={groupTitle}
                groupTitle={groupTitle}
                groupTasks={groupTasks}
                isCollapsed={collapsedGroups[groupTitle]}
                grouping={grouping}
                toggleGroupCollapse={toggleGroupCollapse}
                setCreateInitialStatus={setCreateInitialStatus}
                setIsCreateModalOpen={setIsCreateModalOpen}
                highlightedTaskId={highlightedTaskId}
                selectedTaskId={selectedTaskId}
                activeTaskId={activeTaskId}
                selectedTaskIds={selectedTaskIds}
                visibleProperties={visibleProperties}
                setHoveredTaskId={setHoveredTaskId}
                activePicker={activePicker}
                setActivePicker={setActivePicker}
                handleUpdateTaskProperty={handleUpdateTaskProperty}
                handleUpdateTaskAssignee={handleUpdateTaskAssignee}
                toggleTaskSelection={toggleTaskSelection}
                navigate={navigate}
                availableMembers={availableMembers}
                organization={organization}
                getAssigneeUsername={getAssigneeUsername}
                canManageIssues={canManageIssues}
              />
            ))}
          </div>
        </div>
          )}
        </div>
      )}

      {/* Task Details Modal (Always accessible from both List and Board) */}
      <TaskDetailsModal
        isOpen={!!selectedTaskId}
        onClose={() => {
          setSelectedTaskId(null);
          if (searchParams.has("task") || location.state?.taskId) {
            navigate("/tasks", { replace: true });
          }
        }}
        taskId={selectedTaskId}
        onNavigateTask={(nextId) => {
          startTransition(() => {
            setSelectedTaskId(nextId);
            setSearchParams(
              (prev) => {
                const next = new URLSearchParams(prev);
                next.set("task", nextId);
                return next;
              },
              { replace: true }
            );
          });
        }}
        onTaskUpdated={(updatedTask) => {
          setTasks((prev) =>
            prev.map((t) =>
              t.id === updatedTask.id ? { ...t, ...updatedTask } : t
            )
          );
        }}
        onTaskDeleted={(deletedId) => {
          setTasks((prev) => prev.filter((t) => t.id !== deletedId && String(t.id) !== String(deletedId)));
          setSelectedTaskId(null);
        }}
      />

      {/* Floating Bulk Action Bar */}
      {canManageIssues && selectedTaskIds.size > 0 && (
        <div
          role="toolbar"
          aria-label="Bulk issue actions"
          className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 rounded-full border border-black/10 dark:border-white/10 bg-[#1a1614] dark:bg-[var(--surface-elevated,#18191b)] text-white px-3 py-2 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.45)]"
        >
          <span className="text-[13px] font-semibold px-2 whitespace-nowrap">
            {selectedTaskIds.size} selected
          </span>

          <div className="relative">
            <button
              type="button"
              disabled={isBulkUpdating}
              onClick={() => setBulkMenu((m) => (m === "status" ? null : "status"))}
              className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-white/10 hover:bg-white/20 transition-colors cursor-pointer disabled:opacity-50"
            >
              Set status
            </button>
            {bulkMenu === "status" && (
              <div className={cx("absolute bottom-[calc(100%+10px)] left-0 w-48 py-1.5 z-50", MENU_POPOVER_SURFACE)}>
                {TASK_STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      handleBulkUpdateTasks(
                        { status: opt.value },
                        { status: opt.value },
                        `Status set to ${opt.value}`
                      )
                    }
                    className={cx("w-full text-left flex items-center gap-2", MENU_ITEM, MENU_ITEM_INTERACTIVE)}
                  >
                    {getStatusIcon(opt.value)}
                    <span className="truncate">{opt.value}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              disabled={isBulkUpdating}
              onClick={() => setBulkMenu((m) => (m === "assign" ? null : "assign"))}
              className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-white/10 hover:bg-white/20 transition-colors cursor-pointer disabled:opacity-50"
            >
              Assign
            </button>
            {bulkMenu === "assign" && (
              <div className={cx("absolute bottom-[calc(100%+10px)] left-0 w-64 max-h-64 overflow-y-auto py-1.5 z-50", MENU_POPOVER_SURFACE)}>
                <button
                  type="button"
                  onClick={() =>
                    handleBulkUpdateTasks(
                      { assignee_id: null },
                      { assignee_id: null, assignee_name: null, assignee_email: null, assignee_avatar_url: null },
                      "Unassigned"
                    )
                  }
                  className={cx("w-full text-left flex items-center gap-2", MENU_ITEM, MENU_ITEM_INTERACTIVE)}
                >
                  <User size={14} className="text-text-muted shrink-0" />
                  <span>Unassigned</span>
                </button>
                {availableMembers.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      handleBulkUpdateTasks(
                        { assignee_id: m.id },
                        {
                          assignee_id: m.id,
                          assignee_name: m.name,
                          assignee_email: m.email,
                          assignee_avatar_url: m.avatar_url,
                        },
                        `Assigned to ${m.name || m.email}`
                      )
                    }
                    className={cx("w-full text-left flex items-center gap-2.5", MENU_ITEM, MENU_ITEM_INTERACTIVE)}
                  >
                    {m.avatar_url ? (
                      <img src={m.avatar_url} alt="" className="w-5 h-5 rounded-full object-cover shrink-0" />
                    ) : (
                      <span
                        className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                        style={{ backgroundColor: getAvatarColor(m.name || m.email || "U") }}
                      >
                        {getInitial(m.name || m.email || "U")}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[12.5px] font-medium truncate">{m.name || m.username || "Teammate"}</div>
                      {m.email && <div className="text-[11px] text-text-muted truncate">{m.email}</div>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              disabled={isBulkUpdating}
              onClick={() => setBulkMenu((m) => (m === "move" ? null : "move"))}
              className="px-3 py-1.5 rounded-full text-[12px] font-medium bg-white/10 hover:bg-white/20 transition-colors cursor-pointer disabled:opacity-50"
            >
              Move
            </button>
            {bulkMenu === "move" && (
              <div className={cx("absolute bottom-[calc(100%+10px)] right-0 w-60 max-h-64 overflow-y-auto py-1.5 z-50", MENU_POPOVER_SURFACE)}>
                {availableProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      handleBulkUpdateTasks(
                        { project_id: p.id },
                        { project_id: p.id, project_name: p.name, project_identifier: p.identifier, project_slug: p.slug },
                        `Moved to ${p.name}`
                      )
                    }
                    className={cx("w-full text-left flex items-center justify-between gap-2", MENU_ITEM, MENU_ITEM_INTERACTIVE)}
                  >
                    <span className="truncate">{p.name}</span>
                    {p.identifier && <span className="text-[11px] text-text-muted font-mono shrink-0">{p.identifier}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Clear selection"
            onClick={clearTaskSelection}
            className="p-1.5 rounded-full hover:bg-white/15 transition-colors cursor-pointer ml-0.5"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Create Task Modal */}
      {canManageIssues && (
        <CreateTaskModal
          isOpen={isCreateModalOpen}
          initialStatus={createInitialStatus}
          onClose={() => setIsCreateModalOpen(false)}
          onTaskCreated={(newTask) => {
            setTasks((prev) => [newTask, ...prev]);
            setIsCreateModalOpen(false);
          }}
        />
      )}
    </div>
  );
});
