import { useState, useEffect, useMemo, useDeferredValue, useTransition } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import {
  useParams,
  Link,
  useSearchParams,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { useUser, useOrganization } from "@clerk/react";
import { api } from "../lib/api";
import { trackAsync } from "../lib/posthog";
import { ProjectDetailsSkeleton } from "../components/skeletons/PageSkeletons";
import { useDeferredSkeleton } from "../hooks/useDeferredSkeleton";
import { useSocket } from "../contexts/useSocket";
import { useTasksStore, dataStore } from "../lib/dataStore";
import StatusPicker, {
  getStatusIcon,
  PROJECT_STATUS_OPTIONS,
  normalizeProjectStatus,
} from "../components/StatusPicker";
import PriorityPicker, { getPriorityIcon } from "../components/PriorityPicker";
import HealthPicker, { getHealthIcon } from "../components/HealthPicker";
import LeadPicker from "../components/LeadPicker";
import DatePicker from "../components/DatePicker";
import MembersAvatarStack from "../components/projects/MembersAvatarStack";
import {
  ProjectIconBadge,
  ProjectIconPicker,
} from "../components/projects/ProjectIconPicker";
import { getInitial, getAvatarColor } from "../lib/avatarUtils";
import { copyTextToClipboard } from "../lib/use-copy-feedback";
import { toast } from "../lib/toast";
import { Button } from "@/components/base/buttons/button";
import { Counter } from "@/components/base/badges/counter";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { cx } from "@/utils/cx";
import RoleAccessNotice from "../components/RoleAccessNotice";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";
import {
  getCachedWorkspaceMembers,
} from "../lib/workspacePermissions";
import {
  Plus,
  CheckSquare,
  FileText,
  Menu,
  Star,
  Link2,
  Bell,
  PanelRight,
  Upload,
  MoreHorizontal,
  SquarePen,
  ChevronDown,
  ChevronRight,
  X,
  Calendar,
  Check,
  Sparkles,
  MessageSquare,
  Diamond,
  Trash2,
  Send,
  CheckCircle2,
  Circle,
} from "lucide-react";
import {
  ActionMenu,
  ActionMenuItem,
  ActionMenuSeparator,
} from "../components/ActionMenu";
import TaskDetailsModal from "../components/TaskDetailsModal";
import CreateTaskModal from "../components/CreateTaskModal";
import ProjectHealthCard from "../components/ai/ProjectHealthCard";
import { useListShortcuts } from "../hooks/useListShortcuts";
import { isBlockingOverlayOpen, isInputFocused } from "../hooks/useGlobalShortcuts";
import { useTheme } from "../contexts/ThemeContext";
import { playUiSound } from "../lib/sound";
import { Format as Checklist } from "@lucasmarkes/hairline/react";
import ViewSwitcher from "../components/ViewSwitcher";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/registry/components/breadcrumb/breadcrumb";

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { effectiveTheme } = useTheme();

  const [project, setProject] = useState(() => {
    if (location.state?.project) return location.state.project;
    const fromApiCache = api.getCached("/projects");
    if (Array.isArray(fromApiCache)) {
      const found = fromApiCache.find(
        (p) => String(p.id) === String(id) || p.slug === id || p.identifier === id
      );
      if (found) return found;
    }
    const singleCache = api.getCached(`/projects/${id}`);
    if (singleCache) return singleCache;
    return null;
  });
  const [loading, setLoading] = useState(() => !project);
  const { user } = useUser();
  const { organization, membership } = useOrganization();
  const socket = useSocket();

  const { tasks: allTasks } = useTasksStore();
  const tasks = useMemo(() => {
    if (!id || !Array.isArray(allTasks)) return [];
    return allTasks.filter(
      (t) => String(t.project_id) === String(id) || String(t.project_slug) === String(id)
    );
  }, [allTasks, id]);
  const tasksLoaded = true;
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [activeIndex, setActiveIndex] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [drawerTouchStartY, setDrawerTouchStartY] = useState(null);
  const [isStarred, setIsStarred] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(true);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(true);
  const [isAddingResource, setIsAddingResource] = useState(false);
  const [resourceMode, setResourceMode] = useState("link");
  const [resourceTitle, setResourceTitle] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [isUploadingResource, setIsUploadingResource] = useState(false);
  const [isAddingLabel, setIsAddingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState("");
  const [titleDraft, setTitleDraft] = useState(() => project?.name || "");
  const [summaryDraft, setSummaryDraft] = useState(() => project?.short_summary || "");

  useEffect(() => {
    setTitleDraft(project?.name || "");
    setSummaryDraft(project?.short_summary || "");
  }, [project?.id, project?.name, project?.short_summary]);
  const [updateMode, setUpdateMode] = useState("update");
  const [updateHealth, setUpdateHealth] = useState("On Track");
  const [updateBody, setUpdateBody] = useState("");
  const [isPostingUpdate, setIsPostingUpdate] = useState(false);

  // Inline comment reply inside Overview Latest update card
  const [isInlineCommentOpen, setIsInlineCommentOpen] = useState(false);
  const [inlineCommentBody, setInlineCommentBody] = useState("");
  const [isPostingInlineComment, setIsPostingInlineComment] = useState(false);

  // Inline milestone composer (Overview, Milestones tab, & Sidebar "+")
  const [isAddingMilestone, setIsAddingMilestone] = useState(false);
  const [milestoneNameDraft, setMilestoneNameDraft] = useState("");
  const [milestoneDescDraft, setMilestoneDescDraft] = useState("");
  const [milestoneDateDraft, setMilestoneDateDraft] = useState("");
  const [isSavingMilestone, setIsSavingMilestone] = useState(false);

  const formatRelativeTime = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (diffSec < 60) return "just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const handlePostInlineComment = async (e) => {
    e?.preventDefault();
    if (!canManageProjects || isPostingInlineComment) return;
    const body = inlineCommentBody.trim();
    if (!body) return;
    setIsPostingInlineComment(true);
    try {
      const existing = Array.isArray(project?.updates) ? project.updates : [];
      const newEntry = {
        id: `cmt-${Date.now()}`,
        kind: "comment",
        health: null,
        body,
        author_name: user?.fullName || user?.firstName || "Team member",
        author_avatar: user?.imageUrl || null,
        created_at: new Date().toISOString(),
      };
      const nextUpdates = [newEntry, ...existing];
      setProject((prev) => ({ ...prev, updates: nextUpdates }));
      await api.put(`/projects/${id}`, { updates: nextUpdates });
      setInlineCommentBody("");
      setIsInlineCommentOpen(false);
      playUiSound("success");
      toast.info("Comment posted");
    } catch (err) {
      playUiSound("error");
      toast.error(err?.message || "Failed to post comment");
    } finally {
      setIsPostingInlineComment(false);
    }
  };

  const handleCreateMilestone = async (e) => {
    e?.preventDefault();
    if (!canManageProjects || isSavingMilestone) return;
    const name = milestoneNameDraft.trim();
    if (!name) return;
    setIsSavingMilestone(true);
    try {
      const created = await api.post("/milestones", {
        project_id: Number(project?.id || id),
        name,
        description: milestoneDescDraft.trim() || null,
        due_date: milestoneDateDraft || null,
        status: "Pending",
      });
      setProject((prev) => ({
        ...prev,
        milestones: [...(Array.isArray(prev?.milestones) ? prev.milestones : []), created],
      }));
      setMilestoneNameDraft("");
      setMilestoneDescDraft("");
      setMilestoneDateDraft("");
      setIsAddingMilestone(false);
      playUiSound("success");
      toast.info("Milestone added");
    } catch (err) {
      playUiSound("error");
      toast.error(err?.message || "Failed to add milestone");
    } finally {
      setIsSavingMilestone(false);
    }
  };

  const handleToggleMilestoneStatus = async (ms) => {
    if (!canManageProjects || !ms?.id) return;
    const nextStatus = ms.status === "Completed" ? "Pending" : "Completed";
    setProject((prev) => ({
      ...prev,
      milestones: (prev?.milestones || []).map((item) =>
        item.id === ms.id ? { ...item, status: nextStatus } : item,
      ),
    }));
    try {
      await api.put(`/milestones/${ms.id}`, { status: nextStatus });
      playUiSound("tap");
    } catch (err) {
      setProject((prev) => ({
        ...prev,
        milestones: (prev?.milestones || []).map((item) =>
          item.id === ms.id ? { ...item, status: ms.status } : item,
        ),
      }));
      toast.error(err?.message || "Failed to update milestone");
    }
  };

  const handleDeleteMilestone = async (msId) => {
    if (!canManageProjects || !msId) return;
    const prevList = Array.isArray(project?.milestones) ? project.milestones : [];
    setProject((prev) => ({
      ...prev,
      milestones: prevList.filter((item) => item.id !== msId),
    }));
    try {
      await api.delete(`/milestones/${msId}`);
      playUiSound("delete");
      toast.info("Milestone deleted");
    } catch (err) {
      setProject((prev) => ({ ...prev, milestones: prevList }));
      toast.error(err?.message || "Failed to delete milestone");
    }
  };

  const handlePostProjectUpdate = async (e) => {
    e?.preventDefault();
    if (!canManageProjects || isPostingUpdate) return;
    const body = updateBody.trim();
    if (!body) return;
    setIsPostingUpdate(true);
    try {
      const existing = Array.isArray(project?.updates) ? project.updates : [];
      const newEntry = {
        id: `upd-${Date.now()}`,
        kind: updateMode,
        health: updateMode === "update" ? updateHealth : null,
        body,
        author_name: user?.fullName || user?.firstName || "Team member",
        author_avatar: user?.imageUrl || null,
        created_at: new Date().toISOString(),
      };
      const nextUpdates = [newEntry, ...existing];
      const payload =
        updateMode === "update"
          ? { updates: nextUpdates, health: updateHealth }
          : { updates: nextUpdates };
      setProject((prev) => ({
        ...prev,
        ...payload,
      }));
      await api.put(`/projects/${id}`, payload);
      setUpdateBody("");
      playUiSound("success");
      toast.info(updateMode === "update" ? "Project update posted" : "Comment posted");
    } catch (err) {
      playUiSound("error");
      toast.error(err?.message || "Failed to post update");
    } finally {
      setIsPostingUpdate(false);
    }
  };

  const handleDeleteProjectUpdate = async (updateId) => {
    if (!canManageProjects) return;
    const existing = Array.isArray(project?.updates) ? project.updates : [];
    const next = existing.filter((u) => String(u.id) !== String(updateId));
    await updateProjectProperty("updates", next);
  };

  const formatFileSize = (bytes) => {
    const n = Number(bytes || 0);
    if (!n) return "";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleUploadResourceFile = async (file) => {
    if (!canManageProjects || !file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size exceeds 5MB limit. Please choose a smaller file.");
      return;
    }
    setIsUploadingResource(true);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });
      const res = await api.post(`/projects/${id}/resources/upload`, {
        fileName: file.name,
        contentType: file.type || "application/octet-stream",
        dataUrl,
      });
      if (Array.isArray(res?.resources)) {
        setProject((prev) => ({ ...prev, resources: res.resources }));
      }
      playUiSound("success");
      toast.info(`Uploaded ${file.name}`);
      setIsAddingResource(false);
      setResourceMode("link");
    } catch (err) {
      playUiSound("error");
      toast.error(err?.message || "Failed to upload file");
    } finally {
      setIsUploadingResource(false);
    }
  };

  const handleAddResource = async (e) => {
    e?.preventDefault();
    if (!canManageProjects) return;
    const cleanTitle = resourceTitle.trim();
    let cleanUrl = resourceUrl.trim();
    if (!cleanTitle || !cleanUrl) return;
    if (!/^https?:\/\//i.test(cleanUrl)) {
      cleanUrl = `https://${cleanUrl}`;
    }
    try {
      new URL(cleanUrl);
    } catch {
      toast.error("Please enter a valid URL");
      return;
    }
    const existing = Array.isArray(project?.resources) ? project.resources : [];
    const next = [
      ...existing,
      {
        id: `res-${Date.now()}`,
        title: cleanTitle,
        url: cleanUrl,
        added_at: new Date().toISOString(),
      },
    ];
    await updateProjectProperty("resources", next);
    setResourceTitle("");
    setResourceUrl("");
    setIsAddingResource(false);
  };

  const handleRemoveResource = async (resourceId) => {
    if (!canManageProjects) return;
    const existing = Array.isArray(project?.resources) ? project.resources : [];
    const next = existing.filter((r, i) => (r.id || String(i)) !== String(resourceId));
    await updateProjectProperty("resources", next);
  };

  const handleAddLabel = async (e) => {
    e?.preventDefault();
    if (!canManageProjects) return;
    const clean = labelDraft.trim();
    if (!clean) return;
    const existing = Array.isArray(project?.labels) ? project.labels : [];
    if (existing.some((l) => l.toLowerCase() === clean.toLowerCase())) {
      setLabelDraft("");
      setIsAddingLabel(false);
      return;
    }
    await updateProjectProperty("labels", [...existing, clean]);
    setLabelDraft("");
    setIsAddingLabel(false);
  };

  const handleRemoveLabel = async (labelToRemove) => {
    if (!canManageProjects) return;
    const existing = Array.isArray(project?.labels) ? project.labels : [];
    await updateProjectProperty(
      "labels",
      existing.filter((l) => l !== labelToRemove),
    );
  };

  // Dynamic layout metrics for mobile drawer (handles iOS Safari dynamic bottom bar)
  const [mobileDrawerMetrics, setMobileDrawerMetrics] = useState(() => {
    if (typeof window === "undefined") {
      return { top: "15vh", bottomOffset: 120, paddingBottom: 180 };
    }
    const screenH = window.screen?.height || window.innerHeight;
    const innerH = window.innerHeight;
    const bottomBarDiff = Math.max(screenH - innerH, 120);
    return {
      top: "15vh",
      bottomOffset: bottomBarDiff,
      paddingBottom: bottomBarDiff + 80,
    };
  });

  useEffect(() => {
    if (!isMobileSidebarOpen) return;

    const calculateMetrics = () => {
      if (window.innerWidth >= 1024) {
        setIsMobileSidebarOpen(false);
        return;
      }
      const screenH = window.screen?.height || window.innerHeight;
      const innerH = window.innerHeight;
      const bottomBarDiff = Math.max(screenH - innerH, 120);
      setMobileDrawerMetrics({
        top: "15vh",
        bottomOffset: bottomBarDiff,
        paddingBottom: bottomBarDiff + 80,
      });
    };

    calculateMetrics();
    window.addEventListener("resize", calculateMetrics);
    window.addEventListener("orientationchange", calculateMetrics);
    return () => {
      window.removeEventListener("resize", calculateMetrics);
      window.removeEventListener("orientationchange", calculateMetrics);
    };
  }, [isMobileSidebarOpen]);

  // Lock body & document scroll when mobile properties drawer is open (clean overflow lock)
  useEffect(() => {
    if (!isMobileSidebarOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isMobileSidebarOpen]);

  const formatProjectDates = (startDate, dueDate) => {
    if (!startDate && !dueDate) return "Set dates";
    const formatSingle = (val) => {
      const d = new Date(val);
      if (isNaN(d.getTime())) return null;
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    };
    const start = formatSingle(startDate);
    const end = formatSingle(dueDate);
    if (start && end) return `${start} → ${end}`;
    if (end) return `${end}`;
    if (start) return `Starts ${start}`;
    return "Set dates";
  };

  const {
    role: workspaceRole,
    canManageProjects,
    canManageIssues,
    canViewTeam,
    canUseAIReadOnly,
  } = useWorkspaceRole();

  const [workspaceMembers, setWorkspaceMembers] = useState(() =>
    canViewTeam ? getCachedWorkspaceMembers(organization?.id) : [],
  );
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    let isActive = true;
    if (!organization?.id || !canViewTeam || !user) {
      if (!canViewTeam) setWorkspaceMembers([]);
      return;
    }
    api
      .get(`/workspaces/${organization.id}/members`, { ttl: 300000 })
      .then((response) => {
        if (!isActive) return;
        const members = Array.isArray(response)
          ? response
          : response.data?.members || [];
        setWorkspaceMembers(members);
        api.setCached(`/workspaces/${organization.id}/members`, members);
      })
      .catch((err) => {
        if (isActive && err.name !== "AbortError") {
          console.error("Failed to fetch workspace members", err);
        }
      });
    return () => {
      isActive = false;
    };
  }, [organization?.id, user, canViewTeam]);

  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(() => {
    if (tabParam) {
      const formatted =
        tabParam.charAt(0).toUpperCase() + tabParam.slice(1).toLowerCase();
      if (["Overview", "Activity", "Issues", "Milestones"].includes(formatted))
        return formatted;
    }
    return "Overview";
  });
  const [isTabPending, startTabTransition] = useTransition();
  const deferredTab = useDeferredValue(activeTab);
  const tabs = ["Overview", "Activity", "Issues", "Milestones"];
  const [activePicker, setActivePicker] = useState(null);

  // Sync activeTab when URL searchParams (?tab=...) changes externally
  useEffect(() => {
    if (tabParam) {
      const normalized =
        tabParam.charAt(0).toUpperCase() + tabParam.slice(1).toLowerCase();
      if (tabs.includes(normalized) && normalized !== activeTab) {
        setActiveTab(normalized);
      }
    }
  }, [tabParam, activeTab]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    startTabTransition(() => {
      setSearchParams({ tab: tab.toLowerCase() });
    });
    trackAsync("project_tab_changed", {
      tab: tab.toLowerCase(),
      project_id: id,
    });
  };

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();

    // Check if the current project in state matches this id, otherwise check cache or show skeleton
    const fromApiCache = api.getCached("/projects");
    const cached =
      (Array.isArray(fromApiCache) &&
        fromApiCache.find(
          (p) =>
            String(p.id) === String(id) ||
            p.slug === id ||
            p.identifier === id,
        )) ||
      api.getCached(`/projects/${id}`);

    if (cached) {
      setProject(cached);
      setLoading(false);
    } else {
      setProject(null);
      setLoading(true);
    }

    api
      .get(`/projects/${id}`, { signal: controller.signal })
      .then((data) => {
        setProject(data);
        trackAsync("project_viewed", { project_id: id });
        setLoading(false);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        console.error(err);
        if (err?.status === 403 || err?.response?.status === 403) {
          setAccessDenied(true);
          setProject(null);
        } else if (err?.response?.data?.error === "Project not found") {
          navigate("/404", {
            state: { from: `/projects/${id}` },
            replace: true,
          });
        }
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [id, navigate]);

  useEffect(() => {
    if (activeTab === "Issues" && allTasks.length === 0) {
      dataStore.fetchTasks().catch(() => {});
    }
  }, [activeTab, allTasks.length]);

  useEffect(() => {
    if (!socket || !id) return;

    const handleProjectUpdated = (updatedProject) => {
      if (updatedProject.id === id || updatedProject.id === parseInt(id, 10)) {
        setProject((prev) => ({ ...prev, ...updatedProject }));
      }
    };

    const handleProjectDeleted = (data) => {
      const deletedId = typeof data === "object" && data !== null ? (data.id ?? data.projectId) : data;
      if (String(deletedId) === String(id)) {
        navigate("/projects");
      }
    };

    const handleTaskCreated = (newTask) => {
      if (
        newTask.project_id === id ||
        newTask.project_id === parseInt(id, 10)
      ) {
        setTasks((prev) => {
          if (prev.some((t) => t.id === newTask.id)) return prev;
          return [newTask, ...prev];
        });
      }
    };

    const handleTaskUpdated = (updatedTask) => {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === updatedTask.id ? { ...t, ...updatedTask } : t,
        ),
      );
    };

    const handleTaskDeleted = (data) => {
      const deletedId = typeof data === "object" && data !== null ? (data.id ?? data.taskId) : data;
      setTasks((prev) => prev.filter((t) => t.id !== deletedId && String(t.id) !== String(deletedId)));
    };

    socket.on("PROJECT_UPDATED", handleProjectUpdated);
    socket.on("PROJECT_DELETED", handleProjectDeleted);
    socket.on("TASK_CREATED", handleTaskCreated);
    socket.on("TASK_UPDATED", handleTaskUpdated);
    socket.on("TASK_DELETED", handleTaskDeleted);

    return () => {
      socket.off("PROJECT_UPDATED", handleProjectUpdated);
      socket.off("PROJECT_DELETED", handleProjectDeleted);
      socket.off("TASK_CREATED", handleTaskCreated);
      socket.off("TASK_UPDATED", handleTaskUpdated);
      socket.off("TASK_DELETED", handleTaskDeleted);
    };
  }, [socket, id, navigate]);

  useEffect(() => {
    const handleProjectShortcuts = (e) => {
      if (e.defaultPrevented) return;
      if (typeof window !== "undefined" && localStorage.getItem("kriri-shortcuts-enabled") === "false") {
        return;
      }
      if (isInputFocused() || isBlockingOverlayOpen()) return;

      const isMod = e.metaKey || e.ctrlKey;
      if (!e.shiftKey && !e.altKey) {
        if (e.key === "1" || (isMod && e.key === "1")) {
          e.preventDefault();
          handleTabChange("Overview");
        } else if (e.key === "2" || (isMod && e.key === "2")) {
          e.preventDefault();
          handleTabChange("Issues");
        } else if (e.key === "3" || (isMod && e.key === "3")) {
          e.preventDefault();
          handleTabChange("Milestones");
        }
      }
    };
    window.addEventListener("keydown", handleProjectShortcuts);
    return () => window.removeEventListener("keydown", handleProjectShortcuts);
  }, []);

  useListShortcuts({
    items: activeTab === "Issues" ? tasks : [],
    activeIndex,
    setActiveIndex,
    onOpenItem: (task) => navigate(`/tasks/${task.id}`),
    onCreateItem: () => {
      if (canManageIssues) setIsCreateModalOpen(true);
    },
  });

  const updateProjectProperty = async (key, value) => {
    if (!canManageProjects || !project) {
      if (project) toast.error("Read-only access: Viewers and Guests cannot edit projects");
      return;
    }

    if (key === "status" && (value === "Completed" || value === "Done")) {
      playUiSound("success");
    } else {
      playUiSound("toggle");
    }

    // Optimistic update
    const prevProject = { ...project };
    setProject((prev) => ({ ...prev, [key]: value }));

    try {
      await api.put(`/projects/${id}`, { [key]: value });
    } catch (err) {
      toast.error(err?.message || "Failed to update project");
      // Revert on failure
      setProject(prevProject);
    }
  };

  const showSkeleton = useDeferredSkeleton(loading && !project, 180);

  if (showSkeleton) {
    return <ProjectDetailsSkeleton />;
  }

  if (accessDenied) {
    return (
      <RoleAccessNotice
        role={workspaceRole}
        variant="restricted"
        featureName="this project because it has not been assigned or shared with you"
      />
    );
  }

  if (!project) {
    return (
      <div className="p-8 text-foreground flex flex-col gap-3 items-center justify-center h-full">
        <h2 className="text-lg font-semibold">Project not found</h2>
        <button
          onClick={() => navigate("/projects")}
          className="text-accent hover:underline text-sm cursor-pointer"
        >
          Return to projects
        </button>
      </div>
    );
  }

  const renderMilestoneComposer = () => (
    <form
      onSubmit={handleCreateMilestone}
      className="flex flex-col gap-2 rounded-xl border border-border-button-default bg-background-secondary-default/40 p-2.5 focus-within:border-accent-500/60 transition-colors"
    >
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-lg bg-background-inner-default border border-separator-border px-3 py-2">
        <Diamond size={14} className="text-amber-500 shrink-0" />
        <input
          type="text"
          autoFocus
          value={milestoneNameDraft}
          onChange={(e) => setMilestoneNameDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setIsAddingMilestone(false);
              setMilestoneNameDraft("");
              setMilestoneDescDraft("");
              setMilestoneDateDraft("");
            }
          }}
          placeholder="Milestone name"
          aria-label="Milestone name"
          className="flex-1 min-w-[140px] bg-transparent text-body-2-semibold text-text-primary placeholder:text-text-placeholder focus:outline-none"
        />
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActivePicker(activePicker === "milestone-dueDate" ? null : "milestone-dueDate");
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-button-default bg-background-secondary-default/60 hover:bg-dropdown-item-hover-background px-2.5 py-1 text-[11.5px] font-medium text-text-secondary hover:text-text-primary cursor-pointer transition-colors"
            aria-label="Milestone target date"
          >
            <Calendar size={12} className="text-foreground-icon-tertiary shrink-0" />
            <span className={cx("tabular-nums", milestoneDateDraft && "text-text-primary")}>
              {milestoneDateDraft
                ? (() => {
                    const d = new Date(
                      /^\d{4}-\d{2}-\d{2}$/.test(milestoneDateDraft)
                        ? `${milestoneDateDraft}T00:00:00`
                        : milestoneDateDraft,
                    );
                    return isNaN(d.getTime())
                      ? milestoneDateDraft
                      : d.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        });
                  })()
                : "Set target date"}
            </span>
          </button>
          {activePicker === "milestone-dueDate" && (
            <DatePicker
              align="right"
              value={milestoneDateDraft}
              onChange={(val) => setMilestoneDateDraft(val || "")}
              onClose={() => setActivePicker(null)}
              placeholder="Target date"
            />
          )}
        </div>
        <span className="hidden sm:inline text-[11.5px] text-text-tertiary tabular-nums shrink-0">
          0 issues · 0%
        </span>
      </div>

      <input
        type="text"
        value={milestoneDescDraft}
        onChange={(e) => setMilestoneDescDraft(e.target.value)}
        placeholder="Add a description..."
        aria-label="Milestone description"
        className="w-full bg-transparent px-2 py-1 text-body-2-regular text-text-secondary placeholder:text-text-placeholder focus:outline-none"
      />

      <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-separator-border">
        <button
          type="button"
          onClick={() => {
            setIsAddingMilestone(false);
            setMilestoneNameDraft("");
            setMilestoneDescDraft("");
            setMilestoneDateDraft("");
          }}
          className="h-7 px-2.5 rounded-lg text-caption-1-medium text-text-secondary hover:bg-dropdown-item-hover-background hover:text-text-primary cursor-pointer"
        >
          Cancel
        </button>
        <Button
          type="submit"
          variant="primary"
          size="small"
          isDisabled={!milestoneNameDraft.trim() || isSavingMilestone}
          className="h-7 px-3 rounded-lg"
        >
          {isSavingMilestone ? "Saving..." : "Add milestone"}
        </Button>
      </div>
    </form>
  );

  const renderPropertiesSidebar = (isMobile = false) => {
    const pickerPrefix = isMobile ? "mobile-sidebar" : "sidebar";
    const recentUpdates = Array.isArray(project.updates) ? project.updates.slice(0, 3) : [];
    return (
    <div className={`flex flex-col ${isMobile ? "gap-6" : "p-5 gap-7"}`}>
      {/* Properties section */}
      <div>
        {!isMobile && (
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[13px] font-semibold text-foreground">Properties</h3>
          </div>
        )}

        <div className="flex flex-col gap-3 text-[13px]">
          {/* Status */}
          <div className="grid grid-cols-[90px_1fr] items-center text-text-muted">
            <span>Status</span>
            <div className="relative">
              <div
                role={canManageProjects ? "button" : undefined}
                tabIndex={canManageProjects ? 0 : undefined}
                aria-label={canManageProjects ? "Change project status" : undefined}
                className={`flex items-center gap-2 text-foreground p-1 -ml-1 rounded ${canManageProjects ? "cursor-pointer hover:bg-black/5 dark:hover:bg-white/5" : "cursor-default"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (canManageProjects) setActivePicker(activePicker === `${pickerPrefix}-status` ? null : `${pickerPrefix}-status`);
                }}
                onKeyDown={(e) => {
                  if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePicker(activePicker === `${pickerPrefix}-status` ? null : `${pickerPrefix}-status`);
                  }
                }}
              >
                {getStatusIcon(normalizeProjectStatus(project.status))}
                <span>{normalizeProjectStatus(project.status)}</span>
              </div>
              {activePicker === `${pickerPrefix}-status` && (
                <StatusPicker
                  align="right"
                  value={normalizeProjectStatus(project.status)}
                  options={PROJECT_STATUS_OPTIONS}
                  onChange={(val) => updateProjectProperty("status", val)}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>
          </div>

          {/* Priority */}
          <div className="grid grid-cols-[90px_1fr] items-center text-text-muted">
            <span>Priority</span>
            <div className="relative">
              <div
                role={canManageProjects ? "button" : undefined}
                tabIndex={canManageProjects ? 0 : undefined}
                aria-label={canManageProjects ? "Change project priority" : undefined}
                className={`flex items-center gap-2 text-foreground p-1 -ml-1 rounded ${canManageProjects ? "cursor-pointer hover:bg-black/5 dark:hover:bg-white/5" : "cursor-default"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (canManageProjects) setActivePicker(activePicker === `${pickerPrefix}-priority` ? null : `${pickerPrefix}-priority`);
                }}
                onKeyDown={(e) => {
                  if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePicker(activePicker === `${pickerPrefix}-priority` ? null : `${pickerPrefix}-priority`);
                  }
                }}
              >
                {getPriorityIcon(project.priority || "No priority")}
                <span>{project.priority || "No priority"}</span>
              </div>
              {activePicker === `${pickerPrefix}-priority` && (
                <PriorityPicker
                  align="right"
                  value={project.priority}
                  onChange={(val) => updateProjectProperty("priority", val)}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>
          </div>

          {/* Health */}
          <div className="grid grid-cols-[90px_1fr] items-center text-text-muted">
            <span>Health</span>
            <div className="relative">
              <div
                role={canManageProjects ? "button" : undefined}
                tabIndex={canManageProjects ? 0 : undefined}
                aria-label={canManageProjects ? "Change project health" : undefined}
                className={`flex items-center gap-2 text-foreground p-1 -ml-1 rounded ${canManageProjects ? "cursor-pointer hover:bg-black/5 dark:hover:bg-white/5" : "cursor-default"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (canManageProjects) setActivePicker(activePicker === `${pickerPrefix}-health` ? null : `${pickerPrefix}-health`);
                }}
                onKeyDown={(e) => {
                  if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePicker(activePicker === `${pickerPrefix}-health` ? null : `${pickerPrefix}-health`);
                  }
                }}
              >
                {getHealthIcon(project.health || "On track")}
                <span>{project.health || "On track"}</span>
              </div>
              {activePicker === `${pickerPrefix}-health` && (
                <HealthPicker
                  align="right"
                  value={project.health || "On track"}
                  onChange={(val) => updateProjectProperty("health", val)}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>
          </div>

          {/* Lead */}
          <div className="grid grid-cols-[90px_1fr] items-center text-text-muted">
            <span>Lead</span>
            <div className="relative">
              <div
                role={canManageProjects ? "button" : undefined}
                tabIndex={canManageProjects ? 0 : undefined}
                aria-label={canManageProjects ? "Change project lead" : undefined}
                className={`flex items-center gap-2 text-foreground p-1 -ml-1 rounded ${canManageProjects ? "cursor-pointer hover:bg-black/5 dark:hover:bg-white/5" : "cursor-default"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (canManageProjects) setActivePicker(activePicker === `${pickerPrefix}-lead` ? null : `${pickerPrefix}-lead`);
                }}
                onKeyDown={(e) => {
                  if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePicker(activePicker === `${pickerPrefix}-lead` ? null : `${pickerPrefix}-lead`);
                  }
                }}
              >
                {project.lead ? (
                  <>
                    <div
                      className={`w-4 h-4 rounded-full text-white flex items-center justify-center text-[9px] font-bold ${getAvatarColor(project.lead.name, project.lead.email)}`}
                    >
                      {project.lead.avatar_url ? (
                        <img
                          src={project.lead.avatar_url}
                          alt={project.lead.name}
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        getInitial(project.lead.name, project.lead.email)
                      )}
                    </div>
                    <span>{project.lead.name || project.lead.email.split("@")[0]}</span>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-center w-4 h-4 rounded-full border border-black/10 dark:border-white/[0.1] border-dashed text-zinc-400 dark:text-white/[0.3]">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    </div>
                    <span className="text-zinc-400 dark:text-[#85868a]">Unassigned</span>
                  </>
                )}
              </div>
              {activePicker === `${pickerPrefix}-lead` && (
                <LeadPicker
                  align="right"
                  value={project.lead}
                  currentLead={project.lead}
                  availableMembers={workspaceMembers.length > 0 ? workspaceMembers : (project.members || [])}
                  onChange={(val) => updateProjectProperty("lead", val)}
                  onClose={() => setActivePicker(null)}
                />
              )}
            </div>
          </div>

          {/* Members */}
          <div className="grid grid-cols-[90px_1fr] items-center text-text-muted">
            <span>Members</span>
            <div className="flex items-center gap-2">
              {project.members && project.members.length > 0 && (
                <MembersAvatarStack members={project.members} max={3} />
              )}
              <div
                className={`flex items-center gap-1.5 rounded p-1 ${project.members && project.members.length > 0 ? "" : "-ml-1"} text-zinc-400 dark:text-[#85868a] cursor-default`}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5c-2.2 0-4 1.8-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <line x1="20" y1="8" x2="20" y2="14" />
                  <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
                <span>{project.members && project.members.length > 0 ? "" : "Add members"}</span>
              </div>
            </div>
          </div>

          {/* Start date */}
          <div className="grid grid-cols-[90px_1fr] items-center text-text-muted">
            <span>Start date</span>
            <div className="relative">
              <div
                role={canManageProjects ? "button" : undefined}
                tabIndex={canManageProjects ? 0 : undefined}
                aria-label={canManageProjects ? "Set start date" : undefined}
                className={`flex items-center gap-2 text-foreground p-1 -ml-1 rounded ${canManageProjects ? "cursor-pointer hover:bg-black/5 dark:hover:bg-white/5" : "cursor-default"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (canManageProjects) setActivePicker(activePicker === `${pickerPrefix}-startDate` ? null : `${pickerPrefix}-startDate`);
                }}
                onKeyDown={(e) => {
                  if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePicker(activePicker === `${pickerPrefix}-startDate` ? null : `${pickerPrefix}-startDate`);
                  }
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="17 1 21 5 17 9" />
                  <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                  <polyline points="7 23 3 19 7 15" />
                  <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                </svg>
                <span>
                  {project.start_date
                    ? new Date(project.start_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                    : "Set start date"}
                </span>
              </div>
              {activePicker === `${pickerPrefix}-startDate` && (
                <DatePicker
                  align="right"
                  value={project.start_date}
                  onChange={(val) => updateProjectProperty("start_date", val)}
                  onClose={() => setActivePicker(null)}
                  placeholder="Start date"
                />
              )}
            </div>
          </div>

          {/* Target date */}
          <div className="grid grid-cols-[90px_1fr] items-center text-text-muted">
            <span>Target date</span>
            <div className="relative">
              <div
                role={canManageProjects ? "button" : undefined}
                tabIndex={canManageProjects ? 0 : undefined}
                aria-label={canManageProjects ? "Set target date" : undefined}
                className={`flex items-center gap-2 text-foreground p-1 -ml-1 rounded ${canManageProjects ? "cursor-pointer hover:bg-black/5 dark:hover:bg-white/5" : "cursor-default"}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (canManageProjects) setActivePicker(activePicker === `${pickerPrefix}-dueDate` ? null : `${pickerPrefix}-dueDate`);
                }}
                onKeyDown={(e) => {
                  if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    e.stopPropagation();
                    setActivePicker(activePicker === `${pickerPrefix}-dueDate` ? null : `${pickerPrefix}-dueDate`);
                  }
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="4" rx="2" ry="2" />
                  <line x1="16" x2="16" y1="2" y2="6" />
                  <line x1="8" x2="8" y1="2" y2="6" />
                  <line x1="3" x2="21" y1="10" y2="10" />
                </svg>
                <span>
                  {project.due_date
                    ? new Date(project.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                    : "Set target date"}
                </span>
              </div>
              {activePicker === `${pickerPrefix}-dueDate` && (
                <DatePicker
                  align="right"
                  value={project.due_date}
                  onChange={(val) => updateProjectProperty("due_date", val)}
                  onClose={() => setActivePicker(null)}
                  placeholder="Target date"
                />
              )}
            </div>
          </div>

          {/* Teams */}
          {project.teams && project.teams.length > 0 && (
            <div className="grid grid-cols-[90px_1fr] items-center text-text-muted">
              <span>Teams</span>
              <div className={`flex items-center gap-2 text-foreground p-1 -ml-1 rounded ${canManageProjects ? "cursor-pointer hover:bg-black/5 dark:hover:bg-white/5" : "cursor-default"}`}>
                <div className="w-4 h-4 rounded-[3px] bg-[#e95454]/10 text-[#e95454] flex items-center justify-center font-bold text-[9px]">
                  {project.teams[0].charAt(0).toUpperCase()}
                </div>
                <span>{project.teams[0]}</span>
                {project.teams.length > 1 && (
                  <span className="text-text-muted text-[12px]">+{project.teams.length - 1}</span>
                )}
              </div>
            </div>
          )}

          {/* Labels (working inline editor — Slack removed) */}
          <div className="grid grid-cols-[90px_1fr] items-start text-text-muted">
            <span className="pt-1">Labels</span>
            <div className="flex flex-col gap-1.5 min-w-0">
              {Array.isArray(project.labels) && project.labels.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {project.labels.map((lbl) => (
                    <span
                      key={lbl}
                      className="inline-flex items-center gap-1 rounded-md border border-border-button-default bg-background-secondary-default px-2 py-0.5 text-[11.5px] font-medium text-text-primary max-w-full"
                    >
                      <span className="truncate">{lbl}</span>
                      {canManageProjects && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLabel(lbl)}
                          className="text-foreground-icon-tertiary hover:text-rose-500 cursor-pointer shrink-0"
                          aria-label={`Remove label ${lbl}`}
                        >
                          <X size={11} />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
              {canManageProjects ? (
                isAddingLabel ? (
                  <form onSubmit={handleAddLabel} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      autoFocus
                      value={labelDraft}
                      onChange={(e) => setLabelDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          setIsAddingLabel(false);
                          setLabelDraft("");
                        }
                      }}
                      placeholder="Label name..."
                      aria-label="Label name"
                      className="h-7 min-w-0 flex-1 rounded-lg border border-border-button-default bg-background-secondary-default px-2 text-caption-1-medium text-text-primary outline-none focus:border-accent-500"
                    />
                    <button
                      type="submit"
                      className="h-7 px-2 rounded-lg bg-accent-500 hover:bg-accent-600 text-white text-caption-1-semibold cursor-pointer shrink-0"
                    >
                      Add
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAddingLabel(true)}
                    className="flex items-center gap-2 transition-colors rounded-md -ml-1 px-1 py-1 text-text-secondary hover:text-text-primary hover:bg-dropdown-item-hover-background cursor-pointer w-fit"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                      <line x1="7" y1="7" x2="7.01" y2="7" />
                    </svg>
                    <span>Add label</span>
                  </button>
                )
              ) : (
                (!Array.isArray(project.labels) || project.labels.length === 0) && (
                  <span className="text-text-tertiary py-1">None</span>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      <hr className="border-black/[0.08] dark:border-white/[0.06]" />

      {/* Milestones section */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div
            role="button"
            tabIndex={0}
            onClick={() => handleTabChange("Milestones")}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleTabChange("Milestones");
              }
            }}
            className="flex items-center gap-1.5 text-[13px] font-semibold text-text-primary hover:opacity-80 cursor-pointer"
          >
            <span>Milestones</span>
            <ChevronRight size={13} className="text-foreground-icon-tertiary" />
          </div>
          {canManageProjects && (
            <button
              type="button"
              onClick={() => {
                if (isMobile) setIsMobileSidebarOpen(false);
                if (activeTab !== "Overview" && activeTab !== "Milestones") {
                  handleTabChange("Milestones");
                }
                setIsAddingMilestone(true);
              }}
              className="text-foreground-icon-secondary hover:text-text-primary p-1 rounded-md hover:bg-dropdown-item-hover-background transition-colors cursor-pointer"
              title="Add milestone"
              aria-label="Add milestone"
            >
              <Plus size={14} />
            </button>
          )}
        </div>
        {project.milestones && project.milestones.length > 0 ? (
          <div className="flex flex-col gap-2">
            {project.milestones.map((ms, idx) => {
              const isDone = ms.status === "Completed";
              return (
                <div
                  key={ms.id || idx}
                  className={
                    isMobile
                      ? "flex items-center justify-between p-2.5 rounded-lg bg-background-secondary-default/50 border border-separator-border text-[13px]"
                      : "flex items-start justify-between gap-2 text-[13px] text-text-primary"
                  }
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <Diamond
                      size={13}
                      className={cx(
                        "shrink-0 mt-0.5",
                        isDone ? "text-emerald-500 fill-emerald-500/20" : "text-amber-500",
                      )}
                    />
                    <span className={cx("font-medium leading-snug", isDone && "line-through text-text-tertiary")}>
                      {ms.name || ms.title}
                    </span>
                  </div>
                  {ms.due_date && (
                    <span className="text-[11px] text-text-tertiary tabular-nums shrink-0">
                      {new Date(ms.due_date).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-[12px] text-text-tertiary leading-relaxed">
            Add milestones to organize work within your project and break it into more granular stages.
          </p>
        )}
      </div>

      <hr className="border-separator-border" />

      {/* Activity Card (matching Image 3 reference) */}
      <div className="rounded-xl border border-separator-border bg-background-secondary-default/40 p-3 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              if (isMobile) setIsMobileSidebarOpen(false);
              handleTabChange("Activity");
            }}
            className="flex items-center gap-1 text-[13px] font-semibold text-text-primary hover:opacity-80 cursor-pointer"
          >
            <span>Activity</span>
            <ChevronDown size={13} className="text-foreground-icon-tertiary" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (isMobile) setIsMobileSidebarOpen(false);
              handleTabChange("Activity");
            }}
            className="text-[11.5px] font-medium text-text-tertiary hover:text-text-primary transition-colors cursor-pointer"
          >
            See all
          </button>
        </div>

        <div className="flex flex-col gap-2.5 text-[12px]">
          {recentUpdates.map((upd) => {
            const dotColor =
              upd.kind === "comment"
                ? "bg-accent-500"
                : upd.health === "On Track"
                  ? "bg-emerald-500"
                  : upd.health === "At Risk"
                    ? "bg-amber-500"
                    : "bg-rose-500";
            return (
              <button
                key={upd.id}
                type="button"
                onClick={() => {
                  if (isMobile) setIsMobileSidebarOpen(false);
                  handleTabChange("Activity");
                }}
                className="flex items-start gap-2.5 text-left hover:opacity-85 transition-opacity cursor-pointer"
              >
                <span className={cx("mt-0.5 size-4 rounded-full flex items-center justify-center shrink-0", dotColor)}>
                  <span className="size-1.5 rounded-full bg-white" />
                </span>
                <span className="text-text-tertiary leading-snug min-w-0">
                  <strong className="font-medium text-text-primary">
                    {upd.author_name || "Team member"}
                  </strong>{" "}
                  {upd.kind === "comment" ? "commented" : "posted an update"} ·{" "}
                  <span className="tabular-nums">{formatRelativeTime(upd.created_at)}</span>
                </span>
              </button>
            );
          })}

          <div className="flex items-start gap-2.5">
            <ProjectIconBadge
              icon={project.icon}
              color={project.icon_color}
              size="sm"
            />
            <span className="text-text-tertiary leading-snug min-w-0">
              <strong className="font-medium text-text-primary">
                {project.creator?.name || project.lead?.name || "Owner"}
              </strong>{" "}
              created the project ·{" "}
              <span className="tabular-nums">
                {project.created_at
                  ? new Date(project.created_at).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })
                  : "Recently"}
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
    );
  };

  return (
    <div className="w-full h-full flex flex-col gap-3 bg-background-full p-2 sm:p-3 text-text-primary overflow-hidden min-h-0">
      {/* 1. Top Breadcrumb & Action Bar (BoardUI) */}
      <div className="h-12 shrink-0 flex items-center justify-between px-3 sm:px-4 rounded-2xl bg-background-secondary-default border border-border-button-default/60 z-20">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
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
              <BreadcrumbItem key="projects" className="shrink-0">
                <BreadcrumbLink
                  render={(props) => (
                    <Link to="/projects" {...props}>
                      Projects
                    </Link>
                  )}
                />
              </BreadcrumbItem>

              <BreadcrumbItem
                key={`project-${project.id}`}
                className={cx("min-w-0", activeTab !== "Overview" && "hidden sm:inline-flex")}
              >
                <BreadcrumbSeparator />
                {activeTab === "Overview" ? (
                  <BreadcrumbPage className="font-semibold inline-flex items-center gap-1.5">
                    <ProjectIconBadge
                      icon={project.icon}
                      color={project.icon_color}
                      size="sm"
                    />
                    <span className="truncate max-w-[140px] sm:max-w-[260px] md:max-w-md text-text-primary">
                      {project.name}
                    </span>
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink
                    render={(props) => (
                      <button
                        type="button"
                        onClick={() => handleTabChange("Overview")}
                        {...props}
                        className={cx(props.className, "inline-flex items-center gap-1.5")}
                      >
                        <ProjectIconBadge
                          icon={project.icon}
                          color={project.icon_color}
                          size="sm"
                        />
                        <span className="truncate max-w-[120px] sm:max-w-[220px] md:max-w-xs">
                          {project.name}
                        </span>
                      </button>
                    )}
                  />
                )}
              </BreadcrumbItem>

              {activeTab !== "Overview" && (
                <BreadcrumbItem key={`project-tab-${activeTab}`}>
                  <BreadcrumbSeparator />
                  <BreadcrumbPage className="shrink-0 font-semibold text-text-primary">
                    {activeTab}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              )}
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Right Action Icons */}
        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 text-foreground-icon-secondary">
          <button
            type="button"
            onClick={() => setIsStarred(!isStarred)}
            className="size-8 rounded-lg hover:text-amber-500 hover:bg-dropdown-item-hover-background flex items-center justify-center transition-colors cursor-pointer"
            title={isStarred ? "Remove from favorites" : "Add to favorites"}
          >
            <Star
              size={14}
              className={isStarred ? "fill-amber-500 text-amber-500" : ""}
            />
          </button>

          <button
            type="button"
            onClick={async () => {
              const success = await copyTextToClipboard(window.location.href);
              if (success) {
                setIsCopied(true);
                setTimeout(() => setIsCopied(false), 2000);
              }
            }}
            className="size-8 rounded-lg hover:text-text-primary hover:bg-dropdown-item-hover-background flex items-center justify-center transition-colors cursor-pointer"
            title={isCopied ? "Link copied!" : "Copy link"}
          >
            {isCopied ? (
              <Check size={14} className="text-emerald-500" />
            ) : (
              <Link2 size={14} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsSubscribed(!isSubscribed)}
            className="size-8 rounded-lg hover:text-text-primary hover:bg-dropdown-item-hover-background flex items-center justify-center transition-colors cursor-pointer"
            title={isSubscribed ? "Subscribed to updates" : "Subscribe"}
          >
            <Bell
              size={14}
              className={isSubscribed ? "text-accent-500" : ""}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              if (typeof window !== "undefined" && window.innerWidth >= 1024) {
                setIsSidebarOpen((prev) => !prev);
              } else {
                setIsMobileSidebarOpen((prev) => !prev);
              }
            }}
            className={cx(
              "size-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer",
              (typeof window !== "undefined" && window.innerWidth >= 1024 ? isSidebarOpen : isMobileSidebarOpen)
                ? "bg-dropdown-item-hover-background text-text-primary"
                : "text-foreground-icon-secondary hover:text-text-primary hover:bg-dropdown-item-hover-background",
            )}
            title="Toggle properties panel"
          >
            <PanelRight size={15} />
          </button>
        </div>
      </div>

      {/* 2. Framed BoardUI Split-Cards */}
      <div className="flex-1 flex gap-3 overflow-hidden min-h-0">
        {/* Left Main Card */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 rounded-2xl bg-background-secondary-default p-2 gap-2">
          {/* BoardUI SegmentedControl Tab Bar */}
          <div className="flex items-center justify-between gap-2 px-1 shrink-0 overflow-x-auto no-scrollbar max-w-full">
            <SegmentedControl
              aria-label="Project sections"
              selectedKeys={[activeTab]}
              onSelectionChange={(keys) => {
                const next = Array.from(keys)[0];
                if (next) handleTabChange(String(next));
              }}
              className="w-fit shrink-0"
            >
              <SegmentedControlItem id="Overview" className="text-caption-1-medium">
                Overview
              </SegmentedControlItem>
              <SegmentedControlItem id="Activity" className="gap-1.5 text-caption-1-medium">
                <span>Activity</span>
                {Array.isArray(project?.updates) && project.updates.length > 0 && (
                  <Counter className="min-w-[18px] px-1 tabular-nums">
                    {project.updates.length}
                  </Counter>
                )}
              </SegmentedControlItem>
              <SegmentedControlItem id="Issues" className="gap-1.5 text-caption-1-medium">
                <span>Issues</span>
                <Counter className="min-w-[18px] px-1 tabular-nums">
                  {tasks.length}
                </Counter>
              </SegmentedControlItem>
              <SegmentedControlItem id="Milestones" className="gap-1.5 text-caption-1-medium">
                <span>Milestones</span>
                <Counter className="min-w-[18px] px-1 tabular-nums">
                  {project?.milestones?.length || 0}
                </Counter>
              </SegmentedControlItem>
            </SegmentedControl>
          </div>

          {/* Inner Content Card */}
          <div
            className={cx(
              "flex-1 min-w-0 min-h-0 flex flex-col rounded-2lg bg-background-inner-default shadow-card",
              deferredTab === "Issues"
                ? "overflow-hidden p-4 sm:p-5"
                : "overflow-y-auto custom-scrollbar p-5 sm:p-7",
            )}
          >
          {deferredTab === "Overview" && (
            <div className="w-full max-w-5xl">
              {organization && !canManageProjects && (
                <RoleAccessNotice
                  role={workspaceRole}
                  variant="banner"
                  className="mb-5"
                />
              )}

              {/* Project Icon Badge (clickable icon & color picker) */}
              <div className="mb-4">
                {canManageProjects ? (
                  <ProjectIconPicker
                    icon={project.icon}
                    color={project.icon_color}
                    onChange={async ({ icon: nextIcon, icon_color: nextColor }) => {
                      const prevProject = { ...project };
                      setProject((prev) => ({
                        ...prev,
                        icon: nextIcon,
                        icon_color: nextColor,
                      }));
                      try {
                        await api.put(`/projects/${id}`, {
                          icon: nextIcon,
                          icon_color: nextColor,
                        });
                        dataStore.upsertProject?.({
                          ...prevProject,
                          icon: nextIcon,
                          icon_color: nextColor,
                        });
                      } catch (err) {
                        toast.error(err?.message || "Failed to update project icon");
                        setProject(prevProject);
                      }
                    }}
                  >
                    <ProjectIconBadge
                      icon={project.icon}
                      color={project.icon_color}
                      size="lg"
                      tile
                    />
                  </ProjectIconPicker>
                ) : (
                  <ProjectIconBadge
                    icon={project.icon}
                    color={project.icon_color}
                    size="lg"
                    tile
                  />
                )}
              </div>

              {/* Title & Short Summary (inline-editable, persisted to Postgres) */}
              {canManageProjects ? (
                <div className="flex flex-col gap-1.5 mb-6">
                  <textarea
                    ref={(el) => {
                      if (el) {
                        el.style.height = "auto";
                        el.style.height = `${el.scrollHeight}px`;
                      }
                    }}
                    rows={1}
                    value={titleDraft}
                    onChange={(e) => {
                      setTitleDraft(e.target.value);
                      e.currentTarget.style.height = "auto";
                      e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.blur();
                      } else if (e.key === "Escape") {
                        setTitleDraft(project.name || "");
                        e.currentTarget.blur();
                      }
                    }}
                    onBlur={() => {
                      const trimmed = titleDraft.trim();
                      if (!trimmed) {
                        setTitleDraft(project.name || "");
                        return;
                      }
                      if (trimmed !== project.name) {
                        updateProjectProperty("name", trimmed);
                      }
                    }}
                    placeholder="Project name"
                    aria-label="Project name"
                    className="w-full bg-transparent border-none text-xl sm:text-2xl font-bold text-text-primary tracking-tight leading-snug placeholder:text-text-placeholder focus:outline-none p-0 resize-none overflow-hidden rounded-md hover:bg-background-secondary-default/40 focus:bg-transparent transition-colors"
                  />
                  <textarea
                    ref={(el) => {
                      if (el) {
                        el.style.height = "auto";
                        el.style.height = `${el.scrollHeight}px`;
                      }
                    }}
                    rows={1}
                    value={summaryDraft}
                    onChange={(e) => {
                      setSummaryDraft(e.target.value);
                      e.currentTarget.style.height = "auto";
                      e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        e.currentTarget.blur();
                      } else if (e.key === "Escape") {
                        setSummaryDraft(project.short_summary || "");
                        e.currentTarget.blur();
                      }
                    }}
                    onBlur={() => {
                      const trimmed = summaryDraft.trim();
                      if (trimmed !== (project.short_summary || "")) {
                        updateProjectProperty("short_summary", trimmed || null);
                      }
                    }}
                    placeholder="Add a short summary..."
                    aria-label="Project short summary"
                    className="w-full bg-transparent border-none text-[13.5px] leading-relaxed text-text-secondary placeholder:text-text-placeholder focus:outline-none p-0 resize-none overflow-hidden rounded-md hover:bg-background-secondary-default/40 focus:bg-transparent transition-colors"
                  />
                </div>
              ) : (
                <>
                  <h1 className="text-xl sm:text-2xl font-bold text-text-primary mb-2 tracking-tight">
                    {project.name}
                  </h1>
                  <p className="text-text-secondary text-[13.5px] leading-relaxed mb-6">
                    {project.short_summary || "No summary provided."}
                  </p>
                </>
              )}

              {/* AI Project Health & Risk Intelligence Card */}
              {canUseAIReadOnly && <ProjectHealthCard projectId={id} />}

              {/* Properties Section: Horizontal Chips */}
              <div className="mb-6">
                <div className="text-[12px] font-medium text-text-muted mb-2.5">
                  Properties
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {/* Status Chip */}
                  <div className="relative">
                    <div
                      role={canManageProjects ? "button" : undefined}
                      tabIndex={canManageProjects ? 0 : undefined}
                      aria-label={canManageProjects ? "Change project status" : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (canManageProjects)
                          setActivePicker(activePicker === "chip-status" ? null : "chip-status");
                      }}
                      onKeyDown={(e) => {
                        if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          e.stopPropagation();
                          setActivePicker(activePicker === "chip-status" ? null : "chip-status");
                        }
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/[0.03] hover:bg-black/[0.06] border border-black/[0.08] text-zinc-900 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.06] dark:text-white transition-colors ${
                        canManageProjects ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      {getStatusIcon(normalizeProjectStatus(project.status))}
                      <span>{normalizeProjectStatus(project.status)}</span>
                    </div>
                    {activePicker === "chip-status" && (
                      <StatusPicker
                        align="left"
                        value={normalizeProjectStatus(project.status)}
                        options={PROJECT_STATUS_OPTIONS}
                        onChange={(val) => updateProjectProperty("status", val)}
                        onClose={() => setActivePicker(null)}
                      />
                    )}
                  </div>

                  {/* Priority Chip */}
                  <div className="relative">
                    <div
                      role={canManageProjects ? "button" : undefined}
                      tabIndex={canManageProjects ? 0 : undefined}
                      aria-label={canManageProjects ? "Change project priority" : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (canManageProjects)
                          setActivePicker(activePicker === "chip-priority" ? null : "chip-priority");
                      }}
                      onKeyDown={(e) => {
                        if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          e.stopPropagation();
                          setActivePicker(activePicker === "chip-priority" ? null : "chip-priority");
                        }
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/[0.03] hover:bg-black/[0.06] border border-black/[0.08] text-zinc-900 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.06] dark:text-white transition-colors ${
                        canManageProjects ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      {getPriorityIcon(project.priority || "No priority")}
                      <span>{project.priority || "No priority"}</span>
                    </div>
                    {activePicker === "chip-priority" && (
                      <PriorityPicker
                        align="left"
                        value={project.priority}
                        onChange={(val) => updateProjectProperty("priority", val)}
                        onClose={() => setActivePicker(null)}
                      />
                    )}
                  </div>

                  {/* Lead Chip */}
                  <div className="relative">
                    <div
                      role={canManageProjects ? "button" : undefined}
                      tabIndex={canManageProjects ? 0 : undefined}
                      aria-label={canManageProjects ? "Change project lead" : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (canManageProjects)
                          setActivePicker(activePicker === "chip-lead" ? null : "chip-lead");
                      }}
                      onKeyDown={(e) => {
                        if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          e.stopPropagation();
                          setActivePicker(activePicker === "chip-lead" ? null : "chip-lead");
                        }
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/[0.03] hover:bg-black/[0.06] border border-black/[0.08] text-zinc-900 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.06] dark:text-white transition-colors ${
                        canManageProjects ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      {project.lead ? (
                        <>
                          <div
                            className={`w-3.5 h-3.5 rounded-full text-white flex items-center justify-center text-[8px] font-bold ${getAvatarColor(
                              project.lead.name,
                              project.lead.email,
                            )}`}
                          >
                            {project.lead.avatar_url ? (
                              <img
                                src={project.lead.avatar_url}
                                alt={project.lead.name}
                                className="w-full h-full rounded-full object-cover"
                              />
                            ) : (
                              getInitial(project.lead.name, project.lead.email)
                            )}
                          </div>
                          <span>
                            {project.lead.name || project.lead.email.split("@")[0]}
                          </span>
                        </>
                      ) : (
                        <span className="text-text-muted">No lead</span>
                      )}
                    </div>
                    {activePicker === "chip-lead" && (
                      <LeadPicker
                        align="left"
                        value={project.lead}
                        currentLead={project.lead}
                        availableMembers={workspaceMembers.length > 0 ? workspaceMembers : (project.members || [])}
                        onChange={(val) => updateProjectProperty("lead", val)}
                        onClose={() => setActivePicker(null)}
                      />
                    )}
                  </div>

                  {/* Dates Chip */}
                  <div className="relative">
                    <div
                      role={canManageProjects ? "button" : undefined}
                      tabIndex={canManageProjects ? 0 : undefined}
                      aria-label={canManageProjects ? "Set target date" : undefined}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (canManageProjects)
                          setActivePicker(activePicker === "chip-dueDate" ? null : "chip-dueDate");
                      }}
                      onKeyDown={(e) => {
                        if (canManageProjects && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          e.stopPropagation();
                          setActivePicker(activePicker === "chip-dueDate" ? null : "chip-dueDate");
                        }
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/[0.03] hover:bg-black/[0.06] border border-black/[0.08] text-zinc-900 dark:bg-white/[0.04] dark:hover:bg-white/[0.08] dark:border-white/[0.06] dark:text-white transition-colors ${
                        canManageProjects ? "cursor-pointer" : "cursor-default"
                      }`}
                    >
                      <Calendar size={12} className="text-text-muted" />
                      <span>{formatProjectDates(project.start_date, project.due_date)}</span>
                    </div>
                    {activePicker === "chip-dueDate" && (
                      <DatePicker
                        align="left"
                        value={project.due_date}
                        onChange={(val) => updateProjectProperty("due_date", val)}
                        onClose={() => setActivePicker(null)}
                        placeholder="Target date"
                      />
                    )}
                  </div>

                  {/* Team Chip */}
                  {project.teams && project.teams.length > 0 && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/[0.03] border border-black/[0.08] text-zinc-900 dark:bg-white/[0.04] dark:border-white/[0.06] dark:text-white">
                      <div className="w-3.5 h-3.5 rounded-[3px] bg-[#e95454]/10 text-[#e95454] flex items-center justify-center font-bold text-[8px]">
                        {project.teams[0].charAt(0).toUpperCase()}
                      </div>
                      <span>{project.teams[0]}</span>
                    </div>
                  )}

                  {/* More Properties ActionMenu (replaces broken desktop button) */}
                  <ActionMenu
                    trigger={
                      <button
                        type="button"
                        aria-label="More project actions"
                        title="More actions"
                        className="w-7 h-[26px] rounded-md bg-background-secondary-default hover:bg-dropdown-item-hover-background border border-border-button-default text-foreground-icon-secondary hover:text-text-primary flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <MoreHorizontal size={13} />
                      </button>
                    }
                  >
                    <ActionMenuItem
                      onClick={() => {
                        if (typeof window !== "undefined" && window.innerWidth >= 1024) {
                          setIsSidebarOpen((prev) => !prev);
                        } else {
                          setIsMobileSidebarOpen(true);
                        }
                      }}
                    >
                      <PanelRight size={14} className="text-foreground-icon-secondary shrink-0" />
                      <span>Toggle properties panel</span>
                    </ActionMenuItem>
                    <ActionMenuItem
                      onClick={async () => {
                        const ok = await copyTextToClipboard(window.location.href);
                        if (ok) toast.info("Project link copied");
                      }}
                    >
                      <Link2 size={14} className="text-foreground-icon-secondary shrink-0" />
                      <span>Copy project link</span>
                    </ActionMenuItem>
                    {canManageProjects && (
                      <>
                        <ActionMenuSeparator />
                        <ActionMenuItem
                          onClick={() => {
                            setUpdateMode("update");
                            if (project?.health) setUpdateHealth(project.health);
                            handleTabChange("Activity");
                          }}
                        >
                          <SquarePen size={14} className="text-foreground-icon-secondary shrink-0" />
                          <span>Write project update</span>
                        </ActionMenuItem>
                        <ActionMenuItem onClick={() => setIsAddingMilestone(true)}>
                          <Diamond size={14} className="text-foreground-icon-secondary shrink-0" />
                          <span>Add milestone</span>
                        </ActionMenuItem>
                        <ActionMenuItem onClick={() => setIsAddingResource(true)}>
                          <Upload size={14} className="text-foreground-icon-secondary shrink-0" />
                          <span>Add resource or file</span>
                        </ActionMenuItem>
                      </>
                    )}
                  </ActionMenu>
                </div>
              </div>

              {/* Resources Section (working links/docs persisted to Postgres) */}
              <div className="mb-6">
                <div className="text-caption-1-semibold text-text-tertiary mb-2">
                  Resources
                </div>
                {Array.isArray(project.resources) && project.resources.length > 0 && (
                  <div className="flex flex-col gap-1 mb-2">
                    {project.resources.map((resItem, idx) => {
                      const resKey = resItem.id || String(idx);
                      const isFile = resItem.kind === "file" || String(resItem.url || "").startsWith("data:");
                      const metaLabel = isFile
                        ? formatFileSize(resItem.size_bytes)
                        : (() => {
                            try {
                              return new URL(resItem.url).hostname.replace(/^www\./, "");
                            } catch {
                              return "";
                            }
                          })();
                      return (
                        <div
                          key={resKey}
                          className="group flex items-center justify-between gap-2 py-1.5 px-2 -mx-2 rounded-lg hover:bg-dropdown-item-hover-background transition-colors"
                        >
                          <a
                            href={resItem.url}
                            target={isFile && String(resItem.url || "").startsWith("data:") ? undefined : "_blank"}
                            rel="noopener noreferrer"
                            download={isFile ? resItem.title : undefined}
                            className="flex items-center gap-2 min-w-0 flex-1 text-body-2-medium text-text-primary hover:text-accent-500 transition-colors"
                          >
                            {isFile ? (
                              <FileText size={13.5} className="text-foreground-icon-secondary shrink-0" />
                            ) : (
                              <Link2 size={13.5} className="text-foreground-icon-tertiary shrink-0" />
                            )}
                            <span className="truncate">{resItem.title}</span>
                            {metaLabel && (
                              <span className="text-[11px] text-text-tertiary truncate hidden sm:inline shrink-0 tabular-nums">
                                {metaLabel}
                              </span>
                            )}
                          </a>
                          {canManageProjects && (
                            <button
                              type="button"
                              onClick={() => handleRemoveResource(resKey)}
                              className="opacity-0 group-hover:opacity-100 p-1 rounded text-foreground-icon-tertiary hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition-opacity shrink-0"
                              title="Remove resource"
                              aria-label={`Remove ${resItem.title}`}
                            >
                              <X size={12} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {canManageProjects && (
                  isAddingResource ? (
                    <div className="flex flex-col gap-2.5 py-1.5">
                      <SegmentedControl
                        aria-label="Resource type"
                        selectedKeys={[resourceMode]}
                        onSelectionChange={(keys) => {
                          const next = Array.from(keys)[0];
                          if (next) setResourceMode(String(next));
                        }}
                        className="w-fit"
                      >
                        <SegmentedControlItem id="link" className="text-caption-1-medium gap-1.5">
                          <Link2 size={12} />
                          <span>Link</span>
                        </SegmentedControlItem>
                        <SegmentedControlItem id="file" className="text-caption-1-medium gap-1.5">
                          <Upload size={12} />
                          <span>Upload file</span>
                        </SegmentedControlItem>
                      </SegmentedControl>

                      {resourceMode === "link" ? (
                        <form
                          onSubmit={handleAddResource}
                          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={resourceTitle}
                            onChange={(e) => setResourceTitle(e.target.value)}
                            placeholder="Title (e.g. Design spec)"
                            aria-label="Resource title"
                            className="h-8 flex-1 min-w-0 rounded-lg border border-border-button-default bg-background-secondary-default px-2.5 text-caption-1-medium text-text-primary outline-none focus:border-accent-500"
                          />
                          <input
                            type="text"
                            value={resourceUrl}
                            onChange={(e) => setResourceUrl(e.target.value)}
                            placeholder="https://..."
                            aria-label="Resource URL"
                            className="h-8 flex-[1.4] min-w-0 rounded-lg border border-border-button-default bg-background-secondary-default px-2.5 text-caption-1-medium text-text-primary outline-none focus:border-accent-500"
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setIsAddingResource(false);
                                setResourceTitle("");
                                setResourceUrl("");
                              }}
                              className="h-8 px-2.5 rounded-lg text-caption-1-medium text-text-secondary hover:bg-dropdown-item-hover-background cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={!resourceTitle.trim() || !resourceUrl.trim()}
                              className="h-8 px-3 rounded-lg bg-accent-500 hover:bg-accent-600 text-white text-caption-1-semibold disabled:opacity-40 cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <label
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault();
                              const file = e.dataTransfer.files?.[0];
                              if (file) handleUploadResourceFile(file);
                            }}
                            className="flex-1 flex items-center gap-2.5 rounded-lg border border-dashed border-border-button-default bg-background-secondary-default/40 hover:bg-dropdown-item-hover-background px-3 py-2.5 cursor-pointer transition-colors"
                          >
                            <Upload size={14} className="text-foreground-icon-secondary shrink-0" />
                            <span className="text-caption-1-medium text-text-secondary truncate">
                              {isUploadingResource
                                ? "Uploading file..."
                                : "Choose or drop PDF, MD, TXT, CSV, JSON, image, DOCX, XLSX (max 5MB)"}
                            </span>
                            <input
                              type="file"
                              disabled={isUploadingResource}
                              accept=".pdf,.md,.markdown,.txt,.csv,.json,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleUploadResourceFile(file);
                                e.target.value = "";
                              }}
                              className="sr-only"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setIsAddingResource(false);
                              setResourceMode("link");
                            }}
                            className="h-8 px-2.5 rounded-lg text-caption-1-medium text-text-secondary hover:bg-dropdown-item-hover-background cursor-pointer shrink-0 self-end sm:self-center"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsAddingResource(true)}
                      className="text-body-2-medium text-text-secondary hover:text-text-primary flex items-center gap-1.5 py-1 transition-colors cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Add document or link...</span>
                    </button>
                  )
                )}

                {!canManageProjects && (!Array.isArray(project.resources) || project.resources.length === 0) && (
                  <p className="text-caption-1-medium text-text-tertiary">No resources linked yet.</p>
                )}
              </div>

              {/* Latest Update Card (Images 1 & 2) — replaces "Write first project update" once posted */}
              {(() => {
                const updatesList = Array.isArray(project.updates) ? project.updates : [];
                const latestUpdate = updatesList.find((u) => u.kind === "update") || updatesList[0] || null;
                const commentCount = updatesList.filter((u) => u.kind === "comment").length;

                if (!latestUpdate) {
                  return canManageProjects ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUpdateMode("update");
                        if (project?.health) setUpdateHealth(project.health);
                        handleTabChange("Activity");
                      }}
                      className="inline-flex items-center gap-2 py-1.5 mb-6 text-body-2-medium text-text-secondary hover:text-text-primary transition-colors cursor-pointer group"
                    >
                      <SquarePen
                        size={14}
                        className="text-foreground-icon-tertiary group-hover:text-text-primary transition-colors"
                      />
                      <span>Write first project update</span>
                    </button>
                  ) : null;
                }

                const healthLabel = latestUpdate.health || project.health || "On Track";
                const healthColor =
                  healthLabel === "On Track"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : healthLabel === "At Risk"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-rose-500";
                const healthDot =
                  healthLabel === "On Track"
                    ? "bg-emerald-500"
                    : healthLabel === "At Risk"
                      ? "bg-amber-500"
                      : "bg-rose-500";

                return (
                  <div className="mb-7 rounded-2xl border border-separator-border bg-background-secondary-default/40 p-4 flex flex-col gap-3">
                    {/* Header */}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleTabChange("Activity")}
                        className="inline-flex items-center gap-1 text-caption-1-semibold text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                      >
                        <span>Latest update</span>
                        <ChevronDown size={13} className="text-foreground-icon-tertiary" />
                      </button>

                      {canManageProjects && (
                        <button
                          type="button"
                          onClick={() => {
                            setUpdateMode("update");
                            if (project?.health) setUpdateHealth(project.health);
                            handleTabChange("Activity");
                          }}
                          className="inline-flex items-center gap-1.5 text-caption-1-medium text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
                        >
                          <SquarePen size={13} />
                          <span>Update</span>
                        </button>
                      )}
                    </div>

                    {/* Inner Update Surface */}
                    <div className="rounded-xl bg-background-inner-default border border-separator-border/70 p-3.5 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-wrap">
                          {latestUpdate.kind === "update" && (
                            <span className={cx("inline-flex items-center gap-1.5 text-[12px] font-semibold shrink-0", healthColor)}>
                              <span className={cx("size-2 rounded-full", healthDot)} />
                              <span>{healthLabel}</span>
                            </span>
                          )}
                          <div className="flex items-center gap-1.5 min-w-0">
                            {latestUpdate.author_avatar ? (
                              <img
                                src={latestUpdate.author_avatar}
                                alt={latestUpdate.author_name || "Author"}
                                className="size-4 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <span
                                className={cx(
                                  "size-4 rounded-full flex items-center justify-center text-[9px] font-semibold text-white shrink-0",
                                  getAvatarColor(latestUpdate.author_name || "U"),
                                )}
                              >
                                {(latestUpdate.author_name || "U").charAt(0).toUpperCase()}
                              </span>
                            )}
                            <span className="text-[12.5px] font-medium text-text-primary truncate">
                              {latestUpdate.author_name || "Team member"}
                            </span>
                            <span className="text-[12px] text-text-tertiary tabular-nums shrink-0">
                              {formatRelativeTime(latestUpdate.created_at)}
                            </span>
                          </div>
                        </div>

                        <ActionMenu
                          trigger={
                            <button
                              type="button"
                              aria-label="Update options"
                              className="size-6 flex items-center justify-center rounded-md text-foreground-icon-tertiary hover:text-text-primary hover:bg-dropdown-item-hover-background cursor-pointer shrink-0"
                            >
                              <MoreHorizontal size={13} />
                            </button>
                          }
                        >
                          <ActionMenuItem onClick={() => handleTabChange("Activity")}>
                            <MessageSquare size={13} className="text-foreground-icon-secondary shrink-0" />
                            <span>View all activity</span>
                          </ActionMenuItem>
                          {canManageProjects && (
                            <>
                              <ActionMenuSeparator />
                              <ActionMenuItem
                                destructive
                                onClick={() => handleDeleteProjectUpdate(latestUpdate.id)}
                              >
                                <Trash2 size={13} className="shrink-0" />
                                <span>Delete update</span>
                              </ActionMenuItem>
                            </>
                          )}
                        </ActionMenu>
                      </div>

                      <p className="text-body-2-regular text-text-primary whitespace-pre-wrap leading-relaxed">
                        {latestUpdate.body}
                      </p>

                      {latestUpdate.kind === "update" && (
                        <div className="grid grid-cols-[90px_1fr] gap-y-1.5 border-l-2 border-separator-border pl-3 py-0.5 text-[12px]">
                          <span className="text-text-tertiary">Priority</span>
                          <span className="inline-flex items-center gap-1.5 text-text-primary">
                            {getPriorityIcon(project.priority || "No priority")}
                            <span>{project.priority || "No priority"}</span>
                          </span>
                          <span className="text-text-tertiary">Lead</span>
                          <span className="text-text-primary">
                            {project.lead?.name || "Unassigned"}
                          </span>
                          <span className="text-text-tertiary">Target date</span>
                          <span className="text-text-primary tabular-nums">
                            {project.due_date
                              ? new Date(project.due_date).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })
                              : "Not set"}
                          </span>
                          <span className="text-text-tertiary">Start date</span>
                          <span className="text-text-primary tabular-nums">
                            {project.start_date
                              ? new Date(project.start_date).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })
                              : "Not set"}
                          </span>
                        </div>
                      )}

                      {/* Footer action row (Image 1/2 inline comment toggle) */}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setIsInlineCommentOpen((prev) => !prev)}
                          className={cx(
                            "inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] font-medium transition-colors cursor-pointer",
                            isInlineCommentOpen
                              ? "bg-dropdown-item-hover-background text-text-primary"
                              : "text-text-tertiary hover:text-text-primary hover:bg-dropdown-item-hover-background",
                          )}
                          title="Leave a comment"
                        >
                          <MessageSquare size={13} />
                          {commentCount > 0 && <span className="tabular-nums">{commentCount}</span>}
                        </button>
                      </div>

                      {isInlineCommentOpen && canManageProjects && (
                        <form
                          onSubmit={handlePostInlineComment}
                          className="flex items-center gap-2 rounded-xl border border-border-button-default bg-background-secondary-default/50 px-3 py-2 focus-within:border-accent-500/60 transition-colors"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={inlineCommentBody}
                            onChange={(e) => setInlineCommentBody(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") {
                                setIsInlineCommentOpen(false);
                                setInlineCommentBody("");
                              }
                            }}
                            placeholder="Leave a comment..."
                            aria-label="Comment on project update"
                            className="flex-1 min-w-0 bg-transparent text-body-2-regular text-text-primary placeholder:text-text-placeholder focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={!inlineCommentBody.trim() || isPostingInlineComment}
                            className="size-7 rounded-lg bg-accent-500 hover:bg-accent-600 text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0 transition-colors"
                            aria-label="Send comment"
                          >
                            <Send size={13} />
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Description Section — seamless directly on main background (no box) */}
              <div className="mb-8">
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isDescriptionExpanded}
                  onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setIsDescriptionExpanded(!isDescriptionExpanded);
                    }
                  }}
                  className="flex items-center gap-1.5 text-caption-1-semibold text-text-tertiary hover:text-text-primary cursor-pointer mb-2 select-none transition-colors w-fit"
                >
                  <span>Description</span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-150 ${
                      isDescriptionExpanded ? "" : "-rotate-90"
                    }`}
                  />
                </div>

                {isDescriptionExpanded && (
                  canManageProjects ? (
                    <textarea
                      ref={(el) => {
                        if (el) {
                          el.style.height = "auto";
                          el.style.height = `${Math.max(200, el.scrollHeight)}px`;
                        }
                      }}
                      defaultValue={project.description || ""}
                      placeholder="Add a project description..."
                      aria-label="Project description"
                      onInput={(e) => {
                        const el = e.currentTarget;
                        el.style.height = "auto";
                        el.style.height = `${Math.max(200, el.scrollHeight)}px`;
                      }}
                      onBlur={(e) => {
                        if (e.target.value !== project.description) {
                          updateProjectProperty("description", e.target.value);
                        }
                      }}
                      className="w-full min-h-[200px] sm:min-h-[240px] text-[15px] leading-7 text-text-primary placeholder:text-text-placeholder whitespace-pre-wrap bg-transparent border-none focus:outline-none p-0 resize-none overflow-hidden"
                    />
                  ) : (
                    <div className="min-h-[120px] text-[15px] leading-7 text-text-secondary whitespace-pre-wrap">
                      {project.description || "No description provided."}
                    </div>
                  )
                )}
              </div>

              {/* Milestones in Overview (Image 4 inline composer + BoardUI rows) */}
              <div className="mb-8 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-caption-1-semibold text-text-tertiary">
                    Milestones
                  </span>
                  {canManageProjects && !isAddingMilestone && (
                    <button
                      type="button"
                      onClick={() => setIsAddingMilestone(true)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-caption-1-medium text-text-secondary hover:text-text-primary hover:bg-dropdown-item-hover-background transition-colors cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Milestone</span>
                    </button>
                  )}
                </div>

                {project.milestones && project.milestones.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {project.milestones.map((ms, idx) => {
                      const isDone = ms.status === "Completed";
                      return (
                        <div
                          key={ms.id || idx}
                          className="group flex flex-col gap-1 p-3 rounded-xl bg-background-secondary-default/40 border border-separator-border text-[13px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <button
                                type="button"
                                disabled={!canManageProjects || !ms.id}
                                onClick={() => handleToggleMilestoneStatus(ms)}
                                className="shrink-0 cursor-pointer disabled:cursor-default"
                                title={isDone ? "Mark pending" : "Mark completed"}
                              >
                                {isDone ? (
                                  <CheckCircle2 size={15} className="text-emerald-500" />
                                ) : (
                                  <Diamond size={14} className="text-amber-500" />
                                )}
                              </button>
                              <span
                                className={cx(
                                  "font-medium truncate",
                                  isDone ? "line-through text-text-tertiary" : "text-text-primary",
                                )}
                              >
                                {ms.name || ms.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[11.5px] text-text-tertiary tabular-nums">
                                {ms.due_date
                                  ? new Date(ms.due_date).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                    })
                                  : "No target date"}
                              </span>
                              {canManageProjects && ms.id && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMilestone(ms.id)}
                                  className="opacity-0 group-hover:opacity-100 p-1 rounded text-foreground-icon-tertiary hover:text-rose-500 hover:bg-rose-500/10 transition-all cursor-pointer"
                                  title="Delete milestone"
                                >
                                  <Trash2 size={12.5} />
                                </button>
                              )}
                            </div>
                          </div>
                          {ms.description && (
                            <p className="text-[12.5px] text-text-secondary pl-6 leading-relaxed">
                              {ms.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {canManageProjects && isAddingMilestone && renderMilestoneComposer()}

                {canManageProjects && !isAddingMilestone && (!project.milestones || project.milestones.length === 0) && (
                  <button
                    type="button"
                    onClick={() => setIsAddingMilestone(true)}
                    className="flex items-center gap-1.5 text-body-2-medium text-text-secondary hover:text-text-primary cursor-pointer py-1 transition-colors w-fit"
                  >
                    <Plus size={14} />
                    <span>Milestone</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {deferredTab === "Activity" && (
            <div className="mx-auto w-full max-w-2xl flex flex-col gap-6 pb-8">
              {/* Composer Card (Comment | Update + Health chip + Project snapshot) */}
              {canManageProjects && (
                <form
                  onSubmit={handlePostProjectUpdate}
                  className="flex flex-col gap-3 rounded-2xl border border-accent-500/35 bg-background-secondary-default/40 p-4 focus-within:border-accent-500/70 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <SegmentedControl
                        aria-label="Activity entry type"
                        selectedKeys={[updateMode]}
                        onSelectionChange={(keys) => {
                          const next = Array.from(keys)[0];
                          if (next) setUpdateMode(String(next));
                        }}
                        className="w-fit"
                      >
                        <SegmentedControlItem id="comment" className="text-caption-1-medium">
                          Comment
                        </SegmentedControlItem>
                        <SegmentedControlItem id="update" className="text-caption-1-medium">
                          Update
                        </SegmentedControlItem>
                      </SegmentedControl>

                      {updateMode === "update" && (
                        <div className="flex items-center gap-1 flex-wrap">
                          {["On Track", "At Risk", "Off Track"].map((statusOpt) => {
                            const selected = updateHealth === statusOpt;
                            const dotColor =
                              statusOpt === "On Track"
                                ? "bg-emerald-500"
                                : statusOpt === "At Risk"
                                  ? "bg-amber-500"
                                  : "bg-rose-500";
                            const activeStyle =
                              statusOpt === "On Track"
                                ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                                : statusOpt === "At Risk"
                                  ? "border-amber-500/30 bg-amber-500/12 text-amber-600 dark:text-amber-400"
                                  : "border-rose-500/30 bg-rose-500/12 text-rose-600 dark:text-rose-400";
                            return (
                              <button
                                key={statusOpt}
                                type="button"
                                onClick={() => setUpdateHealth(statusOpt)}
                                className={cx(
                                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition-colors cursor-pointer",
                                  selected
                                    ? activeStyle
                                    : "border-border-button-default bg-background-inner-default text-text-secondary hover:text-text-primary",
                                )}
                              >
                                <span className={cx("size-1.5 rounded-full", dotColor)} />
                                <span>{statusOpt}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <textarea
                    autoFocus
                    rows={3}
                    value={updateBody}
                    onChange={(e) => setUpdateBody(e.target.value)}
                    placeholder={
                      updateMode === "update"
                        ? "Write a project update..."
                        : "Leave a comment on this project..."
                    }
                    aria-label={
                      updateMode === "update"
                        ? "Project update"
                        : "Project comment"
                    }
                    className="w-full bg-transparent text-body-regular text-text-primary placeholder:text-text-placeholder outline-none resize-none leading-relaxed"
                  />

                  {updateMode === "update" && (
                    <div className="grid grid-cols-[96px_1fr] gap-y-1.5 border-l-2 border-separator-border pl-3 py-0.5 text-caption-1-medium">
                      <span className="text-text-tertiary">Priority</span>
                      <span className="inline-flex items-center gap-1.5 text-text-primary">
                        {getPriorityIcon(project.priority || "No priority")}
                        <span>{project.priority || "No priority"}</span>
                      </span>
                      <span className="text-text-tertiary">Lead</span>
                      <span className="text-text-primary">
                        {project.lead?.name || "Unassigned"}
                      </span>
                      <span className="text-text-tertiary">Start date</span>
                      <span className="text-text-primary tabular-nums">
                        {project.start_date
                          ? new Date(project.start_date).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "Not set"}
                      </span>
                      <span className="text-text-tertiary">Target date</span>
                      <span className="text-text-primary tabular-nums">
                        {project.due_date
                          ? new Date(project.due_date).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "Not set"}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-separator-border">
                    <Button
                      type="submit"
                      variant="primary"
                      size="small"
                      isDisabled={!updateBody.trim() || isPostingUpdate}
                      className="rounded-lg"
                    >
                      {isPostingUpdate
                        ? "Posting..."
                        : updateMode === "update"
                          ? "Post update"
                          : "Post comment"}
                    </Button>
                  </div>
                </form>
              )}

              {/* Activity Timeline */}
              <div className="flex flex-col gap-3">
                {Array.isArray(project.updates) &&
                  project.updates.map((entry) => {
                    const isUpdate = entry.kind === "update";
                    const healthStyle =
                      entry.health === "On Track"
                        ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/12 border-emerald-500/25"
                        : entry.health === "At Risk"
                          ? "text-amber-600 dark:text-amber-400 bg-amber-500/12 border-amber-500/25"
                          : "text-rose-600 dark:text-rose-400 bg-rose-500/12 border-rose-500/25";
                    return (
                      <div
                        key={entry.id}
                        className="group flex flex-col gap-2 rounded-xl border border-separator-border bg-background-secondary-default/35 p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {entry.author_avatar ? (
                              <img
                                src={entry.author_avatar}
                                alt={entry.author_name || "Author"}
                                className="size-5 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <span
                                className={cx(
                                  "size-5 rounded-full flex items-center justify-center text-[9.5px] font-semibold text-white shrink-0",
                                  getAvatarColor(entry.author_name || "U"),
                                )}
                              >
                                {(entry.author_name || "U").charAt(0).toUpperCase()}
                              </span>
                            )}
                            <span className="text-body-2-semibold text-text-primary truncate">
                              {entry.author_name || "Team member"}
                            </span>
                            {isUpdate && entry.health && (
                              <span
                                className={cx(
                                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium shrink-0",
                                  healthStyle,
                                )}
                              >
                                {entry.health}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] text-text-tertiary tabular-nums">
                              {entry.created_at
                                ? new Date(entry.created_at).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                  })
                                : ""}
                            </span>
                            {canManageProjects && (
                              <button
                                type="button"
                                onClick={() => handleDeleteProjectUpdate(entry.id)}
                                className="opacity-0 group-hover:opacity-100 p-1 rounded text-foreground-icon-tertiary hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer transition-opacity"
                                title="Delete entry"
                              >
                                <X size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-body-2-regular text-text-primary whitespace-pre-wrap leading-relaxed">
                          {entry.body}
                        </p>
                      </div>
                    );
                  })}

                {/* Creation Milestone */}
                <div className="flex items-center gap-2.5 pt-2 text-caption-1-medium text-text-tertiary">
                  <ProjectIconBadge
                    icon={project.icon}
                    color={project.icon_color}
                    size="sm"
                  />
                  <span>
                    <strong className="font-medium text-text-secondary">
                      {project.creator?.name || project.lead?.name || "Owner"}
                    </strong>{" "}
                    created the project ·{" "}
                    {project.created_at
                      ? new Date(project.created_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "Recently"}
                  </span>
                </div>
              </div>
            </div>
          )}

          {deferredTab === "Milestones" && (
            <div className="mx-auto w-full max-w-3xl flex flex-col gap-4 pb-8">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-body-semibold text-text-primary">Milestones</h2>
                {canManageProjects && !isAddingMilestone && (
                  <Button
                    variant="primary"
                    size="small"
                    onClick={() => setIsAddingMilestone(true)}
                    className="!rounded-full px-3.5"
                  >
                    <Plus size={13} strokeWidth={2.2} />
                    <span>Milestone</span>
                  </Button>
                )}
              </div>

              {canManageProjects && isAddingMilestone && renderMilestoneComposer()}

              {project.milestones && project.milestones.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  {project.milestones.map((ms, idx) => {
                    const isDone = ms.status === "Completed";
                    return (
                      <div
                        key={ms.id || idx}
                        className="group p-4 rounded-xl border border-separator-border bg-background-secondary-default/40 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <button
                              type="button"
                              disabled={!canManageProjects || !ms.id}
                              onClick={() => handleToggleMilestoneStatus(ms)}
                              className="shrink-0 cursor-pointer disabled:cursor-default"
                              title={isDone ? "Mark pending" : "Mark completed"}
                            >
                              {isDone ? (
                                <CheckCircle2 size={16} className="text-emerald-500" />
                              ) : (
                                <Diamond size={15} className="text-amber-500" />
                              )}
                            </button>
                            <span
                              className={cx(
                                "font-semibold text-[14px] truncate",
                                isDone ? "line-through text-text-tertiary" : "text-text-primary",
                              )}
                            >
                              {ms.name || ms.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="text-xs text-text-tertiary tabular-nums">
                              {ms.due_date
                                ? new Date(ms.due_date).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  })
                                : "No target date"}
                            </span>
                            {canManageProjects && ms.id && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMilestone(ms.id)}
                                className="opacity-0 group-hover:opacity-100 p-1 rounded text-foreground-icon-tertiary hover:text-rose-500 hover:bg-rose-500/10 transition-all cursor-pointer"
                                title="Delete milestone"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                        {ms.description && (
                          <p className="text-[13px] text-text-secondary pl-6 leading-relaxed">
                            {ms.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                !isAddingMilestone && (
                  <div className="flex flex-col items-center justify-center max-w-md mx-auto text-center py-14 gap-3">
                    <div className="size-12 rounded-2xl bg-background-secondary-default border border-separator-border flex items-center justify-center text-amber-500">
                      <Diamond size={20} />
                    </div>
                    <h2 className="text-[15px] font-semibold text-text-primary">
                      No milestones yet
                    </h2>
                    <p className="text-[13px] text-text-secondary leading-relaxed">
                      Project milestones such as key deliverables and target dates will appear here.
                    </p>
                    {canManageProjects && (
                      <Button
                        variant="secondary"
                        size="small"
                        onClick={() => setIsAddingMilestone(true)}
                        className="mt-1 rounded-lg"
                      >
                        <Plus size={13} />
                        <span>Add first milestone</span>
                      </Button>
                    )}
                  </div>
                )
              )}
            </div>
          )}

          {deferredTab === "Issues" && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-4 sm:mb-5 shrink-0">
                <h2 className="text-[16px] font-semibold text-foreground">
                  Project Issues
                </h2>
                {canManageIssues && (
                  <Button
                    variant="primary"
                    size="small"
                    onClick={() => setIsCreateModalOpen(true)}
                    className="h-7 px-3.5 text-xs rounded-full"
                  >
                    <Plus size={14} strokeWidth={2.2} />
                    New Issue
                  </Button>
                )}
              </div>

              {tasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center flex-1 max-w-sm mx-auto text-center gap-6 mt-10">
                  <div className="w-64 h-64 flex items-center justify-center relative overflow-visible">
                    <Checklist theme={effectiveTheme} intensity={0.7} className="w-full h-full text-zinc-400 dark:text-[#8a8f98] opacity-80" />
                  </div>

                  <div className="flex flex-col gap-2">
                    <h2 className="text-lg font-semibold text-foreground tracking-tight">
                      {canManageIssues ? "Add issues to the project" : "No visible project issues"}
                    </h2>
                    <p className="text-[14px] text-zinc-500 dark:text-text-muted leading-relaxed">
                      {canManageIssues
                        ? "Start building your project by creating an issue. You can also add teams, team members, and project dates in the project sidebar."
                        : "Issues inside this project that you have access to will appear here in read-only mode."}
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
                        Create new issue
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex-1 min-h-0 bg-surface border border-border rounded-xl flex flex-col overflow-hidden shadow-xs">
                  {/* Mobile Task Cards (< md) */}
                  <div className="flex md:hidden flex-col divide-y divide-border-subtle flex-1 overflow-y-auto overflow-x-hidden no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden min-h-0">
                    {tasks.map((task, idx) => (
                      <div
                        key={task.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          navigate(`/tasks/${task.id}`);
                        }}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            navigate(`/tasks/${task.id}`);
                          }
                        }}
                        className={`p-3.5 flex flex-col gap-2 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors cursor-pointer ${
                          activeIndex === idx
                            ? "bg-black/[0.05] dark:bg-white/[0.06]"
                            : ""
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-[11px] text-zinc-500 dark:text-text-muted font-medium whitespace-nowrap shrink-0">
                            {task.project_identifier || project?.identifier
                              ? `${task.project_identifier || project.identifier}-${task.id}`
                              : task.id}
                          </span>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                task.priority === "High"
                                  ? "bg-red-500/10 text-red-600 dark:text-red-500 border-red-500/20"
                                  : task.priority === "Medium"
                                    ? "bg-amber-500/10 text-amber-600 dark:text-orange-500 border-amber-500/20"
                                    : "bg-black/5 dark:bg-white/5 text-zinc-500 dark:text-gray-400 border-black/10 dark:border-white/10"
                              }`}
                            >
                              {task.priority}
                            </span>
                            <div className="flex items-center gap-1.5 text-zinc-600 dark:text-gray-400">
                              {getStatusIcon(task.status)}
                              <span className="text-[12px]">{task.status}</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-[13px] font-medium text-zinc-900 dark:text-text-primary line-clamp-2">
                          {task.title}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-gray-400 pt-0.5">
                          <div className="flex items-center gap-1.5 truncate">
                            {task.assignee_name && (
                              <div
                                className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-white shrink-0 ${getAvatarColor(task.assignee_name, task.assignee_name)}`}
                              >
                                {task.assignee_name.charAt(0)}
                              </div>
                            )}
                            <span className="truncate">{task.assignee_name || "Unassigned"}</span>
                          </div>
                          {task.due_date && (
                            <span>{new Date(task.due_date).toLocaleDateString()}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop / Tablet Table Grid (>= md) */}
                  <div className="hidden md:flex flex-col flex-1 min-h-0 overflow-hidden">
                    {/* Table Header */}
                    <div
                      className={`grid ${
                        isSidebarOpen
                          ? "grid-cols-[150px_minmax(0,1fr)_100px_70px_minmax(0,95px)] 2xl:grid-cols-[150px_minmax(0,1fr)_105px_75px_100px_75px]"
                          : "grid-cols-[150px_minmax(0,1fr)_105px_75px_100px_75px]"
                      } gap-3 sm:gap-4 px-4 sm:px-5 py-3 border-b border-border text-xs font-medium text-text-muted bg-transparent shrink-0 overflow-x-hidden select-none`}
                    >
                      <div className="whitespace-nowrap">ID</div>
                      <div>Title</div>
                      <div>Status</div>
                      <div>Priority</div>
                      <div>Assignee</div>
                      <div className={`text-right ${isSidebarOpen ? "hidden 2xl:block" : "block"}`}>Due</div>
                    </div>

                    {/* Table Body */}
                    <div className="flex-1 overflow-y-auto overflow-x-hidden divide-y divide-border-subtle no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden min-h-0">
                      {tasks.map((task, idx) => (
                        <div
                          key={task.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            navigate(`/tasks/${task.id}`);
                          }}
                          onKeyDown={(e) => {
                            if (e.target !== e.currentTarget) return;
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              navigate(`/tasks/${task.id}`);
                            }
                          }}
                          className={`grid ${
                            isSidebarOpen
                              ? "grid-cols-[150px_minmax(0,1fr)_100px_70px_minmax(0,95px)] 2xl:grid-cols-[150px_minmax(0,1fr)_105px_75px_100px_75px]"
                              : "grid-cols-[150px_minmax(0,1fr)_105px_75px_100px_75px]"
                          } gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors items-center text-[13px] group cursor-pointer overflow-x-hidden min-w-0 ${
                            activeIndex === idx
                              ? "bg-black/[0.05] ring-1 ring-inset ring-black/10 dark:bg-white/[0.08] dark:ring-white/10"
                              : ""
                          }`}
                        >
                          <div className="font-mono text-[11px] text-text-muted font-medium whitespace-nowrap shrink-0 overflow-hidden select-all">
                            {task.project_identifier || project?.identifier
                              ? `${task.project_identifier || project.identifier}-${task.id}`
                              : task.id}
                          </div>
                          <div className="text-foreground font-medium truncate group-hover:text-accent transition-colors min-w-0">
                            {task.title}
                          </div>
                          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                            {getStatusIcon(task.status)}
                            <span
                              className={`truncate ${
                                task.status === "Done"
                                  ? "text-text-muted"
                                  : "text-foreground"
                              }`}
                            >
                              {task.status}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-medium border truncate block text-center ${
                                task.priority === "High"
                                  ? "bg-red-500/10 text-red-600 dark:text-red-500 border-red-500/20"
                                  : task.priority === "Medium"
                                    ? "bg-amber-500/10 text-amber-600 dark:text-orange-500 border-amber-500/20"
                                    : "bg-black/5 dark:bg-white/5 text-text-muted border-border"
                              }`}
                            >
                              {task.priority}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-text-secondary truncate min-w-0">
                            {task.assignee_name && (
                              <div
                                className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0 ${getAvatarColor(task.assignee_name, task.assignee_name)}`}
                              >
                                {task.assignee_name.charAt(0)}
                              </div>
                            )}
                            <span className="truncate">
                              {task.assignee_name || "Unassigned"}
                            </span>
                          </div>
                          <div className={`text-right text-text-muted text-xs truncate min-w-0 ${isSidebarOpen ? "hidden 2xl:block" : "block"}`}>
                            {task.due_date
                              ? new Date(task.due_date).toLocaleDateString()
                              : "-"}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        </div>

        {/* Desktop Right Sidebar (BoardUI Inspector Card) */}
        {isSidebarOpen && (
          <div className="hidden lg:flex flex-col w-[310px] xl:w-[336px] shrink-0 rounded-2xl bg-background-secondary-default p-2 min-h-0">
            <div className="flex-1 overflow-y-auto custom-scrollbar rounded-2lg bg-background-inner-default shadow-card">
              {renderPropertiesSidebar(false)}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Slide-over / Bottom Sheet */}
      {isMobileSidebarOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-50 lg:hidden bg-black/60 dark:bg-black/80 backdrop-blur-sm transition-opacity"
              style={{
                top: 0,
                left: 0,
                right: 0,
                bottom: `-${mobileDrawerMetrics.bottomOffset + 60}px`,
                minHeight: "100%",
              }}
              onClick={() => setIsMobileSidebarOpen(false)}
              onTouchMove={(e) => e.preventDefault()}
            />

            {/* Properties Container Popup */}
            <div
              className="fixed inset-x-0 z-[51] lg:hidden bg-white dark:bg-[var(--surface-elevated,#1e1f21)] border-t border-[var(--border,rgba(255,255,255,0.08))] rounded-t-2xl overflow-y-auto overscroll-contain custom-scrollbar p-5 pt-3 shadow-2xl flex flex-col"
              style={{
                top: mobileDrawerMetrics.top,
                bottom: `-${mobileDrawerMetrics.bottomOffset}px`,
                minHeight: "calc(100lvh - 15vh)",
                paddingBottom: `calc(env(safe-area-inset-bottom, 0px) + ${mobileDrawerMetrics.paddingBottom}px)`,
                WebkitOverflowScrolling: "touch",
              }}
              onTouchStart={(e) => setDrawerTouchStartY(e.touches[0].clientY)}
              onTouchEnd={(e) => {
                if (drawerTouchStartY !== null) {
                  const diffY = e.changedTouches[0].clientY - drawerTouchStartY;
                  if (diffY > 80 && e.currentTarget.scrollTop <= 0) {
                    setIsMobileSidebarOpen(false);
                  }
                  setDrawerTouchStartY(null);
                }
              }}
            >
              {/* Drag Handle */}
              <div
                className="w-10 h-1 bg-black/15 dark:bg-white/20 rounded-full mx-auto mb-3 cursor-pointer hover:bg-black/25 dark:hover:bg-white/30 transition-colors shrink-0"
                onClick={() => setIsMobileSidebarOpen(false)}
                title="Tap or drag down to close"
              />

              {/* Sheet Header */}
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-black/[0.08] dark:border-white/[0.08] shrink-0">
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  className="flex items-center gap-1.5 text-sm font-semibold text-foreground hover:opacity-80 active:opacity-60 transition-opacity cursor-pointer select-none"
                  title="Collapse properties sidebar"
                >
                  <span>Properties</span>
                  <ChevronDown size={14} className="text-text-muted" />
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIsMobileSidebarOpen(false)}
                    className="w-7 h-7 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.06] dark:text-[#8a8f98] dark:hover:text-white dark:hover:bg-white/[0.06] flex items-center justify-center transition-colors"
                    title="Close"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Properties content */}
              {renderPropertiesSidebar(true)}
            </div>
          </>,
          document.body
        )}

      <TaskDetailsModal
        isOpen={!!selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        taskId={selectedTaskId}
        onTaskUpdated={(updatedTask) => {
          dataStore.handleTaskUpdated(updatedTask);
        }}
      />

      {canManageIssues && (
        <CreateTaskModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          initialProjectId={id}
          onTaskCreated={(newTask) => {
            dataStore.handleTaskCreated(newTask);
            setIsCreateModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
