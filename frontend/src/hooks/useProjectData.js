import { useState, useEffect, useCallback } from "react";
import { api } from "../lib/api";
import { useSocket } from "../contexts/useSocket";
import { useProjectsStore, dataStore } from "../lib/dataStore";
import { normalizeProjectStatus } from "../lib/projectStatuses";
import { toast } from "../lib/toast";
import {
  getCachedWorkspaceMembers,
  getCachedWorkspaceRole,
  setCachedWorkspaceRole,
  resolveWorkspaceUserRole,
  canUserManageProjects,
  canUserDeleteProjects,
  canUserViewTeam,
} from "../lib/workspacePermissions";

export function useProjectData(user, organization, membership = null) {
  const userName = user?.fullName || "User";
  const initialMembersList = getCachedWorkspaceMembers(organization?.id);
  const [currentUserRole, setCurrentUserRole] = useState(() => {
    const cachedRole = getCachedWorkspaceRole(organization?.id, user?.id);
    if (cachedRole) return cachedRole;
    return resolveWorkspaceUserRole({
      members: initialMembersList,
      user,
      organization,
      membership,
    });
  });
  const [availableMembers, setAvailableMembers] = useState(initialMembersList);
  const isAuditMock = typeof window !== "undefined" && import.meta.env.DEV && (window.__AUDIT_MOCK_AUTH__ || window.localStorage?.getItem("audit_mock_auth") === "true");
  const scopeKey = user?.id ? `${user.id}:${organization?.id || "personal"}` : (isAuditMock ? "mock_user:personal" : null);

  const { projects, setProjects, fetchProjects } = useProjectsStore();
  const [loading, setLoading] = useState(() => (isAuditMock ? false : projects.length === 0));

  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    projectId: null,
  });

  const canManageProjects = canUserManageProjects(currentUserRole);
  const canDeleteProjects = organization?.id ? canUserDeleteProjects(currentUserRole) : true;

  // Custom DOM event listener for project creation
  useEffect(() => {
    const handleCreated = (e) => {
      if (e.detail) {
        dataStore.handleProjectCreated(e.detail);
      }
    };
    window.addEventListener("kriri:project-created", handleCreated);
    return () => window.removeEventListener("kriri:project-created", handleCreated);
  }, []);

  // Fetch current user role and available members in organization
  useEffect(() => {
    const fetchRoleAndMembers = async () => {
      if (!organization?.id) {
        setCurrentUserRole("Owner");
        if (user) {
          setAvailableMembers([
            {
              id: user.id || "personal",
              name: user.fullName || "User",
              email: user.primaryEmailAddress?.emailAddress || "",
              avatar_url: user.imageUrl,
            },
          ]);
        }
        return;
      }
      try {
        let workspaceData = api.getCached("/workspaces/current");
        if (!workspaceData?.role) {
          workspaceData = await api.get("/workspaces/current", { ttl: 30000 }).catch(() => null);
        }
        const serverRole = resolveWorkspaceUserRole({
          workspace: workspaceData,
          user,
          organization,
          membership,
        });
        if (serverRole) {
          setCachedWorkspaceRole(organization.id, user?.id, serverRole);
          setCurrentUserRole((prev) => (prev === serverRole ? prev : serverRole));
        }

        if (canUserViewTeam(serverRole || currentUserRole)) {
          let members = getCachedWorkspaceMembers(organization.id);
          if (!members || members.length === 0) {
            const response = await api.get(
              `/workspaces/${organization.id}/members`,
              { ttl: 300000 }
            );
            members = Array.isArray(response)
              ? response
              : response.data?.members || [];
          }
          if (Array.isArray(members)) {
            api.setCached(`/workspaces/${organization.id}/members`, members);
            setAvailableMembers((prev) => (prev === members ? prev : members));
            const resolvedRole = resolveWorkspaceUserRole({
              workspace: workspaceData,
              members,
              user,
              organization,
              membership,
            });
            if (resolvedRole) {
              setCachedWorkspaceRole(organization.id, user?.id, resolvedRole);
              setCurrentUserRole((prev) =>
                prev === resolvedRole ? prev : resolvedRole
              );
            }
          }
        } else {
          setAvailableMembers([]);
        }
      } catch (err) {
        console.error("Failed to fetch role and members", err);
      }
    };
    if (user || organization?.id) {
      fetchRoleAndMembers();
    }
  }, [organization?.id, user, membership]);

  // Fetch projects once user context is loaded or workspace changes
  useEffect(() => {
    if (!user && !isAuditMock) return;
    if (projects.length === 0) setLoading(true);
    fetchProjects(scopeKey)
      .then(() => setLoading(false))
      .catch((err) => {
        console.warn("API get projects failed:", err);
        setLoading(false);
      });
  }, [user?.id, organization?.id, scopeKey, fetchProjects, isAuditMock]);

  const handleUpdateProject = useCallback(async (projectId, updatedFields) => {
    if (!canManageProjects) {
      toast.error("Read-only access: Viewers and Guests cannot edit projects");
      return;
    }
    const previousProject = projects.find((p) => String(p.id) === String(projectId));
    const patch = { ...updatedFields, updated_at: new Date().toISOString() };
    dataStore.handleProjectUpdated({ id: projectId, ...patch });
    try {
      await api.put(`/projects/${projectId}`, updatedFields);
    } catch (err) {
      if (previousProject) {
        dataStore.handleProjectUpdated(previousProject);
      } else {
        fetchProjects(scopeKey);
      }
      toast.error(err?.message || "Failed to update project");
    }
  }, [canManageProjects, projects, fetchProjects, scopeKey]);

  const handleDeleteProject = useCallback(async (projectId, e) => {
    if (!canDeleteProjects) {
      toast.error("Project Manager role or higher is required to delete projects");
      return;
    }
    if (e) e.stopPropagation();
    setConfirmModal({ isOpen: true, projectId });
  }, [canDeleteProjects]);

  const confirmDeleteProject = useCallback(async () => {
    if (!canDeleteProjects) return;
    const projectId = confirmModal.projectId;
    setConfirmModal({ isOpen: false, projectId: null });
    if (!projectId) return;

    const deletedSnapshot = projects.find((p) => String(p.id) === String(projectId));
    dataStore.handleProjectDeleted(projectId);
    try {
      await api.delete(`/projects/${projectId}`);
    } catch (err) {
      if (deletedSnapshot) {
        dataStore.handleProjectCreated(deletedSnapshot);
      } else {
        fetchProjects(scopeKey);
      }
      toast.error(err?.message || "Failed to delete project");
    }
  }, [canDeleteProjects, confirmModal.projectId, projects, fetchProjects, scopeKey]);

  const handleCreateProject = useCallback((newProject) => {
    const enriched = {
      ...newProject,
      name: newProject.name,
      description: newProject.description || "",
      status: normalizeProjectStatus(newProject.status),
      priority: newProject.priority || "Medium",
      health: newProject.health || "On Track",
      lead: newProject.lead || {
        id: "usr-1",
        name: userName,
        avatar: userName[0]?.toUpperCase() || "C",
      },
      creator: newProject.creator || {
        id: "usr-1",
        name: userName,
        avatar: userName[0]?.toUpperCase() || "C",
      },
      members: newProject.members || [
        {
          id: "usr-1",
          name: userName,
          avatar: userName[0]?.toUpperCase() || "C",
        },
      ],
      start_date:
        newProject.start_date || new Date().toISOString().split("T")[0],
      due_date:
        newProject.due_date ||
        new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
      progress: 0,
      labels: newProject.labels || [],
      milestones: newProject.milestones || [],
      dependencies: [],
      position: newProject.position || projects.length + 1,
      created_at: newProject.created_at || new Date().toISOString(),
      updated_at: newProject.updated_at || new Date().toISOString(),
    };
    dataStore.handleProjectCreated(enriched);
  }, [userName, projects.length]);

  return {
    projects,
    setProjects,
    loading,
    currentUserRole,
    canManageProjects,
    canDeleteProjects,
    availableMembers,
    confirmModal,
    setConfirmModal,
    handleUpdateProject,
    handleDeleteProject,
    confirmDeleteProject,
    handleCreateProject,
  };
}
