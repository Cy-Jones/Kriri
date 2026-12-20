import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  RiAddLine,
  RiBarChart2Line,
  RiBugLine,
  RiBuildingLine,
  RiCheckboxCircleLine,
  RiFolderLine,
  RiGroupLine,
  RiHome5Line,
  RiInboxLine,
  RiKanbanView,
  RiLogoutBoxRLine,
  RiPulseLine,
  RiQuestionLine,
  RiSettings3Line,
  RiSparklingLine,
} from "@remixicon/react";
import { KririAgentIcon } from "./ai/KririAgentIcon";
import { useClerk, useOrganization } from "@clerk/react";
import { api, clearUserSessionData } from "../lib/api";
import { clearActiveThemeStorage } from "../lib/userTheme";
import { openPreferencesModal } from "../lib/userPreferences";
import {
  CommandPalette as BoardCommandPalette,
  CommandPaletteItem,
  CommandPaletteSection,
} from "@/components/base/command-palette/command-palette";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";

const DangerLogoutIcon = (props) => (
  <RiLogoutBoxRLine {...props} className="size-4 shrink-0 text-text-error-primary" />
);

const HealthPulseIcon = (props) => (
  <RiPulseLine {...props} className="size-4 shrink-0 text-calendar-event-emerald-time" />
);

const WorkloadUsersIcon = (props) => (
  <RiGroupLine {...props} className="size-4 shrink-0 text-notification-information-foreground" />
);

const BlueprintSparkleIcon = (props) => (
  <RiSparklingLine {...props} className="size-4 shrink-0 text-status-purple-text" />
);

