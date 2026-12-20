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
  const [allWorkspaceTasks, setAllWorkspaceTasks] = useState(() => {
    const fromApiCache = api.getCached("/tasks");
    return Array.isArray(fromApiCache) ? fromApiCache : [];
  });
  const [isAddingBlocker, setIsAddingBlocker] = useState(false);
  const [selectedBlockerId, setSelectedBlockerId] = useState("");
  const [depError, setDepError] = useState("");

  const [isStarred, setIsStarred] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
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

  // Copy Link
  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setIsCopied(true);
    playUiSound("toggle");
    setTimeout(() => setIsCopied(false), 2000);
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

  return (
    <div className="w-full flex-1 flex flex-col h-full min-h-0 min-w-0 bg-[var(--card-bg)] overflow-hidden text-foreground">
      {/* 1. TOP BREADCRUMB & ACTION HEADER */}
      <div className="h-12 shrink-0 flex items-center justify-between px-3 sm:px-6 border-b border-border bg-[var(--card-bg)] z-20">
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-mobile-nav"))}
            className="md:hidden p-1 -ml-1 text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white rounded-md hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors shrink-0"
            aria-label="Open menu"
          >
            <Menu size={17} strokeWidth={1.75} />
          </button>
          <Breadcrumb className="-ml-2">
            <BreadcrumbList maxItems={4} className="flex-nowrap">
              <BreadcrumbItem key="issues">
                <BreadcrumbLink
                  render={(props) => (
                    <Link to="/tasks" {...props}>
                      Issues
                    </Link>
                  )}
                />
              </BreadcrumbItem>

              {task?.project_name && (
                <BreadcrumbItem key={`project-${task.project_id}`}>
                  <BreadcrumbSeparator />
                  <BreadcrumbLink
                    render={(props) => (
                      <Link to={`/projects/${task.project_id}`} {...props}>
                        <span className="truncate max-w-[110px] sm:max-w-[180px]">
                          {task.project_name}
                        </span>
                      </Link>
                    )}
                  />
                </BreadcrumbItem>
              )}

              <BreadcrumbItem key={`task-${task.id}`}>
                <BreadcrumbSeparator />
                <BreadcrumbPage className="min-w-0">
                  <span className="font-mono font-semibold shrink-0">
                    {taskIdentifier}
                  </span>
                  {task.title && (
                    <span className="text-muted-foreground font-normal truncate max-w-[140px] sm:max-w-[220px] hidden sm:inline">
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
            className="p-1 text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer shrink-0 ml-0.5"
            title={isStarred ? "Starred" : "Star issue"}
          >
            <Star
              size={13}
              className={isStarred ? "text-amber-400 fill-amber-400" : ""}
            />
          </button>
        </div>

        {/* Right Action Icons */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="p-1.5 rounded-md hover:bg-black/5 dark:hover:bg-white/5 text-zinc-400 hover:text-zinc-900 dark:text-[#85868a] dark:hover:text-white transition-colors cursor-pointer"
            title={isCopied ? "Link copied!" : "Copy link"}
          >
            {isCopied ? <Check size={15} className="text-emerald-500" /> : <Link2 size={15} />}
          </button>

          {canManageIssues && (
            <button
              type="button"
              onClick={handleDeleteTask}
              className="p-1.5 rounded-md hover:bg-rose-500/10 text-zinc-400 hover:text-rose-500 transition-colors cursor-pointer"
              title="Delete task"
            >
              <Trash2 size={15} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              isSidebarOpen
                ? "bg-black/5 dark:bg-white/10 text-zinc-900 dark:text-white"
                : "text-zinc-400 hover:text-zinc-900 dark:text-[#85868a] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
            }`}
            title="Toggle sidebar"
          >
            <PanelRight size={15} />
          </button>
        </div>
      </div>

      {/* 2. MAIN BODY (Linear 2-Column Layout matching Image 1) */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Left: Scrollable Main Content */}
        <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar px-6 sm:px-12 py-8 flex flex-col">
          {organization && !canManageIssues && (
            <RoleAccessNotice
              role={workspaceRole}
              variant="banner"
              className="mb-5"
            />
          )}

          {/* Large Title */}
          <input
            type="text"
            value={title}
            readOnly={!canManageIssues}
            onChange={(e) => {
              if (canManageIssues) setTitle(e.target.value);
            }}
            onBlur={handleSaveTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            placeholder="Issue title"
            className={`w-full bg-transparent border-none text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white focus:outline-none placeholder:text-zinc-400 dark:placeholder:text-[#6e737d] mb-3 tracking-tight ${
              canManageIssues ? "" : "cursor-default"
            }`}
          />

          {/* Seamless Description Textarea */}
          <div className="mb-6">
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
                    descriptionRef.current.style.height = `${Math.max(96, descriptionRef.current.scrollHeight)}px`;
                  }
                }}
                onBlur={handleSaveDescription}
                placeholder={canManageIssues ? "Add description..." : "No description provided."}
                rows={4}
                className="w-full bg-transparent border-none text-[14px] text-zinc-700 dark:text-[#d1d2d5] focus:outline-none placeholder:text-zinc-500 dark:placeholder:text-[#6e737d] leading-relaxed resize-none overflow-hidden"
              />
            )}
          </div>

          {/* Sub-issues Section (Linear Style matching Image 5) */}
          <div className="mb-8">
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

            {/* Subtask inline creation card */}
            {canManageIssues && isAddingSubtask && (
              <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] p-3 mb-3 animate-in fade-in duration-150 max-w-xl">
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
              </div>
            )}

            {/* Subtask Progress bar */}
            {subtasks.length > 0 && (
              <div className="w-full max-w-md h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.06] overflow-hidden my-3">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-[width] duration-250"
                  style={{
                    width: `${
                      (subtasks.filter((s) => s.status === "Done").length /
                        subtasks.length) *
                      100
                    }%`,
                  }}
                />
              </div>
            )}

            {/* Subtasks List */}
            {subtasks.length > 0 && (
              <div className="space-y-1 mt-2 max-w-xl">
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
                          className={`text-zinc-400 dark:text-[#8a8f98] transition-colors shrink-0 ${
                            canManageIssues
                              ? "hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                              : "cursor-default opacity-75"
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
                              ? "line-through text-zinc-400 dark:text-[#8a8f98]"
                              : "text-zinc-900 dark:text-white font-medium"
                          }`}
                        >
                          {sub.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {sub.assignee_name && (
                          <span className="text-[11px] text-zinc-500 dark:text-[#8a8f98]">
                            {sub.assignee_name}
                          </span>
                        )}
                        {canManageIssues && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSubtask(sub.id)}
                            className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-rose-500 rounded transition-opacity cursor-pointer"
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

          {/* Dependencies Section */}
          <div className="mb-8 rounded-xl border border-black/[0.08] dark:border-white/[0.08] bg-black/[0.02] dark:bg-white/[0.02] p-4 max-w-2xl">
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
                    currentTaskId={id}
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
                        onClick={() => handleNavigateToTask(depId)}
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
                        onClick={() => handleNavigateToTask(depId)}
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

          {/* Activity Section (Linear Image 1) */}
          <div className="border-t border-black/[0.06] dark:border-white/[0.06] pt-6 mb-8 max-w-2xl">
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
                {task?.creator_name || user?.fullName || "cyruskjones"} created ·{" "}
                {formatKririDate(task?.created_at || Date.now())}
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
                        {formatKririDate(comment.created_at)}
                      </span>
                    </div>
                    <div className="text-[13px] text-foreground whitespace-pre-wrap">
                      <RichTokenText content={comment.content} />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Linear Comment Composer Box */}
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

        {/* Right: Properties Sidebar (Exact Linear Image 1 Layout) */}
        {isSidebarOpen && (
          <div className="w-full md:w-[280px] shrink-0 border-t md:border-t-0 md:border-l border-black/[0.06] dark:border-white/[0.06] p-5 flex flex-col gap-6 text-[12.5px] bg-surface/30 overflow-y-auto custom-scrollbar">
            {/* Section 1: Properties */}
            <div>
              <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-2.5 uppercase tracking-wider">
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

            {/* Section 2: Labels (Matches Image 1) */}
            <div>
              <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-2.5 uppercase tracking-wider">
                Labels
              </div>
              <button
                type="button"
                className="flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-zinc-500 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer w-full text-left"
              >
                <span className="text-[13px] opacity-70">⊘</span>
                <span>Add label</span>
              </button>
            </div>

            {/* Section 3: Project (Matches Image 1) */}
            <div>
              <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-2.5 uppercase tracking-wider">
                Project
              </div>
              {task?.project_name ? (
                <Link
                  to={`/projects/${task.project_id}`}
                  className="flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.05] text-zinc-700 dark:text-[#d1d2d5] transition-colors"
                >
                  <FileText size={13} className="text-zinc-400 dark:text-[#8a8f98] shrink-0" />
                  <span className="truncate">{task.project_name}</span>
                </Link>
              ) : (
                <div className="flex items-center gap-2 p-1.5 -ml-1.5 rounded-lg text-zinc-500 dark:text-[#8a8f98]">
                  <FileText size={13} className="text-zinc-400 dark:text-[#8a8f98] shrink-0" />
                  <span>Add to project</span>
                </div>
              )}
            </div>

            {/* Section 4: Due date */}
            <div>
              <div className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] mb-2.5 uppercase tracking-wider">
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
                      placeholder="Due date"
                      onChange={handleSelectDueDate}
                      onClose={() => setActivePicker(null)}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Section 5: Dependencies / Blocker */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98] uppercase tracking-wider">
                  Dependencies
                </span>
                {canManageIssues && !isAddingBlocker && (
                  <button
                    type="button"
                    onClick={() => setIsAddingBlocker(true)}
                    className="text-xs text-accent hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={11} /> Blocker
                  </button>
                )}
              </div>

              {canManageIssues && isAddingBlocker && (
                <form onSubmit={handleAddDependency} className="flex flex-col gap-2 p-2 bg-black/[0.04] dark:bg-white/[0.04] rounded-lg border border-black/[0.06] dark:border-white/[0.06]">
                  <select
                    value={selectedBlockerId}
                    onChange={(e) => setSelectedBlockerId(e.target.value)}
                    className="w-full bg-surface text-foreground border border-border text-xs rounded p-1.5 focus:outline-none"
                  >
                    <option value="">Select blocking task...</option>
                    {availableBlockers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.project_identifier ? `${t.project_identifier}-${t.id}` : `#${t.id}`} - {t.title}
                      </option>
                    ))}
                  </select>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingBlocker(false);
                        setSelectedBlockerId("");
                      }}
                      className="text-xs text-text-muted hover:text-foreground px-2 py-1 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!selectedBlockerId}
                      className="text-xs bg-accent hover:bg-accent-hover text-white px-2.5 py-1 rounded disabled:opacity-50 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </form>
              )}

              {depError && (
                <p className="text-[11px] text-rose-500 mt-1">{depError}</p>
              )}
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

