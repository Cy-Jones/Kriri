import { useState, useEffect, useRef, useMemo, startTransition } from "react";
import { useParams, useNavigate, Link, useLocation } from "react-router-dom";
import { useUser, useOrganization } from "@clerk/react";
import {
  X,
  FileText,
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
  Check,
  PanelRight,
  Menu,
  ChevronRight,
  ChevronDown,
  MoreHorizontal,
  Copy,
  ExternalLink,
  CheckCircle2,
  Clock,
  FolderKanban,
  Paperclip,
  AtSign,
} from "lucide-react";
import { api } from "../lib/api";
import { AlertDialog } from "@/components/base/modal/modal";
import { dataStore } from "../lib/dataStore";
import posthog from "../lib/posthog";
import { playUiSound } from "../lib/sound";
import { toast } from "../lib/toast";
import RoleAccessNotice from "../components/RoleAccessNotice";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";
import CommentTokenComposer from "../components/ui/CommentTokenComposer";
import RichTokenText from "../components/ui/RichTokenText";
import { hasNonEmptyTokenContent } from "../lib/tokenInputs";
import { isBlockingOverlayOpen } from "../hooks/useGlobalShortcuts";
import StatusPicker, { getStatusIcon } from "../components/StatusPicker";
import PriorityPicker, { getPriorityIcon } from "../components/PriorityPicker";
import LeadPicker from "../components/LeadPicker";
import DatePicker from "../components/DatePicker";
import DependencyPicker from "../components/DependencyPicker";
import { TaskDetailsSkeleton } from "../components/skeletons/PageSkeletons";
import { SkeletonText } from "@/components/base/skeleton/skeleton";
import { useDeferredSkeleton } from "../hooks/useDeferredSkeleton";
import { formatKririDate } from "../lib/userPreferences";
import { Counter } from "@/components/base/badges/counter";
import {
  ActionMenu,
  ActionMenuItem,
  ActionMenuSeparator,
} from "../components/ActionMenu";
import { ProjectIconBadge } from "../components/projects/ProjectIconPicker";
import { cx } from "@/utils/cx";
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