export default function CommandPalette({ openCreateTask, openHelp }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { signOut } = useClerk();
  const { organization } = useOrganization();
  const {
    canManageIssues,
    canViewAnalytics,
    canViewTeam,
    canUseAIReadOnly,
    canUseAIWrite,
    canViewWorkspaceSettings,
  } = useWorkspaceRole();
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);

  // Opening/toggling via keyboard shortcut is owned by useGlobalShortcuts so it never double-toggles.
  useEffect(() => {
    const handleCustomOpen = () => setOpen(true);
    const handleCustomToggle = () => setOpen((prev) => !prev);

    window.addEventListener("open-command-palette", handleCustomOpen);
    window.addEventListener("toggle-command-palette", handleCustomToggle);
    return () => {
      window.removeEventListener("open-command-palette", handleCustomOpen);
      window.removeEventListener("toggle-command-palette", handleCustomToggle);
    };
  }, []);

  // Fetch dynamic projects and tasks when palette opens
  useEffect(() => {
    if (!open || !organization?.id) return;

    let active = true;
    const controller = new AbortController();

    const fetchData = async () => {
      try {
        const [projRes, tasksRes] = await Promise.all([
          api.get("/projects", { signal: controller.signal }).catch((err) => {
            if (err.name === "AbortError") throw err;
            return [];
          }),
          api.get("/tasks", { signal: controller.signal }).catch((err) => {
            if (err.name === "AbortError") throw err;
            return [];
          }),
        ]);

        if (!active) return;

        const projList = Array.isArray(projRes)
          ? projRes
          : projRes?.data?.projects || projRes?.projects || [];
        const tasksList = Array.isArray(tasksRes)
          ? tasksRes
          : tasksRes?.data?.tasks || tasksRes?.tasks || [];

        setProjects(projList);
        setTasks(tasksList);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("Failed to load command palette data", err);
        }
      }
    };

    fetchData();

    return () => {
      active = false;
      controller.abort();
    };
  }, [open, organization?.id]);

  const sections = useMemo(() => {
    const aiItems = [
      ...(canUseAIReadOnly
        ? [
            {
              id: "ai-ask-assistant",
              label: "Ask Kriri AI",
              description: "Floating AI",
              icon: KririAgentIcon,
              shortcut: "⌘ J",
              keywords: ["ai", "assistant", "ask", "prompt", "chat", "floating", "autonomous", "modal", "kriri"],
              onSelect: () => window.dispatchEvent(new CustomEvent("open-ai-assistant")),
            },
            {
              id: "ai-audit-health",
              label: "Audit Project Health & Risks",
              description: "Risks & blockers",
              icon: HealthPulseIcon,
              keywords: ["health", "audit", "risk", "risks", "blockers", "milestones", "deterministic", "scoring"],
              onSelect: () =>
                navigate(
                  "/agent?prompt=" +
                    encodeURIComponent(
                      "Audit project health across our active milestones and identify critical blockers.",
                    ),
                  { state: { loadingTitle: "Agent" } },
                ),
            },
            {
              id: "ai-analyze-workload",
              label: "Analyze Team Workload",
              description: "Team capacity",
              icon: WorkloadUsersIcon,
              keywords: ["workload", "team", "capacity", "members", "allocation", "overdue"],
              onSelect: () =>
                navigate(
                  "/agent?prompt=" +
                    encodeURIComponent(
                      "Analyze current team workload across workspace members and highlight capacity imbalances.",
                    ),
                  { state: { loadingTitle: "Agent" } },
                ),
            },
          ]
        : []),
      ...(canUseAIWrite
        ? [
            {
              id: "ai-create-project-blueprint",
              label: "New Project with AI Blueprint",
              description: "Guided planner",
              icon: BlueprintSparkleIcon,
              keywords: [
                "create project",
                "new project",
                "blueprint",
                "decompose",
                "decomposition",
                "initiative",
              ],
              onSelect: () =>
                navigate(
                  "/agent?prompt=" + encodeURIComponent("Create a new project"),
                  { state: { loadingTitle: "Agent" } },
                ),
            },
          ]
        : []),
    ];

    const actionItems = [
      ...(canManageIssues
        ? [
            {
              id: "action-create-issue",
              label: "Create Issue",
              description: "New task",
              icon: RiAddLine,
              shortcut: "C",
              keywords: ["create", "task", "issue", "new"],
              onSelect: () => openCreateTask?.(),
            },
          ]
        : []),
      {
        id: "action-shortcuts",
        label: "Keyboard Shortcuts",
        description: "Shortcuts help",
        icon: RiQuestionLine,
        shortcut: "?",
        keywords: ["shortcuts", "help", "keyboard", "hotkeys", "commands"],
        onSelect: () => openHelp?.(),
      },
      {
        id: "action-logout",
        label: "Log Out",
        description: "Sign out",
        icon: DangerLogoutIcon,
        keywords: ["logout", "signout", "exit", "session"],
        onSelect: () => {
          clearUserSessionData();
          clearActiveThemeStorage();
          signOut(() => navigate("/"));
        },
      },
    ];

    const navigationItems = [
      {
        id: "nav-dashboard",
        label: "Go to Dashboard",
        description: "Overview",
        icon: RiHome5Line,
        shortcut: "G D",
        keywords: ["home", "overview", "metrics", "dashboard"],
        onSelect: () => navigate("/dashboard", { state: { loadingTitle: "Dashboard" } }),
      },
      {
        id: "nav-inbox",
        label: "Go to Inbox",
        description: "Notifications",
        icon: RiInboxLine,
        shortcut: "G I",
        keywords: ["inbox", "notifications", "updates", "activity"],
        onSelect: () => navigate("/inbox", { state: { loadingTitle: "Inbox" } }),
      },
      {
        id: "nav-issues",
        label: "Go to Issues",
        description: "Issue tracker",
        icon: RiBugLine,
        shortcut: "G T",
        keywords: ["issues", "tasks", "todos", "backlog"],
        onSelect: () => navigate("/tasks", { state: { loadingTitle: "Issues" } }),
      },
      {
        id: "nav-board",
        label: "Go to Board",
        description: "Kanban board",
        icon: RiKanbanView,
        shortcut: "G B",
        keywords: ["kanban", "board", "columns", "tasks", "issues"],
        onSelect: () => navigate("/tasks?view=board", { state: { loadingTitle: "Board" } }),
      },
      ...(canUseAIReadOnly
        ? [
            {
              id: "nav-agent",
              label: "Go to Agent",
              description: "Kriri Agent",
              icon: KririAgentIcon,
              shortcut: "G A",
              keywords: ["agent", "ai", "assistant", "kriri agent", "chat", "autonomous", "planning"],
              onSelect: () => navigate("/agent", { state: { loadingTitle: "Agent" } }),
            },
          ]
        : []),
      {
        id: "nav-projects",
        label: "Go to Projects",
        description: "Portfolio",
        icon: RiFolderLine,
        shortcut: "G P",
        keywords: ["projects", "repos", "repositories", "workspaces"],
        onSelect: () => navigate("/projects", { state: { loadingTitle: "Projects" } }),
      },
      ...(canViewAnalytics
        ? [
            {
              id: "nav-analytics",
              label: "Go to Analytics",
              description: "Metrics",
              icon: RiBarChart2Line,
              shortcut: "G Y",
              keywords: ["analytics", "metrics", "velocity", "delivery", "reporting"],
              onSelect: () => navigate("/analytics", { state: { loadingTitle: "Analytics" } }),
            },
          ]
        : []),
      ...(canViewTeam
        ? [
            {
              id: "nav-team",
              label: "Go to Team",
              description: "Members",
              icon: RiGroupLine,
              shortcut: "G M",
              keywords: ["team", "members", "directory", "roles", "invitations", "users"],
              onSelect: () => navigate("/team", { state: { loadingTitle: "Team" } }),
            },
          ]
        : []),
      {
        id: "nav-preferences",
        label: "Open Preferences",
        description: "Appearance, notifications & shortcuts",
        icon: RiSettings3Line,
        shortcut: "G S",
        keywords: ["settings", "preferences", "appearance", "theme", "notifications", "shortcuts", "account"],
        onSelect: () => openPreferencesModal("general"),
      },
      ...(canViewWorkspaceSettings
        ? [
            {
              id: "nav-workspace-settings",
              label: "Workspace Settings",
              description: "Organization, Agent & limits",
              icon: RiBuildingLine,
              shortcut: "G K",
              keywords: ["workspace", "settings", "organization", "members", "limits"],
              onSelect: () =>
                navigate("/settings?tab=organization", {
                  state: { loadingTitle: "Workspace settings" },
                }),
            },
          ]
        : []),
    ];

    const list = [];
    if (aiItems.length > 0) list.push({ title: "AI Intelligence", items: aiItems });
    if (actionItems.length > 0) list.push({ title: "Actions", items: actionItems });
    list.push({ title: "Navigation", items: navigationItems });

    if (projects.length > 0) {
      list.push({
        title: "Projects",
        items: projects.map((p) => ({
          id: `proj-${p.id}`,
          label: p.name,
          description: p.identifier || "Project",
          icon: RiFolderLine,
          keywords: [p.name, p.identifier || "", p.slug || "", "project"],
          onSelect: () =>
            navigate(`/projects/${p.id}`, {
              state: { loadingTitle: p.name },
            }),
        })),
      });
    }

    if (tasks.length > 0) {
      list.push({
        title: "Issues",
        items: tasks.map((t) => ({
          id: `task-${t.id}`,
          label: t.title,
          description: t.status ? t.status.replace("_", " ") : "Issue",
          icon: RiCheckboxCircleLine,
          keywords: [t.title, t.status || "", t.priority || "", "task", "issue"],
          onSelect: () =>
            navigate(`/tasks?task=${t.id}&modal=true`, {
              state: { taskId: t.id, openModal: true },
            }),
        })),
      });
    }

    return list;
  }, [
    projects,
    tasks,
    navigate,
    openCreateTask,
    openHelp,
    signOut,
    canManageIssues,
    canViewAnalytics,
    canViewTeam,
    canUseAIReadOnly,
    canUseAIWrite,
    canViewWorkspaceSettings,
  ]);

  const actionsById = useMemo(() => {
    const map = new Map();
    sections.forEach((section) => {
      section.items.forEach((item) => {
        map.set(item.id, item.onSelect);
      });
    });
    return map;
  }, [sections]);

  return (
    <BoardCommandPalette
      isOpen={open}
      onOpenChange={setOpen}
      shortcut={false}
      placeholder="Type a command or search…"
      onAction={(key) => actionsById.get(String(key))?.()}
    >
      {sections.map((section) => (
        <CommandPaletteSection key={section.title} title={section.title}>
          {section.items.map((item) => (
            <CommandPaletteItem
              key={item.id}
              id={item.id}
              icon={item.icon}
              description={item.description}
              shortcut={item.shortcut}
              textValue={[item.label, item.description, section.title, ...(item.keywords ?? [])]
                .filter(Boolean)
                .join(" ")}
            >
              {item.label}
            </CommandPaletteItem>
          ))}
        </CommandPaletteSection>
      ))}
    </BoardCommandPalette>
  );
}
