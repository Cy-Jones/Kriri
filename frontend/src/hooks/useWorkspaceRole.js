import { useState, useEffect, useCallback, useMemo } from "react";
import { useUser, useOrganization } from "@clerk/react";
import { api, clearApiCache } from "../lib/api";
import { useSocket } from "../contexts/useSocket";
import {
  normalizeWorkspaceRole,
  getWorkspaceRoleDefinition,
  getCachedWorkspaceRole,
  setCachedWorkspaceRole,
  getCachedWorkspaceMembers,
  resolveWorkspaceUserRole,
  isGuestRole,
  isViewerRole,
  isReadOnlyRole,
  canUserManageProjects,
  canUserManageIssues,
  canUserComment,
  canUserManageMilestones,
  canUserDeleteProjects,
  canUserViewAnalytics,
  canUserViewTeam,
  canUserUseAIReadOnly,
  canUserUseAIWrite,
  canUserViewWorkspaceSettings,
  canUserManageWorkspaceSettings,
  canUserManageTeam,
} from "../lib/workspacePermissions";

/**
 * Resolves the signed-in user's authoritative workspace role from `/workspaces/current`
 * (keeping cache synced via localStorage + `MEMBER_ROLE_UPDATED` socket events).
 */
export function useWorkspaceRole() {
  const { user } = useUser();
  const { organization, membership } = useOrganization();
  const socket = useSocket();

  const [role, setRole] = useState(() => {
    if (!organization?.id) return "Owner";
    const cachedRole = getCachedWorkspaceRole(organization.id, user?.id);
    if (cachedRole) return cachedRole;
    const cachedMembers = getCachedWorkspaceMembers(organization.id);
    return (
      resolveWorkspaceUserRole({
        members: cachedMembers,
        user,
        organization,
        membership,
      }) || "Viewer"
    );
  });

  const [workspace, setWorkspace] = useState(() => api.getCached("/workspaces/current") || null);
  const [loading, setLoading] = useState(() => Boolean(organization?.id));

  const fetchAuthoritativeRole = useCallback(
    async (forceRefresh = false) => {
      if (!organization?.id) {
        setRole("Owner");
        setLoading(false);
        return;
      }

      try {
        if (forceRefresh) {
          clearApiCache("/workspaces/current");
        }
        const wsData = await api.get(
          "/workspaces/current",
          forceRefresh ? { force: true } : { ttl: 30000 },
        );
        if (wsData) {
          setWorkspace(wsData);
          const resolved = normalizeWorkspaceRole(wsData.role);
          if (resolved) {
            setRole(resolved);
            setCachedWorkspaceRole(organization.id, user?.id, resolved);
            return;
          }
        }
      } catch (err) {
        const cached = getCachedWorkspaceRole(organization.id, user?.id);
        if (cached) setRole(cached);
      } finally {
        setLoading(false);
      }
    },
    [organization?.id, user?.id],
  );

  useEffect(() => {
    if (!organization?.id) {
      setRole("Owner");
      setLoading(false);
      return;
    }

    const syncCached = getCachedWorkspaceRole(organization.id, user?.id);
    if (syncCached) {
      setRole(syncCached);
    }
    fetchAuthoritativeRole(false);
  }, [organization?.id, user?.id, fetchAuthoritativeRole]);

  useEffect(() => {
    if (!socket || !organization?.id) return;
    const handleRoleUpdated = () => {
      clearApiCache(`/workspaces/${organization.id}/members`);
      if (typeof window !== "undefined") {
        try {
          localStorage.removeItem(`kriri:cache:members:${organization.id}`);
        } catch {
          // Ignore storage error
        }
      }
      fetchAuthoritativeRole(true);
    };

    socket.on?.("MEMBER_ROLE_UPDATED", handleRoleUpdated);
    return () => {
      socket.off?.("MEMBER_ROLE_UPDATED", handleRoleUpdated);
    };
  }, [socket, organization?.id, fetchAuthoritativeRole]);

  return useMemo(() => {
    const normalizedRole = normalizeWorkspaceRole(role) || "Viewer";
    return {
      role: normalizedRole,
      normalizedRole,
      roleDefinition: getWorkspaceRoleDefinition(normalizedRole),
      workspace,
      loading,
      isGuest: isGuestRole(normalizedRole),
      isViewer: isViewerRole(normalizedRole),
      isReadOnly: isReadOnlyRole(normalizedRole),
      canManageProjects: canUserManageProjects(normalizedRole),
      canManageIssues: canUserManageIssues(normalizedRole),
      canComment: canUserComment(normalizedRole),
      canManageMilestones: canUserManageMilestones(normalizedRole),
      canDeleteProjects: canUserDeleteProjects(normalizedRole),
      canViewAnalytics: canUserViewAnalytics(normalizedRole),
      canViewTeam: canUserViewTeam(normalizedRole),
      canUseAIReadOnly: canUserUseAIReadOnly(normalizedRole),
      canUseAIWrite: canUserUseAIWrite(normalizedRole),
      canViewWorkspaceSettings: canUserViewWorkspaceSettings(normalizedRole),
      canManageWorkspaceSettings: canUserManageWorkspaceSettings(normalizedRole),
      canManageTeam: canUserManageTeam(normalizedRole),
      refreshRole: () => fetchAuthoritativeRole(true),
    };
  }, [role, workspace, loading, fetchAuthoritativeRole]);
}

export default useWorkspaceRole;
