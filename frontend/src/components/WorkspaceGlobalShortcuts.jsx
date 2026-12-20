import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useGlobalShortcuts } from "../hooks/useGlobalShortcuts";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";
import { api, clearApiCache } from "../lib/api";
import { dataStore } from "../lib/dataStore";
import { OPEN_PREFERENCES_EVENT } from "../lib/userPreferences";
import CreateTaskModal from "./CreateTaskModal";
import CreateProjectModal from "./CreateProjectModal";
import CommandPalette from "./CommandPalette";
import KeyboardShortcutsHelp from "./KeyboardShortcutsHelp";
import { SettingsModal } from "@/components/application/settings/settings-modal";

/**
 * Shared global shortcut bindings and portal modals (Command Palette, Shortcuts Help,
 * Create Issue, Create Project) used across both AppLayout and standalone routes like Settings.
 */
export default function WorkspaceGlobalShortcuts({
  isCreateTaskOpen: controlledCreateTaskOpen,
  onCreateTaskOpenChange,
  isHelpOpen: controlledHelpOpen,
  onHelpOpenChange,
  onToggleSidebar,
  onToggleAgent,
  dataScopeKey,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    canManageIssues,
    canManageProjects,
    canUseAIReadOnly,
    canViewWorkspaceSettings,
  } = useWorkspaceRole();

  const [uncontrolledCreateTaskOpen, setUncontrolledCreateTaskOpen] = useState(false);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [uncontrolledHelpOpen, setUncontrolledHelpOpen] = useState(false);
  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const [preferencesPage, setPreferencesPage] = useState("general");

  const isCreateTaskOpen =
    controlledCreateTaskOpen !== undefined
      ? controlledCreateTaskOpen
      : uncontrolledCreateTaskOpen;
  const setCreateTaskOpen = onCreateTaskOpenChange || setUncontrolledCreateTaskOpen;

  const isHelpOpen =
    controlledHelpOpen !== undefined ? controlledHelpOpen : uncontrolledHelpOpen;
  const setHelpOpen = onHelpOpenChange || setUncontrolledHelpOpen;

  useEffect(() => {
    const handleOpenPreferences = (event) => {
      const nextPage = event?.detail?.page || "general";
      setPreferencesPage(nextPage);
      setIsPreferencesOpen(true);
    };
    const handleOpenShortcutsHelp = () => {
      setHelpOpen(true);
    };
    window.addEventListener(OPEN_PREFERENCES_EVENT, handleOpenPreferences);
    window.addEventListener("open-shortcuts-help", handleOpenShortcutsHelp);
    return () => {
      window.removeEventListener(OPEN_PREFERENCES_EVENT, handleOpenPreferences);
      window.removeEventListener("open-shortcuts-help", handleOpenShortcutsHelp);
    };
  }, [setHelpOpen]);

  useGlobalShortcuts({
    onOpenCommandPalette: () =>
      window.dispatchEvent(new CustomEvent("toggle-command-palette")),
    onOpenHelp: () => setHelpOpen((prev) => !prev),
    onOpenCreateTask: () => {
      if (canManageIssues) setCreateTaskOpen(true);
    },
    onOpenCreateProject: () => {
      if (canManageProjects) setIsCreateProjectOpen(true);
    },
    onToggleSidebar,
    onToggleAgent: () => {
      if (canUseAIReadOnly) onToggleAgent?.();
    },
    onOpenPreferences: () => {
      setPreferencesPage("general");
      setIsPreferencesOpen(true);
    },
    onOpenWorkspaceSettings: () => {
      if (canViewWorkspaceSettings) {
        navigate("/settings?tab=organization");
      }
    },
  });

  return (
    <>
      {canManageIssues && isCreateTaskOpen && (
        <CreateTaskModal
          isOpen={isCreateTaskOpen}
          onClose={() => setCreateTaskOpen(false)}
          onTaskCreated={(newTask) => {
            const current = api.getCached("/tasks");
            if (Array.isArray(current)) {
              api.setCached("/tasks", [newTask, ...current]);
            } else {
              clearApiCache("/tasks");
            }
            dataStore.handleTaskCreated(newTask);
            window.dispatchEvent(new CustomEvent("kriri:task-created", { detail: newTask }));
          }}
        />
      )}

      {canManageProjects && isCreateProjectOpen && (
        <CreateProjectModal
          isOpen={isCreateProjectOpen}
          onClose={() => setIsCreateProjectOpen(false)}
          onProjectCreated={(newProject) => {
            const current = api.getCached("/projects");
            if (Array.isArray(current)) {
              api.setCached("/projects", [newProject, ...current]);
            } else {
              clearApiCache("/projects");
            }
            dataStore.fetchProjects(dataScopeKey).catch(() => {});
            window.dispatchEvent(new CustomEvent("kriri:project-created", { detail: newProject }));
            if (!location.pathname.startsWith("/projects")) {
              navigate("/projects");
            }
          }}
        />
      )}

      <CommandPalette
        openCreateTask={() => {
          if (canManageIssues) setCreateTaskOpen(true);
        }}
        openHelp={() => setHelpOpen(true)}
      />

      {isHelpOpen && (
        <KeyboardShortcutsHelp isOpen={isHelpOpen} onOpenChange={setHelpOpen} />
      )}

      <SettingsModal
        isOpen={isPreferencesOpen}
        defaultPage={preferencesPage}
        onClose={() => setIsPreferencesOpen(false)}
      />
    </>
  );
}