export default function TaskDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useUser();
  const { organization } = useOrganization();
  const {
    role: workspaceRole,
    canManageIssues,
    canComment,
    canViewTeam,
  } = useWorkspaceRole();
  const [accessDenied, setAccessDenied] = useState(false);

  const [task, setTask] = useState(() => {
    if (location.state?.task) return location.state.task;
    const direct = api.getCached(`/tasks/${id}`);
    if (direct) return direct;
    const fromApiCache = api.getCached("/tasks");
    if (Array.isArray(fromApiCache)) {
      const found = fromApiCache.find((t) => String(t.id) === String(id));
      if (found) return found;
    }
    return null;
  });
  const [title, setTitle] = useState(() => task?.title || "");
  const [description, setDescription] = useState(() => task?.description || "");
  const [isDescriptionLoading, setIsDescriptionLoading] = useState(() => !task?.description);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(() => !task);

  const descriptionRef = useRef(null);
  const titleRef = useRef(null);

  useEffect(() => {
    if (titleRef.current) {
      titleRef.current.style.height = "auto";
      titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
    }
  }, [title, loading]);

  useEffect(() => {
    if (descriptionRef.current) {
      descriptionRef.current.style.height = "auto";
      descriptionRef.current.style.height = `${Math.max(96, descriptionRef.current.scrollHeight)}px`;
    }
  }, [description, isDescriptionLoading]);

  // Active Picker Popover State
  const [activePicker, setActivePicker] = useState(null);
  const [availableMembers, setAvailableMembers] = useState([]);

  // Subtasks State
  const [subtasks, setSubtasks] = useState(() => task?.subtasks || []);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);

  // Dependencies State
  const [dependencies, setDependencies] = useState(() => task?.dependencies || { blocked_by: [], blocking: [] });
  const [isSubissuesExpanded, setIsSubissuesExpanded] = useState(() => (task?.subtasks?.length || 0) > 0);
  const [estimatedDraft, setEstimatedDraft] = useState(() => (task?.estimated_hours ?? "") === null ? "" : String(task?.estimated_hours ?? ""));
  const [actualDraft, setActualDraft] = useState(() => (task?.actual_hours ?? "") === null ? "" : String(task?.actual_hours ?? ""));

  useEffect(() => {
    if (subtasks.length > 0) setIsSubissuesExpanded(true);
  }, [subtasks.length]);

  useEffect(() => {
    setEstimatedDraft(task?.estimated_hours != null ? String(task.estimated_hours) : "");
    setActualDraft(task?.actual_hours != null ? String(task.actual_hours) : "");
  }, [task?.estimated_hours, task?.actual_hours]);
  const [allWorkspaceTasks, setAllWorkspaceTasks] = useState(() => {
    const fromApiCache = api.getCached("/tasks");
    return Array.isArray(fromApiCache) ? fromApiCache : [];
  });
  const [isAddingBlocker, setIsAddingBlocker] = useState(false);
  const [selectedBlockerId, setSelectedBlockerId] = useState("");
  const [depError, setDepError] = useState("");

  const [isStarred, setIsStarred] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true,
  );
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const commentInputRef = useRef(null);

  // Load available members for Assignee Picker
  useEffect(() => {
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
  }, [organization?.id, user]);

  // Load workspace tasks for blocker selection on-demand
  useEffect(() => {
    if (!isAddingBlocker || allWorkspaceTasks.length > 0) return;
    const controller = new AbortController();
    api
      .get("/tasks", { signal: controller.signal })
      .then((data) => {
        if (Array.isArray(data)) setAllWorkspaceTasks(data);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          console.error("Failed to load tasks for dependencies", err);
        }
      });
    return () => {
      controller.abort();
    };
  }, [isAddingBlocker, allWorkspaceTasks.length]);

  useEffect(() => {
    if (!id) return;
    let isCancelled = false;

    // Check if the current task in state matches this id, otherwise check cache or show skeleton
    const fromApiCache = api.getCached("/tasks");
    const cached =
      (Array.isArray(fromApiCache) &&
        fromApiCache.find((t) => String(t.id) === String(id))) ||
      api.getCached(`/tasks/${id}`);

    if (cached) {
      setTask(cached);
      setTitle(cached.title || "");
      if (cached.description !== undefined && cached.description !== null) {
        setDescription(cached.description);
        setIsDescriptionLoading(false);
      } else {
        setIsDescriptionLoading(true);
      }
      setSubtasks(cached.subtasks || []);
      setDependencies(cached.dependencies || { blocked_by: [], blocking: [] });
      setLoading(false);
    } else {
      setTask(null);
      setLoading(true);
      setIsDescriptionLoading(true);
    }

    const fetchTaskDetails = async () => {
      try {
        const [taskData, commentsData] = await Promise.all([
          api.get(`/tasks/${id}`, { noCache: true }),
          api.get(`/comments/task/${id}`).catch(() => []),
        ]);
        if (isCancelled) return;
        setTask(taskData);
        setTitle(taskData.title || "");
        setDescription(taskData.description || "");
        setIsDescriptionLoading(false);
        setSubtasks(taskData.subtasks || []);
        setDependencies(
          taskData.dependencies || { blocked_by: [], blocking: [] },
        );
        setComments(Array.isArray(commentsData) ? commentsData : []);
        api.setCached(`/tasks/${id}`, taskData);

        posthog.capture("task_viewed", {
          task_id: id,
          project_id: taskData.project_id,
        });
      } catch (error) {
        if (!isCancelled) {
          console.error("fetchTaskDetails error:", error);
          if (error?.status === 403 || error?.response?.status === 403) {
            setAccessDenied(true);
            setTask(null);
          }
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
          setIsDescriptionLoading(false);
        }
      }
    };

    fetchTaskDetails();

    return () => {
      isCancelled = true;
    };
  }, [id]);

  // Keyboard navigation & Shortcuts (S=Status, P=Priority, A=Assignee, D=Due Date, C=Comment)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.defaultPrevented) return;
      if (typeof window !== "undefined" && localStorage.getItem("kriri-shortcuts-enabled") === "false") {
        return;
      }
      if (isBlockingOverlayOpen()) return;

      const isInput =
        ["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName) ||
        e.target?.isContentEditable ||
        e.target?.getAttribute?.("contenteditable") === "true";

      if (e.key === "Escape") {
        if (activePicker) {
          e.preventDefault();
          setActivePicker(null);
          return;
        }
        if (isInput) {
          e.target.blur();
        } else {
          navigate("/tasks");
        }
        return;
      }

      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        if (e.defaultPrevented) return;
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

      if (isInput || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;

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

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePicker, navigate, canManageIssues, canComment]);

  // Save Title
  const handleSaveTitle = async () => {
    if (!canManageIssues || !title.trim() || title === task?.title) return;
    try {
      const updated = await api.put(`/tasks/${id}`, {
        ...task,
        title: title.trim(),
      });
      setTask(updated);
    } catch (err) {
      toast.error(err?.message || "Failed to update title");
    }
  };

  // Save Description
  const handleSaveDescription = async () => {
    if (!canManageIssues || description === (task?.description || "")) return;
    try {
      const updated = await api.put(`/tasks/${id}`, {
        ...task,
        description: description.trim(),
      });
      setTask(updated);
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
      const updated = await api.put(`/tasks/${id}`, {
        ...task,
        status: newStatus,
      });
      setTask(updated);
      if (newStatus === "Done") {
        playUiSound("success");
      } else {
        playUiSound("toggle");
      }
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
      const updated = await api.put(`/tasks/${id}`, {
        ...task,
        priority: newPriority,
      });
      setTask(updated);
      playUiSound("toggle");
    } catch (err) {
      toast.error(err?.message || "Failed to update priority");
    }
  };

  // Save Assignee
  const handleSelectAssignee = async (member) => {
    setActivePicker(null);
    if (!canManageIssues) {
      toast.error("Read-only access: Viewers and Guests cannot reassign issues");
      return;
    }
    const patch = {
      assignee_id: member ? member.id : null,
      assignee_name: member ? member.name : null,
      assignee_username: member ? member.username : null,
      assignee_email: member ? member.email : null,
      assignee_clerk_user_id: member ? member.clerk_user_id : null,
      assignee_avatar_url: member ? member.avatar_url : null,
    };
    try {
      const updated = await api.put(`/tasks/${id}`, patch);
      setTask((prev) => ({
        ...prev,
        ...patch,
        ...(updated || {}),
      }));
      playUiSound("toggle");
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
      const val = date
        ? date instanceof Date
          ? date.toISOString()
          : (() => {
              const d = new Date(date);
              return !isNaN(d.getTime()) ? d.toISOString() : String(date);
            })()
        : null;
      const updated = await api.put(`/tasks/${id}`, {
        ...task,
        due_date: val,
      });
      setTask(updated);
      playUiSound("toggle");
    } catch (err) {
      toast.error(err?.message || "Failed to update due date");
    }
  };

  // Create Subtask
  const handleCreateSubtask = async (e) => {
    if (e) e.preventDefault();
    if (!canManageIssues || !newSubtaskTitle.trim()) return;

    try {
      const created = await api.post(`/tasks/${id}/subtasks`, {
        title: newSubtaskTitle.trim(),
      });
      setSubtasks([...subtasks, created]);
      setNewSubtaskTitle("");
      setIsAddingSubtask(false);
      playUiSound("toggle");
    } catch (err) {
      toast.error(err?.message || "Failed to create subtask");
    }
  };

  // Toggle Subtask
  const handleToggleSubtask = async (subtask) => {
    if (!canManageIssues) {
      toast.error("Read-only access: Viewers and Guests cannot modify subtasks");
      return;
    }
    const newStatus = subtask.status === "Done" ? "Todo" : "Done";
    try {
      const updated = await api.put(`/tasks/${id}/subtasks/${subtask.id}`, {
        status: newStatus,
      });
      setSubtasks(subtasks.map((s) => (s.id === subtask.id ? updated : s)));
      if (newStatus === "Done") {
        playUiSound("success");
      } else {
        playUiSound("toggle");
      }
    } catch (err) {
      toast.error(err?.message || "Failed to update subtask");
    }
  };

  // Delete Subtask
  const handleDeleteSubtask = async (subtaskId) => {
    if (!canManageIssues) return;
    try {
      await api.delete(`/tasks/${id}/subtasks/${subtaskId}`);
      setSubtasks(subtasks.filter((s) => s.id !== subtaskId));
      playUiSound("toggle");
    } catch (err) {
      toast.error(err?.message || "Failed to delete subtask");
    }
  };

  // Post Comment
  const handlePostComment = async (arg) => {
    if (arg && typeof arg !== "string" && arg.preventDefault) arg.preventDefault();
    const rawContent = typeof arg === "string" ? arg : newComment;
    if (!canComment || !hasNonEmptyTokenContent(rawContent)) return;

    try {
      const created = await api.post(`/comments/task/${id}`, {
        content: rawContent.trim(),
        user_name: user?.fullName || "User",
      });
      setComments([...comments, created]);
      setNewComment("");
      playUiSound("toggle");
      posthog.capture("comment_created", { task_id: id });
    } catch (err) {
      toast.error(err?.message || "Failed to post comment");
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
      await api.delete(`/tasks/${id}`);
      playUiSound("trash");
      navigate("/tasks");
    } catch (err) {
      toast.error(err?.message || "Failed to delete task");
      throw err;
    }
  };

  // Save numeric/date fields (Progress, Estimated/Actual Hours, Start Date)
  const handleUpdateTaskField = async (field, value) => {
    if (!canManageIssues || !task) {
      toast.error("Read-only access: Viewers and Guests cannot edit this issue");
      return;
    }
    const prevTask = { ...task };
    setTask((prev) => ({ ...prev, [field]: value }));
    try {
      const updated = await api.put(`/tasks/${id}`, {
        ...task,
        [field]: value,
      });
      setTask(updated);
      playUiSound("toggle");
    } catch (err) {
      setTask(prevTask);
      toast.error(err?.message || `Failed to update ${field}`);
    }
  };

  // Copy Link
  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setIsCopied(true);
    playUiSound("copy");
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleCopyIssueId = () => {
    const ident = task?.project_identifier
      ? `${task.project_identifier}-${task.id}`
      : `TASK-${task?.id}`;
    navigator.clipboard.writeText(ident);
    playUiSound("copy");
    toast.info(`Copied ${ident}`);
  };

  // Dependencies management (optimistic via dataStore)
  const handleAddBlocker = async (blockerTaskId) => {
    if (!canManageIssues || !blockerTaskId) return;
    const newDep = await dataStore.addDependency(id, blockerTaskId, "blocks");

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

    if (task) {
      setTask((prev) => ({
        ...prev,
        blocked_by_count: (prev.blocked_by_count || 0) + 1,
      }));
    }
    return newDep;
  };

  const handleAddDependency = async (eOrTaskId) => {
    if (eOrTaskId && eOrTaskId.preventDefault) {
      eOrTaskId.preventDefault();
      if (!selectedBlockerId) return;
      try {
        await handleAddBlocker(selectedBlockerId);
        setSelectedBlockerId("");
        setIsAddingBlocker(false);
        setDepError("");
      } catch (err) {
        setDepError(err?.message || "Failed to add blocker. Circular dependency detected.");
      }
      return;
    }
    return handleAddBlocker(eOrTaskId);
  };

  const handleRemoveDependency = async (depId, listType = "blocked_by") => {
    if (!canManageIssues) return;
    try {
      playUiSound("toggle");
      await dataStore.removeDependency(id, depId);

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

      if (task && listType === "blocked_by") {
        setTask((prev) => ({
          ...prev,
          blocked_by_count: Math.max(0, (prev.blocked_by_count || 1) - 1),
        }));
      }
    } catch (err) {
      console.error("Failed to remove dependency:", err);
    }
  };

  const handleNavigateToTask = (targetTaskId) => {
    if (!targetTaskId || String(targetTaskId) === String(id)) return;
    playUiSound("toggle");
    startTransition(() => {
      navigate(`/tasks/${targetTaskId}`);
    });
  };

  const existingBlockerIds = useMemo(() => {
    const ids = new Set();
    ids.add(Number(id));
    ids.add(String(id));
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
  }, [dependencies.blocked_by, id]);

  const availableBlockers = useMemo(() => {
    const existing = new Set(existingBlockerIds);
    const allTasks = dataStore.getTasksSnapshot();
    return allTasks.filter((t) => !existing.has(t.id) && !existing.has(String(t.id)));
  }, [existingBlockerIds]);

  const showSkeleton = useDeferredSkeleton(loading && !task, 180);

  if (showSkeleton) {
    return <TaskDetailsSkeleton isModal={false} />;
  }

  if (!task) {
    if (accessDenied) {
      return (
        <RoleAccessNotice
          role={workspaceRole}
          variant="restricted"
          featureName="this issue because it is outside your assigned or shared scope"
        />
      );
    }
    return (
      <div className="p-8 text-foreground flex flex-col gap-3 items-center justify-center h-full">
        <AlertCircle size={32} className="text-zinc-500" />
        <h2 className="text-lg font-semibold">Task not found</h2>
        <Link to="/tasks" className="text-accent hover:underline text-sm">
          Return to tasks
        </Link>
      </div>
    );
  }

  const taskIdentifier = task?.project_identifier
    ? `${task.project_identifier}-${task.id}`
    : `TASK-${task?.id}`;

  const doneSubtasksCount = subtasks.filter((s) => s.status === "Done").length;
  const totalSubtasksCount = subtasks.length;
  const computedProgress =
    totalSubtasksCount > 0
      ? Math.round((doneSubtasksCount / totalSubtasksCount) * 100)
      : Number(task?.progress || 0);
  const clampedProgress = Math.max(0, Math.min(100, computedProgress));

  return (
    <div className="w-full flex-1 flex flex-col h-full min-h-0 min-w-0 gap-3 bg-background-full p-2 sm:p-3 overflow-hidden text-text-primary">
      {/* 1. TOP BREADCRUMB & ACTION HEADER (BoardUI bar) */}
      <div className="h-12 shrink-0 flex items-center justify-between px-3 sm:px-4 rounded-2xl bg-background-secondary-default border border-border-button-default/60 z-20">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-nav"))}
            className="md:hidden p-1.5 -ml-1 text-foreground-icon-secondary hover:text-text-primary rounded-lg hover:bg-dropdown-item-hover-background transition-colors shrink-0"
            aria-label="Open menu"
          >
            <Menu size={17} strokeWidth={1.75} />
          </button>
          <Breadcrumb className="-ml-1 min-w-0 overflow-hidden">
            <BreadcrumbList maxItems={4} className="flex-nowrap">
              <BreadcrumbItem key="issues" className="shrink-0">
                <BreadcrumbLink
                  render={(props) => (
                    <Link to="/tasks" {...props}>
                      Issues
                    </Link>
                  )}
                />
              </BreadcrumbItem>

              {task?.project_name && (
                <BreadcrumbItem key={`project-${task.project_id}`} className="hidden sm:inline-flex min-w-0">
                  <BreadcrumbSeparator />
                  <BreadcrumbLink
                    render={(props) => (
                      <Link
                        to={`/projects/${task.project_id}`}
                        {...props}
                        className={cx(props.className, "inline-flex items-center gap-1.5 min-w-0")}
                      >
                        <ProjectIconBadge
                          icon={task.project_icon}
                          color={task.project_icon_color}
                          size="sm"
                        />
                        <span className="truncate max-w-[110px] sm:max-w-[180px]">
                          {task.project_name}
                        </span>
                      </Link>
                    )}
                  />
                </BreadcrumbItem>
              )}

              <BreadcrumbItem key={`task-${task.id}`} className="min-w-0">
                <BreadcrumbSeparator />
                <BreadcrumbPage className="min-w-0 inline-flex items-center gap-1.5">
                  <span className="font-mono font-semibold truncate text-text-primary">
                    {taskIdentifier}
                  </span>
                  {task.title && (
                    <span className="text-text-tertiary font-normal truncate max-w-[140px] sm:max-w-[240px] hidden sm:inline">
                      {task.title}
                    </span>
                  )}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Right Action Icons + BoardUI ActionMenu */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              playUiSound("tap");
              setIsStarred(!isStarred);
            }}
            className="size-8 flex items-center justify-center rounded-lg text-foreground-icon-tertiary hover:text-amber-500 hover:bg-dropdown-item-hover-background transition-colors cursor-pointer shrink-0"
            title={isStarred ? "Starred" : "Star issue"}
            aria-label={isStarred ? "Unstar issue" : "Star issue"}
          >
            <Star
              size={14}
              className={isStarred ? "text-amber-500 fill-amber-500" : ""}
            />
          </button>
          <button
            type="button"
            onClick={handleCopyLink}
            className="size-8 flex items-center justify-center rounded-lg hover:bg-dropdown-item-hover-background text-foreground-icon-secondary hover:text-text-primary transition-colors cursor-pointer"
            title={isCopied ? "Link copied!" : "Copy link"}
            aria-label="Copy issue link"
          >
            {isCopied ? <Check size={15} className="text-emerald-500" /> : <Link2 size={15} />}
          </button>

          <ActionMenu
            trigger={
              <button
                type="button"
                aria-label="More issue actions"
                title="More actions"
                className="size-8 flex items-center justify-center rounded-lg hover:bg-dropdown-item-hover-background text-foreground-icon-secondary hover:text-text-primary transition-colors cursor-pointer"
              >
                <MoreHorizontal size={15} />
              </button>
            }
          >
            <ActionMenuItem onClick={handleCopyLink}>
              <Link2 size={14} className="text-foreground-icon-secondary shrink-0" />
              <span>Copy issue link</span>
            </ActionMenuItem>
            <ActionMenuItem onClick={handleCopyIssueId}>
              <Copy size={14} className="text-foreground-icon-secondary shrink-0" />
              <span>Copy issue ID</span>
            </ActionMenuItem>
            {task?.project_id && (
              <ActionMenuItem onClick={() => navigate(`/projects/${task.project_id}`)}>
                <FolderKanban size={14} className="text-foreground-icon-secondary shrink-0" />
                <span>Open project</span>
              </ActionMenuItem>
            )}
            {canManageIssues && (
              <>
                <ActionMenuSeparator />
                <ActionMenuItem
                  onClick={() =>
                    handleSelectStatus(task?.status === "Done" ? "Todo" : "Done")
                  }
                >
                  <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                  <span>{task?.status === "Done" ? "Reopen issue" : "Mark as Done"}</span>
                </ActionMenuItem>
                <ActionMenuSeparator />
                <ActionMenuItem destructive onClick={handleDeleteTask}>
                  <Trash2 size={14} className="shrink-0" />
                  <span>Delete issue</span>
                </ActionMenuItem>
              </>
            )}
          </ActionMenu>

          <button
            type="button"
            onClick={() => {
              playUiSound("tap");
              setIsSidebarOpen(!isSidebarOpen);
            }}
            className={cx(
              "size-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer",
              isSidebarOpen
                ? "bg-dropdown-item-hover-background text-text-primary"
                : "text-foreground-icon-secondary hover:text-text-primary hover:bg-dropdown-item-hover-background",
            )}
            title="Toggle inspector"
            aria-label="Toggle inspector"
          >
            <PanelRight size={15} />
          </button>
        </div>
      </div>

      {/* 2. FRAMED BOARDUI SPLIT-CARDS */}
      <div className="flex-1 flex flex-col md:flex-row gap-3 min-h-0 overflow-y-auto md:overflow-hidden">
        {/* Left: Main Content Column */}
        <div className="w-full md:flex-1 min-w-0 md:overflow-y-auto custom-scrollbar shrink-0 md:shrink">
          <div className="mx-auto w-full max-w-3xl flex flex-col gap-3 pb-10">
            {organization && !canManageIssues && (
              <RoleAccessNotice
                role={workspaceRole}
                variant="banner"
              />
            )}

            {/* Card A: Summary & Description */}
            <div className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-2">
              <div className="flex items-center justify-between gap-2 px-2 pt-1 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-caption-1-semibold text-text-secondary">
                    {taskIdentifier}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-background-inner-default px-2 py-0.5 text-caption-1-medium text-text-primary shadow-2xs">
                    {getStatusIcon(task?.status || "Todo")}
                    <span>{task?.status || "Todo"}</span>
                  </span>
                  {task?.priority && task.priority !== "No priority" && (
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-background-inner-default px-2 py-0.5 text-caption-1-medium text-text-secondary shadow-2xs">
                      {getPriorityIcon(task.priority)}
                      <span>{task.priority}</span>
                    </span>
                  )}
                </div>
                <span className="text-caption-1-medium text-text-tertiary tabular-nums">
                  Created {formatKririDate(task?.created_at || Date.now())}
                </span>
              </div>

              <div className="rounded-2lg bg-background-inner-default p-4 sm:p-5 shadow-card flex flex-col gap-3">
                <textarea
                  ref={titleRef}
                  rows={1}
                  value={title}
                  readOnly={!canManageIssues}
                  onChange={(e) => {
                    if (!canManageIssues) return;
                    setTitle(e.target.value);
                    e.currentTarget.style.height = "auto";
                    e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                  }}
                  onFocus={(e) => {
                    e.currentTarget.style.height = "auto";
                    e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                  }}
                  onBlur={handleSaveTitle}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder="Issue title"
                  aria-label="Issue title"
                  className={cx(
                    "w-full bg-transparent border-none text-[22px] sm:text-[25px] font-semibold text-text-primary focus:outline-none placeholder:text-text-placeholder tracking-[-0.02em] leading-snug resize-none overflow-hidden",
                    !canManageIssues && "cursor-default",
                  )}
                />

                {isDescriptionLoading ? (
                  <div aria-busy className="py-1.5" data-testid="description-skeleton">
                    <SkeletonText lines={3} lineClassName="h-4" className="max-w-[94%]" />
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
                        descriptionRef.current.style.height = `${Math.max(88, descriptionRef.current.scrollHeight)}px`;
                      }
                    }}
                    onBlur={handleSaveDescription}
                    placeholder={canManageIssues ? "Add description..." : "No description provided."}
                    aria-label="Issue description"
                    rows={3}
                    className="w-full bg-transparent border-none text-body-regular text-text-secondary focus:outline-none placeholder:text-text-placeholder leading-relaxed resize-none overflow-hidden"
                  />
                )}
              </div>
            </div>

            {/* Card B: Collapsible Sub-issues Accordion (auto-collapsed when 0) */}
            <div className="flex flex-col rounded-2xl bg-background-secondary-default p-2">
              <div className="flex items-center justify-between gap-2 px-2 py-1">
                <button
                  type="button"
                  onClick={() => {
                    playUiSound("tap");
                    setIsSubissuesExpanded((prev) => !prev);
                  }}
                  className="flex items-center gap-2 text-body-2-semibold text-text-primary cursor-pointer outline-none"
                >
                  <ChevronDown
                    size={14}
                    className={cx(
                      "text-foreground-icon-tertiary transition-transform duration-150",
                      !isSubissuesExpanded && "-rotate-90",
                    )}
                  />
                  <span>Sub-issues</span>
                  <Counter className="min-w-[20px] px-1.5 tabular-nums">
                    {doneSubtasksCount}/{totalSubtasksCount}
                  </Counter>
                </button>
                {canManageIssues && (
                  <button
                    type="button"
                    onClick={() => {
                      playUiSound("tap");
                      setIsSubissuesExpanded(true);
                      setIsAddingSubtask(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-caption-1-medium text-text-secondary hover:bg-dropdown-item-hover-background hover:text-text-primary transition-colors cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Add</span>
                  </button>
                )}
              </div>

              {isSubissuesExpanded && (
                <div className="mt-1 rounded-2lg bg-background-inner-default p-3 shadow-card flex flex-col gap-2.5">
                  {totalSubtasksCount > 0 && (
                    <div className="h-1.5 w-full rounded-full bg-background-secondary-default overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-[width] duration-250"
                        style={{
                          width: `${(doneSubtasksCount / totalSubtasksCount) * 100}%`,
                        }}
                      />
                    </div>
                  )}

                  {canManageIssues && isAddingSubtask && (
                    <div className="rounded-xl border border-border-button-default bg-background-secondary-default/50 p-3 flex flex-col gap-2">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Sub-issue title..."
                        aria-label="Sub-issue title"
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            handleCreateSubtask(e);
                          } else if (e.key === "Escape") {
                            setIsAddingSubtask(false);
                            setNewSubtaskTitle("");
                          }
                        }}
                        className="w-full bg-transparent text-body-2-medium text-text-primary placeholder:text-text-placeholder focus:outline-none"
                      />
                      <div className="flex items-center justify-between pt-2 border-t border-separator-border">
                        <span className="rounded-md bg-background-inner-default px-1.5 py-0.5 font-mono text-[10.5px] text-text-secondary">
                          {task?.project_identifier || "TASK"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingSubtask(false);
                              setNewSubtaskTitle("");
                            }}
                            className="rounded-lg px-2.5 py-1 text-caption-1-medium text-text-secondary hover:bg-dropdown-item-hover-background hover:text-text-primary cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={!newSubtaskTitle.trim()}
                            onClick={handleCreateSubtask}
                            className="rounded-lg bg-accent-500 hover:bg-accent-600 px-3 py-1 text-caption-1-semibold text-white disabled:opacity-40 cursor-pointer"
                          >
                            Create
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {totalSubtasksCount === 0 && !isAddingSubtask ? (
                    <p className="py-2 text-center text-caption-1-medium text-text-tertiary">
                      No sub-issues yet.
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-separator-border">
                      {subtasks.map((sub) => {
                        const isSubDone = sub.status === "Done";
                        return (
                          <div
                            key={sub.id}
                            className="group flex items-center justify-between gap-3 py-2 px-1 text-body-2-medium"
                          >
                            <div className="flex items-center gap-2.5 flex-1 min-w-0">
                              <button
                                type="button"
                                disabled={!canManageIssues}
                                onClick={() => {
                                  if (canManageIssues) handleToggleSubtask(sub);
                                }}
                                className={cx(
                                  "text-foreground-icon-secondary transition-colors shrink-0",
                                  canManageIssues
                                    ? "hover:text-text-primary cursor-pointer"
                                    : "cursor-default opacity-75",
                                )}
                                aria-label={isSubDone ? "Mark todo" : "Mark done"}
                              >
                                {isSubDone ? (
                                  <CheckSquare size={15} className="text-emerald-500" />
                                ) : (
                                  <Square size={15} />
                                )}
                              </button>
                              <span
                                className={cx(
                                  "truncate",
                                  isSubDone
                                    ? "line-through text-text-tertiary"
                                    : "text-text-primary",
                                )}
                              >
                                {sub.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {sub.assignee_name && (
                                <span className="text-caption-1-medium text-text-tertiary">
                                  {sub.assignee_name}
                                </span>
                              )}
                              {canManageIssues && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSubtask(sub.id)}
                                  className="opacity-0 group-hover:opacity-100 p-1 text-foreground-icon-tertiary hover:text-rose-500 rounded-md hover:bg-rose-500/10 transition-all cursor-pointer"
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
                </div>
              )}
            </div>

            {/* Card C: Activity Timeline & Comment Composer (matching Inbox — no @ button) */}
            <div className="flex flex-col gap-2 rounded-2xl bg-background-secondary-default p-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5 px-2 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                    Activity
                  </span>
                  <Counter className="min-w-[20px] px-1.5 tabular-nums">
                    {comments.length}
                  </Counter>
                </div>
                <span className="text-caption-1-medium text-text-tertiary">
                  {task?.creator_name || user?.fullName || "Creator"} created · {formatKririDate(task?.created_at || Date.now())}
                </span>
              </div>

              <div className="rounded-2lg bg-background-inner-default p-4 shadow-card flex flex-col gap-4">
                {comments.length > 0 && (
                  <div className="flex flex-col gap-3">
                    {comments.map((comment) => (
                      <div key={comment.id} className="flex gap-2.5">
                        <div className="size-7 rounded-full bg-accent-500/15 flex shrink-0 items-center justify-center text-accent-500 text-[11px] font-semibold">
                          {comment.user_name?.charAt(0) || "U"}
                        </div>
                        <div className="flex-1 min-w-0 rounded-xl border border-separator-border bg-background-secondary-default/60 px-3 py-2.5">
                          <div className="flex justify-between items-center gap-2 mb-1">
                            <span className="text-body-2-semibold text-text-primary truncate">
                              {comment.user_name}
                            </span>
                            <span className="text-[11px] text-text-tertiary tabular-nums shrink-0">
                              {formatKririDate(comment.created_at)}
                            </span>
                          </div>
                          <div className="text-body-2-regular text-text-primary whitespace-pre-wrap leading-relaxed">
                            <RichTokenText content={comment.content} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {canComment ? (
                  <CommentTokenComposer
                    variant="inbox"
                    inputRef={commentInputRef}
                    value={newComment}
                    onChange={setNewComment}
                    onSubmit={(submittedText) => handlePostComment(submittedText)}
                    members={availableMembers}
                    tasks={allWorkspaceTasks}
                  />
                ) : (
                  <p className="text-caption-1-medium text-text-tertiary italic">
                    Commenting is disabled for {workspaceRole} accounts.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Single BoardUI Inspector Card (Properties + Progress/Time + Dates + Project + Labels + Dependencies) */}
        {isSidebarOpen && (
          <div className="w-full md:w-[310px] xl:w-[336px] shrink-0 flex flex-col rounded-2xl bg-background-secondary-default p-2 min-h-0">
            <div className="flex-1 overflow-y-auto custom-scrollbar rounded-2lg bg-background-inner-default p-4 shadow-card flex flex-col gap-5">
              {/* 1. Properties */}
              <div className="flex flex-col gap-2">
                <span className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                  Properties
                </span>
                <div className="flex flex-col gap-0.5">
                  {/* Status */}
                  <div className="relative">
                    <button
                      type="button"
                      disabled={!canManageIssues}
                      onClick={() => {
                        if (canManageIssues) setActivePicker(activePicker === "status" ? null : "status");
                      }}
                      className={cx(
                        "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-body-2-medium text-text-primary transition-colors",
                        canManageIssues ? "hover:bg-dropdown-item-hover-background cursor-pointer" : "cursor-default",
                      )}
                    >
                      <span className="text-text-secondary">Status</span>
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span className="shrink-0">{getStatusIcon(task?.status || "Todo")}</span>
                        <span className="truncate">{task?.status || "Todo"}</span>
                      </span>
                    </button>
                    {canManageIssues && activePicker === "status" && (
                      <div className="absolute top-[calc(100%+4px)] right-0 z-50">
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
                      className={cx(
                        "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-body-2-medium text-text-primary transition-colors",
                        canManageIssues ? "hover:bg-dropdown-item-hover-background cursor-pointer" : "cursor-default",
                      )}
                    >
                      <span className="text-text-secondary">Priority</span>
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span className="shrink-0">{getPriorityIcon(task?.priority || "No priority")}</span>
                        <span className="truncate">
                          {task?.priority === "No priority"
                            ? canManageIssues
                              ? "Set priority"
                              : "No priority"
                            : task?.priority}
                        </span>
                      </span>
                    </button>
                    {canManageIssues && activePicker === "priority" && (
                      <div className="absolute top-[calc(100%+4px)] right-0 z-50">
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
                      className={cx(
                        "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-body-2-medium text-text-primary transition-colors",
                        canManageIssues ? "hover:bg-dropdown-item-hover-background cursor-pointer" : "cursor-default",
                      )}
                    >
                      <span className="text-text-secondary">Assignee</span>
                      {task?.assignee_name ? (
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span className="size-4.5 rounded-full bg-accent-500 text-white flex items-center justify-center text-[9px] font-semibold shrink-0">
                            {task.assignee_name.charAt(0).toUpperCase()}
                          </span>
                          <span className="truncate max-w-[140px]">{task.assignee_name}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-text-tertiary">
                          <User size={13} className="shrink-0" />
                          <span>{canManageIssues ? "Assign" : "Unassigned"}</span>
                        </span>
                      )}
                    </button>
                    {canManageIssues && activePicker === "assignee" && (
                      <div className="absolute top-[calc(100%+4px)] right-0 z-50">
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

              <div className="h-px bg-separator-border" />

              {/* 2. Progress & Time Tracking (feeds Dashboard & Analytics) */}
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                    Progress & Time
                  </span>
                  <span className="font-mono text-caption-1-semibold text-text-primary tabular-nums">
                    {clampedProgress}%
                  </span>
                </div>

                <div className="relative h-2 w-full rounded-full bg-background-secondary-default">
                  <div
                    className={cx(
                      "h-full rounded-full transition-[width] duration-150 pointer-events-none",
                      clampedProgress >= 100 ? "bg-emerald-500" : "bg-accent-500",
                    )}
                    style={{ width: `${clampedProgress}%` }}
                  />
                  {canManageIssues && totalSubtasksCount === 0 && (
                    <input
                      type="range"
                      aria-label="Task progress percentage"
                      min={0}
                      max={100}
                      step={5}
                      value={clampedProgress}
                      onChange={(e) =>
                        setTask((prev) => ({
                          ...prev,
                          progress: Number(e.target.value),
                        }))
                      }
                      onMouseUp={(e) =>
                        handleUpdateTaskField("progress", Number(e.currentTarget.value))
                      }
                      onTouchEnd={(e) =>
                        handleUpdateTaskField("progress", Number(e.currentTarget.value))
                      }
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      aria-label="Issue progress"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 rounded-xl border border-separator-border bg-background-secondary-default/50 px-2.5 py-2">
                    <span className="flex items-center gap-1 text-[10.5px] font-medium text-text-tertiary">
                      <Clock size={11} />
                      Estimated (h)
                    </span>
                    <input
                      type="number"
                      aria-label="Estimated hours"
                      min="0"
                      step="0.5"
                      readOnly={!canManageIssues}
                      value={estimatedDraft}
                      placeholder="0"
                      onChange={(e) => setEstimatedDraft(e.target.value)}
                      onBlur={() => {
                        const nextVal = estimatedDraft.trim() === "" ? null : Number(estimatedDraft);
                        if (nextVal !== (task?.estimated_hours ?? null) && !Number.isNaN(nextVal)) {
                          handleUpdateTaskField("estimated_hours", nextVal);
                        }
                      }}
                      className="bg-transparent font-mono text-body-2-semibold text-text-primary outline-none w-full tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 rounded-xl border border-separator-border bg-background-secondary-default/50 px-2.5 py-2">
                    <span className="flex items-center gap-1 text-[10.5px] font-medium text-text-tertiary">
                      <Clock size={11} />
                      Actual (h)
                    </span>
                    <input
                      type="number"
                      aria-label="Actual hours"
                      min="0"
                      step="0.5"
                      readOnly={!canManageIssues}
                      value={actualDraft}
                      placeholder="0"
                      onChange={(e) => setActualDraft(e.target.value)}
                      onBlur={() => {
                        const nextVal = actualDraft.trim() === "" ? null : Number(actualDraft);
                        if (nextVal !== (task?.actual_hours ?? null) && !Number.isNaN(nextVal)) {
                          handleUpdateTaskField("actual_hours", nextVal);
                        }
                      }}
                      className="bg-transparent font-mono text-body-2-semibold text-text-primary outline-none w-full tabular-nums"
                    />
                  </label>
                </div>
              </div>

              <div className="h-px bg-separator-border" />

              {/* 3. Dates */}
              <div className="flex flex-col gap-1.5">
                <span className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                  Dates
                </span>
                <div className="relative">
                  <button
                    type="button"
                    disabled={!canManageIssues}
                    onClick={() => {
                      if (canManageIssues) setActivePicker(activePicker === "start_date" ? null : "start_date");
                    }}
                    className={cx(
                      "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-body-2-medium transition-colors",
                      canManageIssues ? "hover:bg-dropdown-item-hover-background cursor-pointer" : "cursor-default",
                    )}
                  >
                    <span className="text-text-secondary">Start</span>
                    <span className="inline-flex items-center gap-1.5 text-text-primary tabular-nums">
                      <Calendar size={13} className="text-foreground-icon-tertiary shrink-0" />
                      <span>
                        {task?.start_date ? formatKririDate(task.start_date) : canManageIssues ? "Set start" : "None"}
                      </span>
                    </span>
                  </button>
                  {canManageIssues && activePicker === "start_date" && (
                    <div className="absolute top-[calc(100%+4px)] right-0 z-50">
                      <DatePicker
                        value={task?.start_date}
                        placeholder="Start date"
                        onChange={(d) => {
                          setActivePicker(null);
                          handleUpdateTaskField("start_date", d ? (d instanceof Date ? d.toISOString() : String(d)) : null);
                        }}
                        onClose={() => setActivePicker(null)}
                      />
                    </div>
                  )}
                </div>
                <div className="relative">
                  <button
                    type="button"
                    disabled={!canManageIssues}
                    onClick={() => {
                      if (canManageIssues) setActivePicker(activePicker === "due_date" ? null : "due_date");
                    }}
                    className={cx(
                      "w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-body-2-medium transition-colors",
                      canManageIssues ? "hover:bg-dropdown-item-hover-background cursor-pointer" : "cursor-default",
                    )}
                  >
                    <span className="text-text-secondary">Due</span>
                    <span className="inline-flex items-center gap-1.5 text-text-primary tabular-nums">
                      <Calendar size={13} className="text-foreground-icon-tertiary shrink-0" />
                      <span>
                        {task?.due_date ? formatKririDate(task.due_date) : canManageIssues ? "Set due" : "None"}
                      </span>
                    </span>
                  </button>
                  {canManageIssues && activePicker === "due_date" && (
                    <div className="absolute top-[calc(100%+4px)] right-0 z-50">
                      <DatePicker
                        value={task?.due_date}
                        placeholder="Due date"
                        onChange={handleSelectDueDate}
                        onClose={() => setActivePicker(null)}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="h-px bg-separator-border" />

              {/* 4. Project */}
              <div className="flex flex-col gap-1.5">
                <span className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                  Project
                </span>
                {task?.project_name ? (
                  <Link
                    to={`/projects/${task.project_id}`}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-dropdown-item-hover-background text-body-2-medium text-text-primary transition-colors"
                  >
                    <ProjectIconBadge
                      icon={task.project_icon}
                      color={task.project_icon_color}
                      size="sm"
                    />
                    <span className="truncate">{task.project_name}</span>
                  </Link>
                ) : (
                  <div className="flex items-center gap-2 px-2 py-1.5 text-body-2-medium text-text-tertiary">
                    <FolderKanban size={14} className="shrink-0" />
                    <span>No project</span>
                  </div>
                )}
              </div>

              <div className="h-px bg-separator-border" />

              {/* 5. Dependencies (single source of truth — removed duplicate from main column) */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-caption-1-semibold uppercase tracking-wide text-text-tertiary">
                    Dependencies
                  </span>
                  {canManageIssues && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsAddingBlocker((prev) => !prev)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-caption-1-medium text-accent-500 hover:bg-accent-500/10 transition-colors cursor-pointer"
                        data-testid="add-dependency-button"
                      >
                        <Plus size={12} />
                        <span>Blocker</span>
                      </button>
                      <DependencyPicker
                        isOpen={isAddingBlocker}
                        onClose={() => setIsAddingBlocker(false)}
                        currentTaskId={id}
                        existingDependencyIds={existingBlockerIds}
                        onAddDependency={handleAddBlocker}
                        align="right"
                        title="Add blocker (must complete before this)"
                      />
                    </div>
                  )}
                </div>

                {/* Blocked by */}
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-text-tertiary">
                    Blocked by ({dependencies.blocked_by.length})
                  </span>
                  {dependencies.blocked_by.length === 0 ? (
                    <span className="text-caption-1-medium text-text-tertiary/70 italic">
                      No blockers
                    </span>
                  ) : (
                    dependencies.blocked_by.map((dep) => {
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
                          className="group flex items-center justify-between gap-2 rounded-lg border border-separator-border bg-background-secondary-default/50 px-2 py-1.5 text-caption-1-medium hover:bg-dropdown-item-hover-background transition-colors cursor-pointer"
                          data-testid={`dependency-item-${depId}`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <span className="shrink-0">{getStatusIcon(dep.status)}</span>
                            <span className="font-mono text-[10.5px] text-text-tertiary shrink-0">
                              {fullIdent}
                            </span>
                            <span className="truncate text-text-primary">{dep.title}</span>
                          </div>
                          {canManageIssues && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveDependency(dep.dependency_id || depId, "blocked_by");
                              }}
                              className="p-0.5 rounded text-foreground-icon-tertiary hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                              title="Remove dependency"
                              data-testid={`remove-dependency-${depId}`}
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Blocking */}
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-text-tertiary">
                    Blocking ({dependencies.blocking?.length || 0})
                  </span>
                  {!dependencies.blocking || dependencies.blocking.length === 0 ? (
                    <span className="text-caption-1-medium text-text-tertiary/70 italic">
                      Not blocking any tasks
                    </span>
                  ) : (
                    dependencies.blocking.map((dep) => {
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
                          className="group flex items-center justify-between gap-2 rounded-lg border border-separator-border bg-background-secondary-default/50 px-2 py-1.5 text-caption-1-medium hover:bg-dropdown-item-hover-background transition-colors cursor-pointer"
                          data-testid={`dependency-blocking-item-${depId}`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <span className="shrink-0">{getStatusIcon(dep.status)}</span>
                            <span className="font-mono text-[10.5px] text-text-tertiary shrink-0">
                              {fullIdent}
                            </span>
                            <span className="truncate text-text-primary">{dep.title}</span>
                          </div>
                          {canManageIssues && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveDependency(dep.dependency_id || depId, "blocking");
                              }}
                              className="p-0.5 rounded text-foreground-icon-tertiary hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                              title="Remove dependency"
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {depError && (
                  <p className="text-[11px] text-rose-500">{depError}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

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
    </div>
  );
}

