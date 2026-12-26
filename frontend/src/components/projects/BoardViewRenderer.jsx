import { ActionMenu, ActionMenuItem, ActionMenuSeparator } from "../ActionMenu";
import { useState, useEffect, useRef, useMemo, useCallback, memo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  LayoutGrid,
  FileText,
  Filter,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Search,
  Settings,
  Settings2,
  PanelRight,
  Layers,
  MoreHorizontal,
  CheckSquare,
  Compass,
  AlignJustify,
  AlignLeft,
  Sparkles,
  ListFilter,
  CircleDashed,
  Signal,
  Tag,
  User,
  Activity,
  Contact,
  Users,
  UserPen,
  Umbrella,
  Diamond,
  Flag,
  File,
  Feather,
  Box,
  Hexagon,
  CheckCircle2,
  XCircle,
  Check,
  X,
  Edit2,
  Network,
  Link2,
  Sidebar,
  Layout,
} from "lucide-react";
import { api } from "../../lib/api";
import { ProjectsEmptyIcon } from "../../components/EmptyStateIcons";
import CreateProjectModal from "../../components/CreateProjectModal";
import { ErrorBoundary } from "../../components/ErrorBoundary";
import { Button } from "@/components/base/buttons/button";
import * as DropdownPrimitive from "@radix-ui/react-dropdown-menu";
import DropdownMenu from "@/registry/components/dropdown-menu/dropdown-menu";
import { Progress } from "@/registry/components/progress/progress";
import { Badge } from "@/registry/components/badge/badge";
import MembersAvatarStack from "./MembersAvatarStack";
import { getAvatarColor, getInitial } from "../../lib/avatarUtils";
import PriorityPicker, {
  getPriorityIcon,
} from "../../components/PriorityPicker";
import LeadPicker from "../../components/LeadPicker";
import DatePicker from "../../components/DatePicker";
import ActionTooltip from "../../components/ActionTooltip";
import StatusPicker, {
  getStatusIcon,
  PROJECT_STATUS_OPTIONS,
  PROJECT_STATUS_VALUES,
  normalizeProjectStatus,
} from "../../components/StatusPicker";
import HealthPicker, { getHealthIcon } from "../../components/HealthPicker";
import ProgressPicker from "../../components/ProgressPicker";
import LabelPicker from "../../components/LabelPicker";
import MemberPicker from "../../components/MemberPicker";
import PickerWrapper from "../../components/PickerWrapper";

import {
  DndContext,
  DragOverlay,
  closestCorners,
  closestCenter,
  defaultDropAnimationSideEffects,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useDroppable } from "@dnd-kit/core";

// ============================================================================
// DND-KIT COMPONENTS FOR BOARD
// ============================================================================
const areProjectPropsEqual = (prevProps, nextProps) => {
  if (prevProps.project !== nextProps.project) {
    const p = prevProps.project;
    const n = nextProps.project;
    if (p.id !== n.id) return false;
    if (p.name !== n.name) return false;
    if (p.identifier !== n.identifier) return false;
    if (p.status !== n.status) return false;
    if (p.priority !== n.priority) return false;
    if (p.health !== n.health) return false;
    if (p.lead?.id !== n.lead?.id) return false;
    if (p.lead?.name !== n.lead?.name) return false;
    if (p.lead?.avatar_url !== n.lead?.avatar_url) return false;
    if (p.start_date !== n.start_date) return false;
    if (p.due_date !== n.due_date) return false;
    if (p.issue_count !== n.issue_count) return false;
    if (p.issues_count !== n.issues_count) return false;
    if (p.issuesCount !== n.issuesCount) return false;
    if (p.description !== n.description) return false;
  }
  if (prevProps.isSelected !== nextProps.isSelected) return false;
  if (prevProps.activePicker !== nextProps.activePicker) {
    const prevPickerActive =
      prevProps.activePicker?.projectId === prevProps.project.id
        ? prevProps.activePicker.type
        : null;
    const nextPickerActive =
      nextProps.activePicker?.projectId === nextProps.project.id
        ? nextProps.activePicker.type
        : null;
    if (prevPickerActive !== nextPickerActive) return false;
  }
  if (prevProps.availableMembers !== nextProps.availableMembers) return false;
  if (prevProps.config !== nextProps.config) return false;
  if (prevProps.canManageProjects !== nextProps.canManageProjects) return false;
  if (prevProps.onClick !== nextProps.onClick) return false;
  if (prevProps.onProjectClick !== nextProps.onProjectClick) return false;
  if (prevProps.onUpdateProject !== nextProps.onUpdateProject) return false;
  if (prevProps.onDeleteProject !== nextProps.onDeleteProject) return false;
  if (prevProps.setActivePicker !== nextProps.setActivePicker) return false;
  return true;
};

