import { useState, useEffect, useRef, useMemo, startTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CloseButton } from "@/components/base/buttons/close-button";
import { AlertDialog, Modal } from "@/components/base/modal/modal";
import { useNavigate } from "react-router-dom";
import { useUser, useOrganization } from "@clerk/react";
import {
  X,
  FileText,
  MessageSquare,
  Send,
  Calendar,
  User,
  CheckSquare,
  Square,
  Plus,
  Trash2,
  AlertCircle,
  Link2,
  Star,
  Copy,
  Check,
  MoreHorizontal,
} from "lucide-react";
import { api } from "../lib/api";
import { dataStore } from "../lib/dataStore";
import posthog from "../lib/posthog";
import { playUiSound } from "../lib/sound";
import { toast } from "../lib/toast";
import RoleAccessNotice from "./RoleAccessNotice";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";
import CommentTokenComposer from "./ui/CommentTokenComposer";
import RichTokenText from "./ui/RichTokenText";
import { hasNonEmptyTokenContent } from "../lib/tokenInputs";
import StatusPicker, { getStatusIcon } from "./StatusPicker";
import PriorityPicker, { getPriorityIcon } from "./PriorityPicker";
import LeadPicker from "./LeadPicker";
import DatePicker from "./DatePicker";
import DependencyPicker from "./DependencyPicker";
import { formatKririDate } from "../lib/userPreferences";
import { TaskDetailsSkeleton } from "./skeletons/PageSkeletons";
import { SkeletonText } from "@/components/base/skeleton/skeleton";
import { useDeferredSkeleton } from "../hooks/useDeferredSkeleton";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/registry/components/breadcrumb/breadcrumb";

const TASK_STATUS_OPTIONS = [
  { value: "Backlog", number: 1 },
  { value: "Todo", number: 2 },
  { value: "In Progress", number: 3 },
  { value: "In Review", number: 4 },
  { value: "Done", number: 5 },
  { value: "Canceled", number: 6 },
];

export default function TaskDetailsModal({
  isOpen,
  onClose,
  taskId,
  onNavigateTask,
  onTaskUpdated,
  onTaskDeleted,
}) {
  const navigate = useNavigate();
  const { user } = useUser();
  const { organization } = useOrganization();
  const {
    role: workspaceRole,
    canManageIssues,
    canComment,
    canViewTeam,
  } = useWorkspaceRole();

  const [task, setTask] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isDescriptionLoading, setIsDescriptionLoading] = useState(false);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);

  const descriptionRef = useRef(null);

  useEffect(() => {
    if (descriptionRef.current) {
      descriptionRef.current.style.height = "auto";
      descriptionRef.current.style.height = `${Math.max(72, descriptionRef.current.scrollHeight)}px`;
    }
  }, [description, isDescriptionLoading]);

  // Active Picker Popover State
  const [activePicker, setActivePicker] = useState(null);
  const [availableMembers, setAvailableMembers] = useState([]);

  // Subtasks State
  const [subtasks, setSubtasks] = useState([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);

  // Dependencies State
  const [dependencies, setDependencies] = useState({ blocked_by: [], blocking: [] });
  const [allWorkspaceTasks, setAllWorkspaceTasks] = useState([]);
  const [isAddingBlocker, setIsAddingBlocker] = useState(false);
  const [selectedBlockerId, setSelectedBlockerId] = useState("");
  const [depError, setDepError] = useState("");

  const [isStarred, setIsStarred] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const commentInputRef = useRef(null);

  const handleCopyLink = () => {
    const url = `${window.location.origin}/tasks?task=${taskId}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    playUiSound("toggle");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Load available members for Assignee Picker
  useEffect(() => {
    if (isOpen) {
      if (organization?.id) {
        if (!canViewTeam) {
          setAvailableMembers([]);
          return;
        }
        api
          .get(`/workspaces/${organization.id}/members`)
          .then((data) => {
            if (Array.isArray(data)) setAvailableMembers(data);
          })
          .catch((err) => console.error("Failed to load members", err));
      } else if (user) {
        setAvailableMembers([
          {
            id: user.id || "personal",
            name: user.fullName || "User",
            email: user.primaryEmailAddress?.emailAddress || "",
            avatar_url: user.imageUrl,
            role: "Owner",
          },
        ]);
      }
    }
  }, [isOpen, organization?.id, user]);

  // Keyboard navigation & Shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.defaultPrevented) return;
      const isInput =
        ["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName) ||
        Boolean(
          e.target?.isContentEditable ||
            e.target?.getAttribute?.("contenteditable") === "true" ||
            e.target?.closest?.('[contenteditable="true"]'),
        );

      if (e.key === "Escape") {
        if (isDeleteConfirmOpen) return;
        if (activePicker) {
          e.preventDefault();
          e.stopPropagation();
          setActivePicker(null);
          return;
        }
        if (isInput) {
          e.preventDefault();
          e.stopPropagation();
          e.target.blur();
        }
        return;
      }

      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        const commentEl = commentInputRef.current?.element || commentInputRef.current;
        if (
          canComment &&
          commentEl &&
          (document.activeElement === commentEl || commentEl.contains?.(document.activeElement))
        ) {
          handlePostComment(e);
        }
        return;
      }

      if (isInput) return;

      switch (e.key.toLowerCase()) {
        case "s":
          if (!canManageIssues) return;
          e.preventDefault();
          setActivePicker((prev) => (prev === "status" ? null : "status"));
          break;
        case "p":
          if (!canManageIssues) return;
          e.preventDefault();
          setActivePicker((prev) => (prev === "priority" ? null : "priority"));
          break;
        case "a":
          if (!canManageIssues) return;
          e.preventDefault();
          setActivePicker((prev) => (prev === "assignee" ? null : "assignee"));
          break;
        case "d":
          if (!canManageIssues) return;
          e.preventDefault();
          setActivePicker((prev) => (prev === "due_date" ? null : "due_date"));
          break;
        case "c":
          if (!canComment) return;
          e.preventDefault();
          commentInputRef.current?.focus();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, onClose, activePicker, isDeleteConfirmOpen, canManageIssues, canComment]);

  const showSkeleton = useDeferredSkeleton(loading && !task, 180);

  useEffect(() => {
    let isCancelled = false;
    if (isOpen && taskId) {
      const directCache = api.getCached(`/tasks/${taskId}`);
      const listCache = api.getCached("/tasks");
      const found = directCache || (Array.isArray(listCache) ? listCache.find(t => String(t.id) === String(taskId)) : null);
      if (found) {
        setTask(found);
        setTitle(found.title || "");
        if (found.description !== undefined && found.description !== null) {
          setDescription(found.description);
          setIsDescriptionLoading(false);
        } else {
          setIsDescriptionLoading(true);
        }
        if (found.subtasks) setSubtasks(found.subtasks);
        if (found.dependencies) setDependencies(found.dependencies);
      } else {
        setTask(null);
        setLoading(true);
        setIsDescriptionLoading(true);
      }

      const fetchTaskDetails = async () => {
        try {
          const [taskData, commentsData] = await Promise.all([
            api.get(`/tasks/${taskId}`, { noCache: true }),
            api.get(`/comments/task/${taskId}`).catch(() => []),
          ]);
          if (isCancelled) return;
          setTask(taskData);
          setTitle(taskData.title || "");
          setDescription(taskData.description || "");
          setIsDescriptionLoading(false);
          setSubtasks(taskData.subtasks || []);
          setDependencies(taskData.dependencies || { blocked_by: [], blocking: [] });
          setComments(Array.isArray(commentsData) ? commentsData : []);
          api.setCached(`/tasks/${taskId}`, taskData);

          posthog.capture("task_viewed", {
            task_id: taskId,
            project_id: taskData.project_id,
          });
        } catch (error) {
          if (!isCancelled) {
            console.error("fetchTaskDetails error:", error);
          }
        } finally {
          if (!isCancelled) {
            setLoading(false);
            setIsDescriptionLoading(false);
          }
        }
      };

      fetchTaskDetails();
    } else if (!isOpen) {
      setTask(null);
      setTitle("");
      setDescription("");
      setIsDescriptionLoading(false);
      setComments([]);
      setLoading(true);
    }

    return () => {
      isCancelled = true;
    };
  }, [isOpen, taskId]);

  // Save Title
  const handleSaveTitle = async () => {
    if (!canManageIssues || !title.trim() || title === task?.title) return;
    try {
      const updated = await api.put(`/tasks/${taskId}`, {
        ...task,
        title: title.trim(),
      });
      setTask(updated);
      if (onTaskUpdated) onTaskUpdated(updated);
    } catch (err) {
      toast.error(err?.message || "Failed to update title");
    }
  };

  // Save Description
  const handleSaveDescription = async () => {
    if (!canManageIssues || description === (task?.description || "")) return;
    try {
      const updated = await api.put(`/tasks/${taskId}`, {
        ...task,
        description: description.trim(),
      });
      setTask(updated);
      if (onTaskUpdated) onTaskUpdated(updated);
    } catch (err) {
      toast.error(err?.message || "Failed to update description");
    }
  };

  // Save Status
  const handleSelectStatus = async (newStatus) => {
    setActivePicker(null);
    if (!canManageIssues) {
      toast.error("Read-only access: Viewers and Guests cannot edit issue status");
      return;
    }
    try {
      const updated = await api.put(`/tasks/${taskId}`, {
        ...task,
        status: newStatus,
      });
      setTask(updated);
      if (newStatus === "Done") {
        playUiSound("success");
      } else {
        playUiSound("toggle");
      }
      if (onTaskUpdated) onTaskUpdated(updated);
    } catch (err) {
      toast.error(err?.message || "Failed to update status");
    }
  };

  // Save Priority
  const handleSelectPriority = async (newPriority) => {
    setActivePicker(null);
    if (!canManageIssues) {
      toast.error("Read-only access: Viewers and Guests cannot edit priority");
      return;
    }
    try {
      const updated = await api.put(`/tasks/${taskId}`, {
        ...task,
        priority: newPriority,
      });
      setTask(updated);
      playUiSound("toggle");
      if (onTaskUpdated) onTaskUpdated(updated);
    } catch (err) {
      toast.error(err?.message || "Failed to update priority");
    }
  };

  // Save Assignee
  const handleSelectAssignee = async (selectedMember) => {
    setActivePicker(null);
    if (!canManageIssues) {
      toast.error("Read-only access: Viewers and Guests cannot reassign issues");
      return;
    }
    const newAssigneeId = selectedMember?.id || null;
    const patch = {
      assignee_id: newAssigneeId,
      assignee_name: selectedMember?.name || null,
      assignee_username: selectedMember?.username || null,
      assignee_email: selectedMember?.email || null,
      assignee_clerk_user_id: selectedMember?.clerk_user_id || null,
      assignee_avatar_url: selectedMember?.avatar_url || null,
    };
    try {
      const updated = await api.put(`/tasks/${taskId}`, patch);
      setTask((prev) => ({
        ...prev,
        ...patch,
        ...(updated || {}),
      }));
      playUiSound("toggle");
      if (onTaskUpdated) onTaskUpdated(updated || { ...task, ...patch });
    } catch (err) {
      toast.error(err?.message || "Failed to update assignee");
    }
  };

  // Save Due Date
  const handleSelectDueDate = async (date) => {
    setActivePicker(null);
    if (!canManageIssues) {
      toast.error("Read-only access: Viewers and Guests cannot edit due date");
      return;
    }
    try {
      const updated = await api.put(`/tasks/${taskId}`, {
        ...task,
        due_date: date ? new Date(date).toISOString().split("T")[0] : null,
      });
      setTask(updated);
      playUiSound("toggle");
      if (onTaskUpdated) onTaskUpdated(updated);
    } catch (err) {
      toast.error(err?.message || "Failed to update due date");
    }
  };

  // Delete Task
  const handleDeleteTask = () => {
    if (!canManageIssues) return;
    setIsDeleteConfirmOpen(true);
  };

  const confirmDeleteTask = async () => {
    if (!canManageIssues) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      playUiSound("toggle");
      if (onTaskDeleted) onTaskDeleted(taskId);
      onClose();
    } catch (err) {
      toast.error(err?.message || "Failed to delete task");
      throw err;
    }
  };

  // Comments
  const handlePostComment = async (arg) => {
    if (arg && typeof arg !== "string" && arg.preventDefault) arg.preventDefault();
    const rawContent = typeof arg === "string" ? arg : newComment;
    if (!canComment || !hasNonEmptyTokenContent(rawContent)) return;

    try {
      const addedComment = await api.post("/comments", {
        task_id: taskId,
        content: rawContent.trim(),
      });
      setComments([...comments, addedComment]);
      setNewComment("");
      playUiSound("chime");
      posthog.capture("comment_added", { task_id: taskId });
    } catch (error) {
      toast.error(error?.message || "Failed to post comment");
    }
  };

  // Subtasks
  const handleToggleSubtask = async (sub) => {
    if (!canManageIssues) {
      toast.error("Read-only access: Viewers and Guests cannot modify subtasks");
      return;
    }
    const nextStatus = sub.status === "Done" ? "Todo" : "Done";
    const prevSubtasks = [...subtasks];
    setSubtasks(subtasks.map((s) => (s.id === sub.id ? { ...s, status: nextStatus } : s)));
    try {
      await api.put(`/tasks/${sub.id}`, { title: sub.title, status: nextStatus });
      if (nextStatus === "Done") {
        playUiSound("success");
      } else {
        playUiSound("toggle");
      }
      const refreshed = await api.get(`/tasks/${taskId}`);
      setTask(refreshed);
      if (onTaskUpdated) onTaskUpdated(refreshed);
    } catch (err) {
      toast.error(err?.message || "Failed to update subtask");
      setSubtasks(prevSubtasks);
    }
  };

  const handleCreateSubtask = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!canManageIssues || !newSubtaskTitle.trim()) return;
    try {
      const created = await api.post(`/tasks/${taskId}/subtasks`, {
        title: newSubtaskTitle.trim(),
      });
      setSubtasks([...subtasks, created]);
      setNewSubtaskTitle("");
      setIsAddingSubtask(false);
      playUiSound("chime");
      const refreshed = await api.get(`/tasks/${taskId}`);
      setTask(refreshed);
      if (onTaskUpdated) onTaskUpdated(refreshed);
    } catch (err) {
      toast.error(err?.message || "Failed to create subtask");
    }
  };

  const handleDeleteSubtask = async (subId) => {
    if (!canManageIssues) return;
    try {
      await api.delete(`/tasks/${subId}`);
      setSubtasks(subtasks.filter((s) => s.id !== subId));
      playUiSound("toggle");
      const refreshed = await api.get(`/tasks/${taskId}`);
      setTask(refreshed);
      if (onTaskUpdated) onTaskUpdated(refreshed);
    } catch (err) {
      toast.error(err?.message || "Failed to delete subtask");
    }
  };

  // Dependencies management (optimistic via dataStore)
  const handleAddBlocker = async (blockerTaskId) => {
    if (!canManageIssues || !blockerTaskId) return;
    const newDep = await dataStore.addDependency(taskId, blockerTaskId, "blocks");

    setDependencies((prev) => {
      const blockedBy = Array.isArray(prev.blocked_by) ? prev.blocked_by : [];
      const alreadyHas = blockedBy.some(
        (d) => String(d.id || d.dependency_id) === String(newDep?.id || blockerTaskId)
      );
      return alreadyHas
        ? prev
        : {
            ...prev,
            blocked_by: [
              ...blockedBy,
              newDep || {
                id: blockerTaskId,
                title: "Blocked Task",
                status: "Todo",
              },
            ],
          };
    });

    if (onTaskUpdated && task) {
      onTaskUpdated({
        ...task,
        blocked_by_count: (task.blocked_by_count || 0) + 1,
      });
    }
  };

  const handleRemoveDependency = async (depId, listType = "blocked_by") => {
    if (!canManageIssues) return;
    try {
      playUiSound("toggle");
      await dataStore.removeDependency(taskId, depId);

      setDependencies((prev) => ({
        blocked_by: (prev.blocked_by || []).filter(
          (d) =>
            String(d.dependency_id || d.id) !== String(depId) &&
            String(d.depends_on_task_id) !== String(depId)
        ),
        blocking: (prev.blocking || []).filter(
          (d) =>
            String(d.dependency_id || d.id) !== String(depId) &&
            String(d.task_id) !== String(depId)
        ),
      }));

      if (onTaskUpdated && task && listType === "blocked_by") {
        onTaskUpdated({
          ...task,
          blocked_by_count: Math.max(0, (task.blocked_by_count || 1) - 1),
        });
      }
    } catch (err) {
      console.error("Failed to remove dependency:", err);
    }
  };

  const handleNavigateToTask = (targetTaskId) => {
    if (!targetTaskId || String(targetTaskId) === String(taskId)) return;
    playUiSound("toggle");
    startTransition(() => {
      if (onNavigateTask) {
        onNavigateTask(targetTaskId);
      } else {
        navigate(`/tasks?task=${targetTaskId}&modal=true`, { replace: true });
      }
    });
  };

  const existingBlockerIds = useMemo(() => {
    const ids = new Set();
    ids.add(Number(taskId));
    ids.add(String(taskId));
    (dependencies.blocked_by || []).forEach((d) => {
      if (d.id) {
        ids.add(d.id);
        ids.add(String(d.id));
      }
      if (d.depends_on_task_id) {
        ids.add(d.depends_on_task_id);
        ids.add(String(d.depends_on_task_id));
      }
    });
    return ids;
  }, [dependencies.blocked_by, taskId]);

  return (
    <>
      <Modal
        size="2xl"
        isOpen={Boolean(isOpen)}
        onOpenChange={(open) => {
          if (!open) {
            setActivePicker(null);
            onClose?.();
          }
        }}
        isKeyboardDismissDisabled={Boolean(activePicker || isDeleteConfirmOpen)}
        aria-label={task?.title ? `Issue ${task.title}` : "Issue details"}
        className="max-h-[calc(100vh-3rem)] md:h-[85vh] py-0 gap-0 text-text-primary"
      >
        {/* Top Header Breadcrumb Bar */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-2.5 min-h-12 shrink-0 border-b border-separator-border bg-background-secondary-default/40">
          <div className="flex items-center gap-1.5 min-w-0">
            <Breadcrumb className="-ml-2">
              <BreadcrumbList maxItems={4} className="flex-nowrap">
                <BreadcrumbItem key="issues">
                  <BreadcrumbLink
                    render={(props) => (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate("/tasks");
                        }}
                        {...props}
                      >
                        <CheckSquare className="text-accent" />
                        <span>Issues</span>
                      </button>
                    )}
                  />
                </BreadcrumbItem>

                {task?.project_name && (
                  <BreadcrumbItem key={`modal-project-${task.project_id || task.project_name}`}>
                    <BreadcrumbSeparator />
                    <BreadcrumbLink
                      render={(props) => (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            if (task.project_id) {
                              navigate(`/projects/${task.project_id}`);
                            }
                          }}
                          {...props}
                        >
                          <span className="truncate max-w-[110px] sm:max-w-[180px]">
                            {task.project_name}
                          </span>
                        </button>
                      )}
                    />
                  </BreadcrumbItem>
                )}

                <BreadcrumbItem key={`modal-task-${task?.id || taskId || "loading"}`}>
                  <BreadcrumbSeparator />
                  <BreadcrumbPage className="min-w-0">
                    <span className="font-mono font-semibold shrink-0">
                      {task?.project_identifier && task?.id
                        ? `${task.project_identifier}-${task.id}`
                        : task?.id
                          ? `TASK-${task.id}`
                          : taskId
                            ? `TASK-${taskId}`
                            : "Issue"}
                    </span>
                    {task?.title && (
                      <span className="truncate text-muted-foreground font-normal hidden sm:inline max-w-[140px] sm:max-w-[220px]">
                        {task.title}
                      </span>
                    )}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <button
              type="button"
              onClick={() => setIsStarred(!isStarred)}
              className="p-1 text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer shrink-0"
              title={isStarred ? "Starred" : "Star issue"}
            >
              <Star
                size={13}
                className={isStarred ? "text-amber-400 fill-amber-400" : ""}
              />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-text-muted hover:text-foreground hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              title={copiedLink ? "Link copied!" : "Copy link"}
            >
              {copiedLink ? <Check size={14} className="text-emerald-500" /> : <Link2 size={14} />}
            </button>
            {canManageIssues && (
              <button
                type="button"
                onClick={handleDeleteTask}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                title="Delete task"
              >
                <Trash2 size={14} />
              </button>
            )}
            <CloseButton
              size="sm"
              aria-label="Close modal"
              onClick={onClose}
            />
          </div>
        </div>

        {/* Modal Body: Linear 2-Column Layout (Matching Image 2) */}
        {showSkeleton ? (
          <TaskDetailsSkeleton isModal={true} />
        ) : (
          <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
            {/* Left Main Scrollable Area */}
            <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar px-6 sm:px-10 py-6 flex flex-col">
              {organization && !canManageIssues && (
                <RoleAccessNotice
                  role={workspaceRole}
                  variant="banner"
                  className="mb-4"
                />
              )}

              {/* Title Input */}
              <input
                type="text"
                value={title}
                readOnly={!canManageIssues}
                onChange={(e) => {
                  if (canManageIssues) setTitle(e.target.value);
                }}
                onBlur={handleSaveTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                }}
                placeholder="Task title"
                className={`w-full bg-transparent border-none text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white focus:outline-none placeholder:text-text-muted mb-2 tracking-tight ${
                  canManageIssues ? "" : "cursor-default"
                }`}
              />

              {/* Seamless Description Textarea */}
              <div className="mb-4">
                {isDescriptionLoading ? (
                  <div aria-busy className="py-2" data-testid="modal-description-skeleton">
                    <SkeletonText lines={3} className="max-w-[92%]" />
                  </div>
                ) : (
                  <textarea
                    ref={descriptionRef}
                    value={description}
                    readOnly={!canManageIssues}
                    onChange={(e) => {
                      if (!canManageIssues) return;
                      setDescription(e.target.value);
                      if (descriptionRef.current) {
                        descriptionRef.current.style.height = "auto";
                        descriptionRef.current.style.height = `${Math.max(72, descriptionRef.current.scrollHeight)}px`;
                      }
                    }}
                    onBlur={handleSaveDescription}
                    placeholder={canManageIssues ? "Add description..." : "No description provided."}
                    rows={3}
                    className="w-full bg-transparent border-none text-[14px] text-zinc-700 dark:text-[#d1d2d5] focus:outline-none placeholder:text-zinc-500 dark:placeholder:text-[#6e737d] leading-relaxed resize-none overflow-hidden"
                  />
                )}
              </div>

              {/* Subtasks Section (Matching Linear Image 2) */}
              <div className="mb-6">
                {canManageIssues && !isAddingSubtask && (
                  <button
                    type="button"
                    onClick={() => setIsAddingSubtask(true)}
                    className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white transition-colors cursor-pointer py-1"
                  >
                    <Plus size={13} />
                    <span>Add sub-issues</span>
                  </button>
                )}

                {/* Progress bar */}
                {subtasks.length > 0 && (
                  <div className="w-full h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.06] overflow-hidden my-3">
                    <div
                      className="h-full w-full rounded-full bg-emerald-500 origin-left"
                      style={{
                        transform: `scaleX(${
                          subtasks.filter((s) => s.status === "Done").length /
                          subtasks.length
                        })`,
                        transition:
                          "transform var(--duration-fast) var(--ease-smooth-out)",
                      }}
                    />
                  </div>
                )}

                {/* Subtasks List */}
                {subtasks.length > 0 && (
                  <div className="space-y-1 mt-2">
                    {subtasks.map((sub) => {
                      const isSubDone = sub.status === "Done";
                      return (
                        <div
                          key={sub.id}
                          className="group flex items-center justify-between p-2 rounded-lg bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition-colors text-[13px]"
                        >
                          <div className="flex items-center gap-2.5 flex-1 min-w-0">
                            <button
                              type="button"
                              disabled={!canManageIssues}
                              onClick={() => {
                                if (canManageIssues) handleToggleSubtask(sub);
                              }}
                              className={`text-text-muted transition-colors shrink-0 ${
                                canManageIssues ? "hover:text-accent cursor-pointer" : "cursor-default opacity-75"
                              }`}
                              aria-label={isSubDone ? "Mark todo" : "Mark done"}
                            >
                              {isSubDone ? (
                                <CheckSquare size={15} className="text-emerald-500" />
                              ) : (
                                <Square size={15} />
                              )}
                            </button>
                            <span
                              className={`truncate ${
                                isSubDone
                                  ? "line-through text-text-muted"
                                  : "text-foreground font-medium"
                              }`}
                            >
                              {sub.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {sub.assignee_name && (
                              <span className="text-[11px] text-text-muted">
                                {sub.assignee_name}
                              </span>
                            )}
                            {canManageIssues && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSubtask(sub.id)}
                                className="opacity-0 group-hover:opacity-100 p-1 text-text-muted hover:text-rose-500 rounded transition-opacity cursor-pointer"
                                title="Delete subtask"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <AnimatePresence>
                  {canManageIssues && isAddingSubtask && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.96, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] } }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] p-3 mt-2"
                    >
                      <input
                        type="text"
                        autoFocus
                        placeholder="Issue title"
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleCreateSubtask(e);
                          }
                        }}
                        className="w-full bg-transparent border-none text-[13.5px] font-medium text-zinc-900 dark:text-white focus:outline-none placeholder:text-zinc-400 dark:placeholder:text-[#6e737d] mb-2"
                      />
                      <div className="flex items-center justify-between pt-2 border-t border-black/[0.04] dark:border-white/[0.04]">
                        <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-[#8a8f98]">
                          <span className="px-1.5 py-0.5 rounded bg-black/[0.04] dark:bg-white/[0.06] font-mono text-[10.5px]">
                            {task?.project_identifier || "TASK"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingSubtask(false);
                              setNewSubtaskTitle("");
                            }}
                            className="px-2.5 py-1 text-xs text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={!newSubtaskTitle.trim()}
                            onClick={handleCreateSubtask}
                            className="px-3 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-medium disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            Create
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Dependencies Section */}
              <div className="mb-6 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Link2 size={14} className="text-accent" />
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-white uppercase tracking-wider">
                      Dependencies
                    </h4>
                  </div>
                  {canManageIssues && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsAddingBlocker((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-medium bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] text-zinc-700 dark:text-[#d1d2d5] hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
                        data-testid="add-dependency-button"
                      >
                        <Plus size={12} />
                        <span>Add blocker</span>
                      </button>

                      <DependencyPicker
                        isOpen={isAddingBlocker}
                        onClose={() => setIsAddingBlocker(false)}
                        currentTaskId={taskId}
                        existingDependencyIds={existingBlockerIds}
                        onAddDependency={handleAddBlocker}
                        align="right"
                        title="Add blocker (must complete before this)"
                      />
                    </div>
                  )}
                </div>

                {/* 1. Blocked By List */}
                <div className="mb-3">
                  <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-1.5 flex items-center justify-between">
                    <span>Blocked by ({dependencies.blocked_by.length})</span>
                    {dependencies.blocked_by.length === 0 && (
                      <span className="text-[10px] text-zinc-400 dark:text-[#6e737d] italic">No blockers</span>
                    )}
                  </div>
                  {dependencies.blocked_by.length > 0 && (
                    <div className="space-y-1">
                      {dependencies.blocked_by.map((dep) => {
                        const depId = dep.id || dep.depends_on_task_id;
                        const fullIdent = dep.project_identifier
                          ? `${dep.project_identifier}-${depId}`
                          : `#${depId}`;
                        return (
                          <div
                            key={`blocked_by-${dep.dependency_id || depId}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleNavigateToTask(depId)}
                            onKeyDown={(e) => {
                              if (e.target !== e.currentTarget) return;
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleNavigateToTask(depId);
                              }
                            }}
                            className="group flex items-center justify-between p-2 rounded-lg bg-surface border border-border-subtle text-[12px] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                            data-testid={`dependency-item-${depId}`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
                              <span className="shrink-0">{getStatusIcon(dep.status)}</span>
                              <span className="font-mono text-[11px] text-zinc-400 dark:text-[#8a8f98] shrink-0">
                                {fullIdent}
                              </span>
                              <span className="truncate font-medium text-zinc-900 dark:text-[#e8e8e8] group-hover:text-accent transition-colors">
                                {dep.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/[0.04] dark:bg-white/[0.06] text-zinc-500 dark:text-[#8a8f98]">
                                {dep.status || "Todo"}
                              </span>
                              {canManageIssues && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemoveDependency(dep.dependency_id || depId, "blocked_by");
                                  }}
                                  className="p-1 rounded text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                  title="Remove dependency"
                                  data-testid={`remove-dependency-${depId}`}
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Blocking List */}
                <div>
                  <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-1.5 flex items-center justify-between">
                    <span>Blocking ({dependencies.blocking?.length || 0})</span>
                    {(!dependencies.blocking || dependencies.blocking.length === 0) && (
                      <span className="text-[10px] text-zinc-400 dark:text-[#6e737d] italic">Not blocking any tasks</span>
                    )}
                  </div>
                  {dependencies.blocking && dependencies.blocking.length > 0 && (
                    <div className="space-y-1">
                      {dependencies.blocking.map((dep) => {
                        const depId = dep.id || dep.task_id;
                        const fullIdent = dep.project_identifier
                          ? `${dep.project_identifier}-${depId}`
                          : `#${depId}`;
                        return (
                          <div
                            key={`blocking-${dep.dependency_id || depId}`}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleNavigateToTask(depId)}
                            onKeyDown={(e) => {
                              if (e.target !== e.currentTarget) return;
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                handleNavigateToTask(depId);
                              }
                            }}
                            className="group flex items-center justify-between p-2 rounded-lg bg-surface border border-border-subtle text-[12px] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
                            data-testid={`dependency-blocking-item-${depId}`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1 mr-2">
                              <span className="shrink-0">{getStatusIcon(dep.status)}</span>
                              <span className="font-mono text-[11px] text-zinc-400 dark:text-[#8a8f98] shrink-0">
                                {fullIdent}
                              </span>
                              <span className="truncate font-medium text-zinc-900 dark:text-[#e8e8e8] group-hover:text-accent transition-colors">
                                {dep.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/[0.04] dark:bg-white/[0.06] text-zinc-500 dark:text-[#8a8f98]">
                                {dep.status || "Todo"}
                              </span>
                              {canManageIssues && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemoveDependency(dep.dependency_id || depId, "blocking");
                                  }}
                                  className="p-1 rounded text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                  title="Remove dependency"
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Activity Section (Matches Linear Image 2) */}
              <div className="border-t border-black/[0.06] dark:border-white/[0.06] pt-6 mb-8">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Activity</h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="text-xs text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Unsubscribe
                    </button>
                    <div className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center text-[9px] font-bold">
                      {user?.firstName?.charAt(0) || "C"}
                    </div>
                  </div>
                </div>

                {/* Creator Activity Item */}
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-[#8a8f98] mb-4">
                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                  <span>
                    {task?.creator_name || (user?.username ? `@${user.username}` : user?.fullName) || "User"} created ·{" "}
                    {new Date(task?.created_at || Date.now()).toLocaleDateString()}
                  </span>
                </div>

                {/* Comments Thread */}
                <div className="space-y-3 mb-4">
                  {comments.map((comment) => (
                    <div key={comment.id} className="flex gap-2.5">
                      <div className="w-6 h-6 rounded-full bg-accent/20 flex flex-shrink-0 items-center justify-center text-accent text-[10px] font-bold">
                        {comment.user_name?.charAt(0) || "U"}
                      </div>
                      <div className="flex-1 bg-black/[0.02] dark:bg-white/[0.03] p-2.5 rounded-xl border border-black/[0.04] dark:border-white/[0.04]">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[12px] font-semibold text-foreground">
                            {comment.user_name}
                          </span>
                          <span className="text-[10px] text-text-muted">
                            {new Date(comment.created_at).toLocaleString()}
                          </span>
                        </div>
                        <div className="text-[13px] text-foreground whitespace-pre-wrap">
                          <RichTokenText content={comment.content} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Linear-Style Comment Composer Box */}
                {canComment ? (
                  <CommentTokenComposer
                    inputRef={commentInputRef}
                    value={newComment}
                    onChange={setNewComment}
                    onSubmit={(submittedText) => handlePostComment(submittedText)}
                    members={availableMembers}
                    tasks={allWorkspaceTasks}
                  />
                ) : (
                  <p className="text-[12px] text-text-muted italic mt-2">
                    Commenting is disabled for {workspaceRole} accounts.
                  </p>
                )}
              </div>
            </div>

            {/* Right: Properties Sidebar (Exact Linear Image 2 Layout) */}
            <div className="w-full md:w-[250px] shrink-0 border-t md:border-t-0 md:border-l border-black/[0.06] dark:border-white/[0.06] px-5 py-5 flex flex-col gap-6 text-[12.5px] bg-surface/30">
              {/* Section 1: Properties */}
              <div>
                <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-2.5">
                  Properties
                </div>
                <div className="space-y-1">
                  {/* Status */}
                  <div className="relative">
                    <button
                      type="button"
                      disabled={!canManageIssues}
                      onClick={() => {
                        if (canManageIssues) setActivePicker(activePicker === "status" ? null : "status");
                      }}
                      className={`w-full flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg transition-colors text-left text-zinc-800 dark:text-[#d1d2d5] ${
                        canManageIssues ? "hover:bg-black/[0.04] dark:hover:bg-white/[0.05] cursor-pointer" : "cursor-default"
                      }`}
                    >
                      <div className="shrink-0">{getStatusIcon(task?.status || "Todo")}</div>
                      <span className="font-medium">{task?.status || "Todo"}</span>
                    </button>
                    {canManageIssues && activePicker === "status" && (
                      <div className="absolute top-[calc(100%+4px)] left-0 z-50">
                        <StatusPicker
                          value={task?.status || "Todo"}
                          options={TASK_STATUS_OPTIONS}
                          onChange={handleSelectStatus}
                          onClose={() => setActivePicker(null)}
                        />
                      </div>
                    )}
                  </div>

                  {/* Priority */}
                  <div className="relative">
                    <button
                      type="button"
                      disabled={!canManageIssues}
                      onClick={() => {
                        if (canManageIssues) setActivePicker(activePicker === "priority" ? null : "priority");
                      }}
                      className={`w-full flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg transition-colors text-left text-zinc-500 dark:text-[#8a8f98] ${
                        canManageIssues ? "hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-zinc-900 dark:hover:text-white cursor-pointer" : "cursor-default"
                      }`}
                    >
                      <div className="shrink-0">{getPriorityIcon(task?.priority || "No priority")}</div>
                      <span>{task?.priority === "No priority" ? (canManageIssues ? "Set priority" : "No priority") : task?.priority}</span>
                    </button>
                    {canManageIssues && activePicker === "priority" && (
                      <div className="absolute top-[calc(100%+4px)] left-0 z-50">
                        <PriorityPicker
                          value={task?.priority || "No priority"}
                          onChange={handleSelectPriority}
                          onClose={() => setActivePicker(null)}
                        />
                      </div>
                    )}
                  </div>

                  {/* Assignee */}
                  <div className="relative">
                    <button
                      type="button"
                      disabled={!canManageIssues}
                      onClick={() => {
                        if (canManageIssues) setActivePicker(activePicker === "assignee" ? null : "assignee");
                      }}
                      className={`w-full flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg transition-colors text-left text-zinc-800 dark:text-[#d1d2d5] ${
                        canManageIssues ? "hover:bg-black/[0.04] dark:hover:bg-white/[0.05] cursor-pointer" : "cursor-default"
                      }`}
                    >
                      {task?.assignee_name ? (
                        <>
                          <div className="w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center text-[8px] font-bold shrink-0">
                            {task.assignee_name.charAt(0).toUpperCase()}
                          </div>
                          <span className="truncate">{task.assignee_name}</span>
                        </>
                      ) : (
                        <>
                          <User size={13} className="text-zinc-400 dark:text-[#8a8f98] shrink-0" />
                          <span className="text-zinc-500 dark:text-[#8a8f98]">
                            {canManageIssues ? "Assign to..." : "Unassigned"}
                          </span>
                        </>
                      )}
                    </button>
                    {canManageIssues && activePicker === "assignee" && (
                      <div className="absolute top-[calc(100%+4px)] left-0 z-50">
                        <LeadPicker
                          value={
                            task?.assignee_id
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
                          onChange={handleSelectAssignee}
                          onClose={() => setActivePicker(null)}
                          title="Assign to..."
                          emptyLabel="No assignee"
                          roleLabel=""
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Section 2: Labels (Matches Image 2) */}
              <div>
                <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-2.5">
                  Labels
                </div>
                {canManageIssues ? (
                  <button
                    type="button"
                    className="flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-zinc-500 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer w-full text-left"
                  >
                    <span className="text-[13px] opacity-70">⊘</span>
                    <span>Add label</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 p-1.5 -ml-1.5 text-zinc-500 dark:text-[#8a8f98]">
                    <span className="text-[13px] opacity-70">⊘</span>
                    <span>No labels</span>
                  </div>
                )}
              </div>

              {/* Section 3: Project (Matches Image 2) */}
              <div>
                <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-2.5">
                  Project
                </div>
                <div className="flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg text-zinc-700 dark:text-[#d1d2d5]">
                  <FileText size={13} className="text-zinc-400 dark:text-[#8a8f98] shrink-0" />
                  <span className="truncate">{task?.project_name || "Add to project"}</span>
                </div>
              </div>

              {/* Section 4: Due date */}
              <div>
                <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-2.5">
                  Due date
                </div>
                <div className="relative">
                  <button
                    type="button"
                    disabled={!canManageIssues}
                    onClick={() => {
                      if (canManageIssues) setActivePicker(activePicker === "due_date" ? null : "due_date");
                    }}
                    className={`w-full flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg text-zinc-700 dark:text-[#d1d2d5] transition-colors text-left ${
                      canManageIssues ? "hover:bg-black/[0.04] dark:hover:bg-white/[0.05] cursor-pointer" : "cursor-default"
                    }`}
                  >
                    <Calendar size={13} className="text-zinc-400 dark:text-[#8a8f98] shrink-0" />
                    <span>{task?.due_date ? formatKririDate(task.due_date) : (canManageIssues ? "Set due date" : "No due date")}</span>
                  </button>
                  {canManageIssues && activePicker === "due_date" && (
                    <div className="absolute top-[calc(100%+4px)] right-0 z-50">
                      <DatePicker
                        value={task?.due_date}
                        onChange={handleSelectDueDate}
                        onClose={() => setActivePicker(null)}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
      <AlertDialog
        isOpen={isDeleteConfirmOpen}
        onOpenChange={setIsDeleteConfirmOpen}
        variant="danger"
        title="Delete issue?"
        description="Are you sure you want to delete this task? This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting..."
        cancelLabel="Cancel"
        onConfirm={confirmDeleteTask}
      />
    </>
  );
}