const SortableProjectItem = memo(function SortableProjectItem({
  project,
  onClick,
  onProjectClick,
  config,
  onDeleteProject,
  isSelected,
  activePicker,
  setActivePicker,
  canManageProjects,
  onUpdateProject,
  availableMembers = [],
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: project.id, data: project });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    contentVisibility: "auto",
    containIntrinsicSize: "0 140px",
    ...(isDragging ? { willChange: "transform", zIndex: 50 } : {}),
  };

  const issuesCount = useMemo(() => {
    if (typeof project.issue_count === "number") return project.issue_count;
    if (typeof project.issues_count === "number") return project.issues_count;
    if (typeof project.issuesCount === "number") return project.issuesCount;
    return 0;
  }, [project.issue_count, project.issues_count, project.issuesCount]);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick || (onProjectClick ? (e) => onProjectClick(project, e) : undefined)}
      className={`group rounded-xl p-3.5 flex flex-col gap-3 select-none ${
        isDragging
          ? "opacity-30 border-2 border-dashed border-black/20 dark:border-white/20 bg-transparent scale-[0.98]"
          : isSelected
            ? "bg-[#3b82f6]/10 border border-[#3b82f6]/40 shadow-sm cursor-grab active:cursor-grabbing transition-colors"
            : "bg-white dark:bg-[#18191c] hover:bg-zinc-50 dark:hover:bg-[#1c1d21] border border-black/[0.08] dark:border-white/[0.05] shadow-xs hover:shadow-md cursor-grab active:cursor-grabbing text-zinc-900 dark:text-zinc-100 transition-colors"
      }`}
    >
      <div className="flex items-start justify-between">
        <div className="font-mono text-[11px] text-zinc-400 dark:text-[#8a8f98] font-medium tracking-wider pt-0.5">
          {config.properties.id ? (project.identifier || project.id) : ""}
        </div>

        <div className="flex items-center gap-1.5 -mr-1">
          {config.properties.status && (
            <PickerWrapper
              open={
                activePicker?.type === "status" &&
                activePicker.projectId === project.id
              }
              onOpenChange={(open) => {
                if (open)
                  setActivePicker({ type: "status", projectId: project.id });
                else setActivePicker({ type: null, projectId: null });
              }}
              trigger={
                <div>
                  <ActionTooltip
                    label={normalizeProjectStatus(project.status)}
                    shortcut="P then S"
                  >
                    <div
                      role={canManageProjects ? "button" : undefined}
                      tabIndex={canManageProjects ? 0 : undefined}
                      aria-label={canManageProjects ? "Change project status" : undefined}
                      className={`relative text-zinc-600 dark:text-[#8a8f98] transition-colors flex items-center justify-center w-5 h-5 rounded ${canManageProjects ? "cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-[#e8e8e8]" : "cursor-default"}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePicker({
                          type: "status",
                          projectId: project.id,
                        });
                      }}
                      onKeyDown={(e) => {
                        if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          e.stopPropagation();
                          setActivePicker({
                            type: "status",
                            projectId: project.id,
                          });
                        }
                      }}
                    >
                      {getStatusIcon(normalizeProjectStatus(project.status))}
                    </div>
                  </ActionTooltip>
                </div>
              }
            >
              <StatusPicker
                value={normalizeProjectStatus(project.status)}
                options={PROJECT_STATUS_OPTIONS}
                onChange={(val) => onUpdateProject(project.id, { status: val })}
                onClose={() => setActivePicker({ type: null, projectId: null })}
              />
            </PickerWrapper>
          )}

          {config.properties.priority && (
            <PickerWrapper
              open={
                activePicker?.type === "priority" &&
                activePicker.projectId === project.id
              }
              onOpenChange={(open) => {
                if (open)
                  setActivePicker({ type: "priority", projectId: project.id });
                else setActivePicker({ type: null, projectId: null });
              }}
              trigger={
                <div>
                  <ActionTooltip
                    label="Change project priority"
                    shortcut="P then P"
                  >
                    <div
                      role={canManageProjects ? "button" : undefined}
                      tabIndex={canManageProjects ? 0 : undefined}
                      aria-label={canManageProjects ? "Change project priority" : undefined}
                      className={`relative text-zinc-600 dark:text-[#8a8f98] transition-colors flex items-center justify-center w-5 h-5 rounded ${canManageProjects ? "cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-[#e8e8e8]" : "cursor-default"}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePicker({
                          type: "priority",
                          projectId: project.id,
                        });
                      }}
                      onKeyDown={(e) => {
                        if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          e.stopPropagation();
                          setActivePicker({
                            type: "priority",
                            projectId: project.id,
                          });
                        }
                      }}
                    >
                      {getPriorityIcon(project.priority || "No priority")}
                    </div>
                  </ActionTooltip>
                </div>
              }
            >
              <PriorityPicker
                value={project.priority || "No priority"}
                onChange={(val) =>
                  onUpdateProject(project.id, { priority: val })
                }
                onClose={() => setActivePicker({ type: null, projectId: null })}
              />
            </PickerWrapper>
          )}

          <div
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <ActionMenu
              trigger={
                <ActionTooltip label="Project actions">
                  <button
                    type="button"
                    aria-label="Project actions"
                    className="text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-[#e8e8e8] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity flex items-center justify-center h-5 w-5 rounded-md hover:bg-black/[0.04] dark:hover:bg-white/[0.04] ml-1"
                  >
                    <MoreHorizontal size={13} />
                  </button>
                </ActionTooltip>
              }
            >
              {canManageProjects && (
                <>
                  <ActionMenuItem onClick={onClick}>
                    Edit project...
                  </ActionMenuItem>
                  <ActionMenuSeparator />
                  <ActionMenuItem
                    destructive
                    onClick={() =>
                      onDeleteProject && onDeleteProject(project.id)
                    }
                  >
                    Delete project
                  </ActionMenuItem>
                </>
              )}
            </ActionMenu>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 -mt-1">
        <Box size={16} className="text-[#f87171] min-w-[16px]" />
        <span
          className="text-[14px] font-medium text-zinc-900 dark:text-[#e8e8e8] truncate"
          title={project.name}
        >
          {project.name || "Untitled"}
        </span>
      </div>

      <div className="text-[13px] text-zinc-500 dark:text-[#8a8f98] leading-relaxed line-clamp-2 pr-2">
        {project.description || "No description provided."}
      </div>

      {config.properties.due_date && (
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-zinc-600 dark:text-[#8a8f98] mt-1">
          <span className="relative flex items-center gap-1.5 rounded px-1 py-0.5 -ml-1">
            <PickerWrapper
              open={
                activePicker?.type === "startDate" &&
                activePicker.projectId === project.id
              }
              onOpenChange={(open) => {
                if (open)
                  setActivePicker({ type: "startDate", projectId: project.id });
                else setActivePicker({ type: null, projectId: null });
              }}
              trigger={
                <span>
                  <ActionTooltip label="Set start date" shortcut="Ctrl S">
                    <span
                      role={canManageProjects ? "button" : undefined}
                      tabIndex={canManageProjects ? 0 : undefined}
                      aria-label={canManageProjects ? "Set start date" : undefined}
                      className={`transition-colors rounded px-1 py-0.5 ${canManageProjects ? "cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-[#e8e8e8]" : "cursor-default"}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePicker({
                          type: "startDate",
                          projectId: project.id,
                        });
                      }}
                      onKeyDown={(e) => {
                        if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          e.stopPropagation();
                          setActivePicker({
                            type: "startDate",
                            projectId: project.id,
                          });
                        }
                      }}
                    >
                      {project.start_date
                        ? new Date(project.start_date).toLocaleDateString(
                            "en-US",
                            { month: "short", day: "numeric" },
                          )
                        : "Sep 30th"}
                    </span>
                  </ActionTooltip>
                </span>
              }
            >
              <DatePicker
                value={project.start_date}
                onChange={(val) =>
                  onUpdateProject(project.id, { start_date: val })
                }
                onClose={() => setActivePicker({ type: null, projectId: null })}
                placeholder="Start date"
              />
            </PickerWrapper>

            <span className="text-[#5e636e]">&rarr;</span>

            <PickerWrapper
              open={
                activePicker?.type === "dueDate" &&
                activePicker.projectId === project.id
              }
              onOpenChange={(open) => {
                if (open)
                  setActivePicker({ type: "dueDate", projectId: project.id });
                else setActivePicker({ type: null, projectId: null });
              }}
              trigger={
                <span>
                  <ActionTooltip label="Set target date" shortcut="Ctrl D">
                    <span
                      role={canManageProjects ? "button" : undefined}
                      tabIndex={canManageProjects ? 0 : undefined}
                      aria-label={canManageProjects ? "Set target date" : undefined}
                      className={`transition-colors rounded px-1 py-0.5 ${canManageProjects ? "cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-[#e8e8e8]" : "cursor-default"}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePicker({
                          type: "dueDate",
                          projectId: project.id,
                        });
                      }}
                      onKeyDown={(e) => {
                        if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          e.stopPropagation();
                          setActivePicker({
                            type: "dueDate",
                            projectId: project.id,
                          });
                        }
                      }}
                    >
                      {project.due_date
                        ? new Date(project.due_date).toLocaleDateString(
                            "en-US",
                            { month: "short", day: "numeric" },
                          )
                        : "---"}
                    </span>
                  </ActionTooltip>
                </span>
              }
            >
              <DatePicker
                value={project.due_date}
                onChange={(val) =>
                  onUpdateProject(project.id, { due_date: val })
                }
                onClose={() => setActivePicker({ type: null, projectId: null })}
                placeholder="Target date"
              />
            </PickerWrapper>
          </span>
          <ActionTooltip label="Created date">
            <span className="flex items-center gap-1.5 cursor-default hover:text-zinc-900 dark:hover:text-[#e8e8e8] transition-colors rounded hover:bg-black/[0.04] dark:hover:bg-white/[0.04] px-1 py-0.5">
              <Calendar size={13} className="text-[#5e636e]" /> Sep 29
            </span>
          </ActionTooltip>
          <ActionTooltip label="Last updated">
            <span className="flex items-center gap-1.5 cursor-default hover:text-zinc-900 dark:hover:text-[#e8e8e8] transition-colors rounded hover:bg-black/[0.04] dark:hover:bg-white/[0.04] px-1 py-0.5">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-[#5e636e]"
              >
                <path d="M21 2v6h-6"></path>
                <path d="M21 13a9 9 0 1 1-3-7.7L21 8"></path>
              </svg>
              Sep 29
            </span>
          </ActionTooltip>
        </div>
      )}

      {/* Footer: Lead on Left & issues on Right */}
      <div className="flex items-center justify-between pt-1 border-t border-black/[0.06] dark:border-white/[0.04] text-[12.5px] text-zinc-600 dark:text-[#8a8f98] min-w-0">
        {config.properties.lead ? (
          <div className="relative min-w-0">
            <ActionTooltip label="Change project lead" shortcut="P then A">
              <div
                role={canManageProjects ? "button" : undefined}
                tabIndex={canManageProjects ? 0 : undefined}
                aria-label={canManageProjects ? "Change project lead" : undefined}
                className={`flex items-center gap-2 text-[13px] text-zinc-600 dark:text-[#8a8f98] px-1 py-0.5 -ml-1 rounded transition-colors w-fit ${canManageProjects ? "cursor-pointer hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-[#e8e8e8]" : "cursor-default"}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setActivePicker({ type: "lead", projectId: project.id });
                }}
                onKeyDown={(e) => {
                  if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePicker({ type: "lead", projectId: project.id });
                  }
                }}
              >
                {project.lead ? (
                  <div
                    className={`flex items-center justify-center w-5 h-5 rounded-full text-[9px] font-bold text-white uppercase overflow-hidden shrink-0 ${getAvatarColor(project.lead.name, project.lead.email)}`}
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
                  <div className="flex items-center justify-center w-[16px] h-[16px] rounded-[4px] border border-[#e2483d] bg-transparent text-[#e2483d] shrink-0">
                    <User size={10} />
                  </div>
                )}
                <span className="truncate max-w-[150px]">{project.lead?.name || "Unassigned"}</span>
              </div>
            </ActionTooltip>
            {activePicker?.type === "lead" &&
              activePicker.projectId === project.id && (
                <LeadPicker
                  value={project.lead}
                  availableMembers={availableMembers}
                  onChange={(val) => onUpdateProject(project.id, { lead: val })}
                  onClose={() => setActivePicker({ type: null, projectId: null })}
                />
              )}
          </div>
        ) : (
          <div />
        )}

        <div className="text-[12.5px] text-zinc-500 dark:text-[#8a8f98] shrink-0 font-normal">
          {issuesCount} {issuesCount === 1 ? "issue" : "issues"}
        </div>
      </div>
    </div>
  );
}, areProjectPropsEqual);

function ProjectCardPreview({ project, config }) {
  const issuesCount =
    typeof project.issue_count === "number"
      ? project.issue_count
      : typeof project.issues_count === "number"
        ? project.issues_count
        : typeof project.issuesCount === "number"
          ? project.issuesCount
          : 0;

  return (
    <article
      style={{ willChange: "transform" }}
      className="group rounded-xl p-3.5 flex flex-col gap-3 select-none pointer-events-none rotate-1 scale-[1.02] w-[320px] bg-white dark:bg-[#18191c] border border-black/[0.08] dark:border-white/[0.08] shadow-[0_20px_45px_rgba(0,0,0,0.18)] dark:shadow-[0_20px_45px_rgba(0,0,0,0.7)] text-zinc-900 dark:text-zinc-100"
    >
      <div className="flex items-start justify-between">
        <div className="font-mono text-[11px] text-zinc-400 dark:text-[#8a8f98] font-medium tracking-wider pt-0.5">
          {config?.properties?.id !== false ? (project.identifier || project.id) : ""}
        </div>

        <div className="flex items-center gap-1.5 -mr-1">
          {config?.properties?.status !== false && (
            <div className="text-zinc-600 dark:text-[#8a8f98] flex items-center justify-center w-5 h-5">
              {getStatusIcon(normalizeProjectStatus(project.status))}
            </div>
          )}

          {config?.properties?.priority !== false && (
            <div className="text-zinc-600 dark:text-[#8a8f98] flex items-center justify-center w-5 h-5">
              {getPriorityIcon(project.priority || "No priority")}
            </div>
          )}

          <div className="text-zinc-500 dark:text-[#8a8f98] flex items-center justify-center h-5 w-5 ml-1">
            <MoreHorizontal size={13} />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 -mt-1">
        <Box size={16} className="text-[#f87171] min-w-[16px]" />
        <span
          className="text-[14px] font-medium text-zinc-900 dark:text-[#e8e8e8] truncate"
          title={project.name}
        >
          {project.name || "Untitled"}
        </span>
      </div>

      {project.description && (
        <div className="text-[13px] text-zinc-500 dark:text-[#8a8f98] leading-relaxed line-clamp-2 pr-2">
          {project.description}
        </div>
      )}

      {config?.properties?.due_date !== false && (
        <div className="flex flex-wrap items-center gap-3 text-[12px] text-zinc-600 dark:text-[#8a8f98] mt-1">
          <span className="flex items-center gap-1.5 px-1 py-0.5 -ml-1">
            <span>
              {project.start_date
                ? new Date(project.start_date).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })
                : "Sep 30th"}
            </span>
            <span className="text-[#5e636e]">&rarr;</span>
            <span>
              {project.due_date
                ? new Date(project.due_date).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })
                : "---"}
            </span>
          </span>
          <span className="flex items-center gap-1.5 px-1 py-0.5">
            <Calendar size={13} className="text-[#5e636e]" /> Sep 29
          </span>
        </div>
      )}

      {/* Footer: Lead on Left & issues on Right */}
      <div className="flex items-center justify-between pt-1 border-t border-black/[0.06] dark:border-white/[0.04] text-[12.5px] text-zinc-600 dark:text-[#8a8f98] min-w-0">
        {config?.properties?.lead !== false ? (
          <div className="flex items-center gap-2 text-[13px] text-zinc-600 dark:text-[#8a8f98] px-1 py-0.5 -ml-1">
            {project.lead ? (
              <div
                className={`flex items-center justify-center w-5 h-5 rounded-full text-[9px] font-bold text-white uppercase overflow-hidden shrink-0 ${getAvatarColor(project.lead.name, project.lead.email)}`}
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
              <div className="flex items-center justify-center w-[16px] h-[16px] rounded-[4px] border border-[#e2483d] bg-transparent text-[#e2483d] shrink-0">
                <User size={10} />
              </div>
            )}
            <span className="truncate max-w-[150px]">
              {project.lead?.name || "Unassigned"}
            </span>
          </div>
        ) : (
          <div />
        )}

        <div className="text-[12.5px] text-zinc-500 dark:text-[#8a8f98] shrink-0 font-normal">
          {issuesCount} {issuesCount === 1 ? "issue" : "issues"}
        </div>
      </div>
    </article>
  );
}

function DroppableProjectColumn({ id, items, children, footer }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className="flex-col gap-3 flex-1 overflow-y-auto scrollbar-hide pr-1 pb-24 flex min-h-[150px]"
    >
      <SortableContext
        id={id}
        items={items}
        strategy={verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
      {footer}
    </div>
  );
}

// ============================================================================
// BOARD VIEW COMPONENT
// ============================================================================
export default memo(function BoardViewRenderer({
  projects,
  config,
  groupProjects,
  sortProjects,
  onUpdateProject,
  onDeleteProject,
  draggedProject,
  setDraggedProject,
  navigate,
  setIsCreateModalOpen,
  selectedProjects,
  setSelectedProjects,
  activePicker,
  setActivePicker,
  canManageProjects,
  availableMembers = [],
}) {
  const colDimension = config.columnsGrouping || "status";
  const rowDimension = config.rowsSubgrouping || "none";

  const [expandedHiddenRows, setExpandedHiddenRows] = useState({});
  const [hiddenColumnKeys, setHiddenColumnKeys] = useState([]);
  const toggleHiddenRow = (rowTitle) => {
    setExpandedHiddenRows((prev) => ({ ...prev, [rowTitle]: !prev[rowTitle] }));
  };

  const columnKeys = useMemo(() => {
    if (colDimension === "status") return PROJECT_STATUS_VALUES;
    if (colDimension === "priority")
      return ["Urgent", "High", "Medium", "Low", "No priority"];
    if (colDimension === "health")
      return ["On Track", "At Risk", "Off Track", "No updates"];

    const set = new Set();
    projects.forEach((p) => {
      if (colDimension === "lead" && p.lead?.name) set.add(p.lead.name);
      else if (colDimension === "labels" && p.labels?.[0]) set.add(p.labels[0]);
    });
    return Array.from(set).length > 0 ? Array.from(set) : ["Default Column"];
  }, [colDimension, projects]);

  const swimlaneRows = useMemo(() => {
    if (rowDimension === "none") return { All: projects };
    return groupProjects(projects, rowDimension);
  }, [projects, rowDimension, groupProjects]);

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 5 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 6,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const dropAnimationConfig = useMemo(
    () => ({
      duration: 0,
      sideEffects: defaultDropAnimationSideEffects({
        styles: {
          active: {
            opacity: "0.3",
          },
        },
      }),
    }),
    [],
  );

  const handleProjectClick = useCallback(
    (project, e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        setSelectedProjects((prev) =>
          prev.includes(project.id)
            ? prev.filter((id) => id !== project.id)
            : [...prev, project.id],
        );
      } else {
        navigate(`/projects/${project.id}`, {
          state: {
            loadingTitle:
              project.name || project.title || "Project Details",
          },
        });
      }
    },
    [navigate, setSelectedProjects],
  );

  const [activeProject, setActiveProject] = useState(null);

  const handleDragStart = (event) => {
    const { active } = event;
    const project = projects.find((p) => p.id === active.id);
    setActiveProject(project || null);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over) {
      setActiveProject(null);
      return;
    }

    const activeId = active.id;
    const overId = over.id;

    let targetColKey = overId;
    if (typeof overId === "string" && overId.includes(":::")) {
      targetColKey = overId.split(":::")[1];
    } else {
      const overProject = projects.find((p) => p.id === overId);
      if (overProject) {
        if (colDimension === "status")
          targetColKey = normalizeProjectStatus(overProject.status);
        else targetColKey = overProject[colDimension] || "Backlog";
        if (colDimension === "lead")
          targetColKey = overProject.lead?.name || "Unassigned";
        if (colDimension === "labels")
          targetColKey = overProject.labels?.[0] || "None";
      }
    }

    const currentColValue =
      colDimension === "status"
        ? normalizeProjectStatus(activeProject?.status)
        : activeProject?.[colDimension];

    if (
      activeProject &&
      targetColKey &&
      currentColValue !== targetColKey
    ) {
      const updateField = {};
      if (colDimension === "status") updateField.status = targetColKey;
      else if (colDimension === "priority") updateField.priority = targetColKey;
      else if (colDimension === "health") updateField.health = targetColKey;
      else if (colDimension === "lead")
        updateField.lead = { ...activeProject.lead, name: targetColKey };

      onUpdateProject(activeId, updateField);
    }
    setActiveProject(null);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div
        className={`flex-1 flex flex-col overflow-x-auto scrollbar-hide pb-0 min-h-0 min-w-0 bg-transparent ${rowDimension === "none" ? "overflow-y-hidden" : "overflow-y-auto"}`}
      >
        <div
          className={`flex flex-col min-w-max px-1 ${rowDimension === "none" ? "h-full min-h-0" : ""}`}
        >
          {Object.entries(swimlaneRows).map(([rowTitle, rowProjects]) => (
            <div
              key={rowTitle}
              className={`flex flex-col mb-8 last:mb-0 ${rowDimension === "none" ? "h-full min-h-0" : ""}`}
            >
              {rowDimension !== "none" && (
                <div className="text-[13px] font-bold text-zinc-900 dark:text-white mb-3 pb-1 border-b border-black/[0.08] dark:border-white/10 flex items-center gap-2 sticky left-0 z-20 bg-white dark:bg-black md:dark:bg-[#0e0f11]">
                  <span>{rowTitle}</span>
                  <span className="text-zinc-500 dark:text-[#8a8f98] text-[11px] font-normal">
                    ({rowProjects.length} projects)
                  </span>
                </div>
              )}

              <div
                className={`flex-1 flex gap-5 ${rowDimension === "none" ? "h-full min-h-0" : "items-start"}`}
              >
                {(() => {
                  const columnsData = columnKeys.map((colKey) => {
                    const colProjects = sortProjects(
                      rowProjects.filter((p) => {
                        if (colDimension === "status")
                          return normalizeProjectStatus(p.status) === colKey;
                        if (colDimension === "priority")
                          return (p.priority || "No priority") === colKey;
                        if (colDimension === "health")
                          return (p.health || "No updates") === colKey;
                        if (colDimension === "lead")
                          return p.lead?.name === colKey;
                        return true;
                      }),
                      config.ordering,
                    );

                    const droppableId =
                      rowDimension !== "none"
                        ? `${rowTitle}:::${colKey}`
                        : colKey;

                    return { colKey, colProjects, droppableId };
                  });

                  const initialVisible = config.showEmptyColumns
                    ? columnsData
                    : columnsData.filter((c) => c.colProjects.length > 0);
                  const initialHidden = config.showEmptyColumns
                    ? []
                    : columnsData.filter((c) => c.colProjects.length === 0);

                  const visibleColumns = initialVisible.filter(
                    (c) => !hiddenColumnKeys.includes(c.colKey),
                  );
                  const hiddenColumns = [
                    ...new Set([
                      ...initialHidden,
                      ...columnsData.filter((c) =>
                        hiddenColumnKeys.includes(c.colKey),
                      ),
                    ]),
                  ];

                  return (
                    <>
                      {visibleColumns.map(
                        ({ colKey, colProjects, droppableId }) => (
                          <div
                            key={colKey}
                            className={`flex flex-col flex-1 w-[320px] min-w-[320px] max-w-[320px] group transition-colors duration-200 ${
                              config.showColumnBackgrounds
                                ? "bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.05] rounded-2xl px-3 pt-3 pb-0 overflow-hidden"
                                : ""
                            }`}
                          >
                            <div
                              className="flex items-center justify-between py-1 mb-3 sticky top-0 z-10 transition-colors bg-transparent"
                            >
                              <div className="flex items-center gap-2 text-[13px] font-medium text-zinc-900 dark:text-[#e8e8e8]">
                                {colDimension === "status" ? (
                                  <div className="flex items-center justify-center shrink-0 w-4 h-4">
                                    {getStatusIcon(colKey)}
                                  </div>
                                ) : colKey === "Completed" ? (
                                  <CheckSquare
                                    size={14}
                                    className="text-success"
                                  />
                                ) : colKey === "In Progress" ? (
                                  <Compass
                                    size={14}
                                    className="text-warning fill-warning/20"
                                  />
                                ) : colKey === "Planned" ? (
                                  <FileText
                                    size={14}
                                    className="text-info fill-info/20"
                                  />
                                ) : (
                                  <Compass
                                    size={14}
                                    className="text-zinc-500 dark:text-[#8a8f98]"
                                  />
                                )}
                                <span>{colKey}</span>
                                <span className="text-zinc-500 dark:text-[#8a8f98] font-normal">
                                  {colProjects.length}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <ActionMenu
                                  trigger={
                                    <Button
                                      variant="ghost"
                                      size="xs"
                                      aria-label="Column actions"
                                      className="h-6 w-6 p-0 bg-transparent hover:bg-black/[0.05] dark:hover:bg-white/[0.06] text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-[#e8e8e8]"
                                    >
                                      <MoreHorizontal size={14} />
                                    </Button>
                                  }
                                >
                                  <ActionMenuItem
                                    onClick={() => {
                                      const ids = colProjects.map((p) => p.id);
                                      setSelectedProjects((prev) => [
                                        ...new Set([...prev, ...ids]),
                                      ]);
                                    }}
                                  >
                                    Select all in column
                                  </ActionMenuItem>
                                  <ActionMenuSeparator />
                                  <ActionMenuItem
                                    onClick={() =>
                                      setHiddenColumnKeys((prev) => [
                                        ...prev,
                                        colKey,
                                      ])
                                    }
                                  >
                                    Hide column
                                  </ActionMenuItem>
                                </ActionMenu>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  aria-label="Create project in column"
                                  className="h-6 w-6 p-0 bg-transparent hover:bg-black/[0.05] dark:hover:bg-white/[0.06] text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-[#e8e8e8]"
                                  onClick={() => setIsCreateModalOpen(true)}
                                >
                                  <Plus size={14} />
                                </Button>
                              </div>
                            </div>

                            <DroppableProjectColumn
                              id={droppableId}
                              items={colProjects.map((p) => p.id)}
                              footer={
                                <button
                                  type="button"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setIsCreateModalOpen(true);
                                  }}
                                  className="flex items-center gap-2 px-2 py-1.5 mt-1 bg-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.04] rounded-lg text-zinc-600 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-[#e8e8e8] cursor-pointer transition-colors opacity-0 group-hover:opacity-100 focus-visible:opacity-100 flex-shrink-0 w-full text-left"
                                >
                                  <Plus size={14} />
                                  <span className="text-[13px] font-medium">
                                    New project
                                  </span>
                                </button>
                              }
                            >
                              {colProjects.map((project) => (
                                <SortableProjectItem
                                  key={project.id}
                                  project={project}
                                  config={config}
                                  isSelected={
                                    selectedProjects &&
                                    selectedProjects.includes(project.id)
                                  }
                                  activePicker={activePicker}
                                  setActivePicker={setActivePicker}
                                  onUpdateProject={onUpdateProject}
                                  canManageProjects={canManageProjects}
                                  onProjectClick={handleProjectClick}
                                  onDeleteProject={onDeleteProject}
                                  availableMembers={availableMembers}
                                />
                              ))}
                            </DroppableProjectColumn>
                          </div>
                        ),
                      )}

                      {hiddenColumns.length > 0 && (
                        <div
                          className={`flex flex-col flex-shrink-0 ${
                            expandedHiddenRows[rowTitle] ? "min-w-[240px]" : ""
                          } ml-1`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleHiddenRow(rowTitle)}
                            className={`flex items-center gap-1.5 py-1 px-1.5 rounded-md text-[12.5px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-[#e8e8e8] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] self-start transition-colors cursor-pointer select-none ${
                              expandedHiddenRows[rowTitle] ? "mb-2.5" : ""
                            }`}
                          >
                            {!expandedHiddenRows[rowTitle] ? (
                              <ChevronRight
                                size={13}
                                className="text-zinc-400 dark:text-[#8a8f98] shrink-0"
                              />
                            ) : (
                              <ChevronDown
                                size={13}
                                className="text-zinc-400 dark:text-[#8a8f98] shrink-0"
                              />
                            )}
                            <span>Hidden columns</span>
                            <span className="text-zinc-400 dark:text-[#5e636e] ml-0.5">
                              {hiddenColumns.length}
                            </span>
                          </button>

                          {expandedHiddenRows[rowTitle] && (
                            <div className="flex flex-col gap-1.5">
                                {hiddenColumns.map((col) => (
                                  <div
                                    key={col.colKey}
                                    className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-black/[0.01] dark:bg-white/[0.01] border border-black/[0.06] dark:border-white/[0.02]"
                                  >
                                    <div className="flex items-center gap-2 text-[12px] text-zinc-900 dark:text-[#e8e8e8] font-medium">
                                      {colDimension === "status" ? (
                                        <div className="flex items-center justify-center shrink-0 w-4 h-4">
                                          {getStatusIcon(col.colKey)}
                                        </div>
                                      ) : col.colKey === "Completed" ? (
                                        <CheckSquare
                                          size={13}
                                          className="text-success"
                                        />
                                      ) : col.colKey === "In Progress" ? (
                                        <Compass
                                          size={13}
                                          className="text-warning fill-warning/20"
                                        />
                                      ) : col.colKey === "Planned" ? (
                                        <FileText
                                          size={13}
                                          className="text-info fill-info/20"
                                        />
                                      ) : (
                                        <Compass
                                          size={13}
                                          className="text-zinc-500 dark:text-[#8a8f98]"
                                        />
                                      )}
                                      {col.colKey}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-zinc-600 dark:text-[#8a8f98] text-[11px] font-medium px-1.5 bg-black/[0.04] dark:bg-white/[0.04] rounded-md">
                                        {col.colProjects.length}
                                      </span>
                                      <Button
                                        variant="ghost"
                                        size="xs"
                                        className="h-6 px-2 bg-transparent hover:bg-black/[0.05] dark:hover:bg-white/[0.06] text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-[#e8e8e8] text-[11px]"
                                        onClick={() => {
                                          if (
                                            hiddenColumnKeys.includes(
                                              col.colKey,
                                            )
                                          ) {
                                            setHiddenColumnKeys((prev) =>
                                              prev.filter(
                                                (k) => k !== col.colKey,
                                              ),
                                            );
                                          } else {
                                            setIsCreateModalOpen(true);
                                          }
                                        }}
                                      >
                                        {hiddenColumnKeys.includes(
                                          col.colKey,
                                        ) ? (
                                          "Show"
                                        ) : (
                                          <Plus size={12} />
                                        )}
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={dropAnimationConfig}>
        {activeProject ? (
          <ProjectCardPreview project={activeProject} config={config} />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
});
