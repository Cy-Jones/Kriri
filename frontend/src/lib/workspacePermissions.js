import { api } from "./api.js";

export const WORKSPACE_ROLE_ORDER = [
  "Owner",
  "Admin",
  "Project Manager",
  "Team Lead",
  "Member",
  "Viewer",
  "Guest",
];

const CANONICAL_ROLE_MAP = {
  owner: "Owner",
  "org:owner": "Owner",
  admin: "Admin",
  "org:admin": "Admin",
  "project manager": "Project Manager",
  project_manager: "Project Manager",
  projectmanager: "Project Manager",
  "team lead": "Team Lead",
  team_lead: "Team Lead",
  teamlead: "Team Lead",
  member: "Member",
  "org:member": "Member",
  viewer: "Viewer",
  guest: "Guest",
};

export const ROLE_DEFINITIONS = {
  Owner: {
    label: "Owner",
    shortDescription: "Full workspace control, billing & ownership transfer",
    summary:
      "Has unrestricted access across all workspace projects, issues, members, AI actions, and destructive workspace settings.",
    scope: "Entire workspace",
    can: [
      "Manage all workspace settings, ownership transfer, and deletion",
      "Assign or change any member role including Admin and Owner",
      "Create, edit, approve, and delete all projects, milestones, and issues",
      "Full read/write access to KRIRI AI Assistant and Analytics",
    ],
    cannot: [],
  },
  Admin: {
    label: "Admin",
    shortDescription: "Manage members, roles, workspace settings & all work",
    summary:
      "Full operational and administrative control over team roles, workspace preferences, projects, issues, and analytics.",
    scope: "Entire workspace",
    can: [
      "Update workspace settings, invite members, and assign member roles",
      "Create, edit, and delete projects, milestones, and issues",
      "Post comments and collaborate in Inbox threads",
      "Full read/write access to KRIRI AI Assistant and Analytics",
    ],
    cannot: ["Delete the workspace or demote the last Owner"],
  },
  "Project Manager": {
    label: "Project Manager",
    shortDescription: "Manage projects, milestones, issues & team execution",
    summary:
      "Owns delivery structure across projects and milestones while managing issues and workflows across the workspace.",
    scope: "Entire workspace",
    can: [
      "Create, edit, and delete projects and milestones",
      "Create, edit, drag, prioritize, assign, and delete issues",
      "Post comments and use KRIRI AI Assistant in read/write mode",
      "View Analytics and Team directory",
    ],
    cannot: ["Modify workspace-level Admin settings or change team roles"],
  },
  "Team Lead": {
    label: "Team Lead",
    shortDescription: "Lead delivery, organize issues & manage team projects",
    summary:
      "Coordinates project execution, issue triage, comments, and team collaboration across the workspace.",
    scope: "Entire workspace",
    can: [
      "Create and update projects and all project issues",
      "Drag issues on Kanban, update statuses, priorities, and assignees",
      "Post comments and use KRIRI AI Assistant in read/write mode",
      "View Analytics and Team directory",
    ],
    cannot: [
      "Delete projects or manage milestone schedules",
      "Modify workspace settings or change member roles",
    ],
  },
  Member: {
    label: "Member",
    shortDescription: "Create and edit projects, issues, comments & AI actions",
    summary:
      "Standard collaborator who creates, edits, comments on, and tracks issues and projects across the workspace.",
    scope: "Entire workspace",
    can: [
      "Create and edit projects and issues across the workspace",
      "Update issue status, priority, assignee, dates, subtasks, and dependencies",
      "Post comments and collaborate in Inbox threads",
      "Use KRIRI AI Assistant in read-only or read/write mode",
    ],
    cannot: [
      "Delete projects or create/edit milestones",
      "Modify workspace settings or member roles",
    ],
  },
  Viewer: {
    label: "Viewer",
    shortDescription: "Read-only workspace observer (cannot edit or comment)",
    summary:
      "Has workspace-wide visibility to follow projects, issues, boards, analytics, and team status without making any edits.",
    scope: "Entire workspace (read-only)",
    can: [
      "View all workspace projects, milestones, issues, Kanban board, and comments",
      "View Dashboard metrics, Analytics charts, and Team directory",
      "View and mark, snooze, or dismiss your own Inbox notifications",
      "Ask KRIRI AI questions in strictly read-only mode",
    ],
    cannot: [
      "Create, edit, drag, or delete issues, projects, or milestones",
      "Change issue status, priority, assignee, labels, progress, or due dates",
      "Post comments or send replies in Inbox threads",
      "Execute workspace mutations through KRIRI AI or change settings",
    ],
  },
  Guest: {
    label: "Guest",
    shortDescription:
      "Scoped external collaborator (assigned or shared items only, read-only)",
    summary:
      "Restricted external collaborator with read-only access limited strictly to issues and projects assigned or shared with them.",
    scope: "Assigned or shared items only (read-only)",
    can: [
      "View only issues assigned to or reported by you (or inside shared projects)",
      "View only projects you lead, own, belong to, or have tasks in",
      "View milestones and comments belonging to your accessible items",
      "View and manage your own Inbox notifications",
    ],
    cannot: [
      "Browse unshared workspace projects, issues, comments, or milestones",
      "Create, edit, drag, or delete any issue, project, milestone, or comment",
      "Change issue status, priority, assignee, or dates",
      "Access Analytics, Team directory, KRIRI AI Assistant, or Workspace settings",
    ],
  },
};

export function normalizeWorkspaceRole(role) {
  if (!role || typeof role !== "string") return null;
  const trimmed = role.trim();
  if (!trimmed) return null;
  return CANONICAL_ROLE_MAP[trimmed.toLowerCase()] || null;
}

export function getWorkspaceRoleDefinition(role) {
  const canonical = normalizeWorkspaceRole(role) || "Member";
  return ROLE_DEFINITIONS[canonical] || ROLE_DEFINITIONS.Member;
}

export function isGuestRole(role) {
  return normalizeWorkspaceRole(role) === "Guest";
}

export function isViewerRole(role) {
  return normalizeWorkspaceRole(role) === "Viewer";
}

export function isReadOnlyRole(role) {
  const canonical = normalizeWorkspaceRole(role);
  return canonical === "Viewer" || canonical === "Guest";
}

function getRoleCacheStorageKey(organizationId, userId) {
  const orgPart = organizationId ? String(organizationId) : "personal";
  const userPart = userId ? String(userId) : "anon";
  return `kriri:cache:role:${orgPart}:${userPart}`;
}

export function getCachedWorkspaceRole(organizationId, userId) {
  if (!organizationId) return "Owner";

  const currentWs = api.getCached("/workspaces/current");
  if (
    currentWs?.role &&
    (!currentWs.clerk_org_id || currentWs.clerk_org_id === organizationId)
  ) {
    const normalized = normalizeWorkspaceRole(currentWs.role);
    if (normalized) return normalized;
  }

  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(
        getRoleCacheStorageKey(organizationId, userId),
      );
      const normalized = normalizeWorkspaceRole(stored);
      if (normalized) return normalized;
    } catch {
      // Ignore localStorage read errors
    }
  }
  return null;
}

export function setCachedWorkspaceRole(organizationId, userId, role) {
  const normalized = normalizeWorkspaceRole(role);
  if (!organizationId || !normalized || typeof window === "undefined") return;
  try {
    localStorage.setItem(
      getRoleCacheStorageKey(organizationId, userId),
      normalized,
    );
  } catch {
    // Ignore localStorage write errors
  }
}

/**
 * Read cached workspace members synchronously from in-memory API cache
 * or localStorage so navigating back to a view does not flicker permissions.
 */
export function getCachedWorkspaceMembers(organizationId) {
  if (!organizationId) return [];
  const fromApi = api.getCached(`/workspaces/${organizationId}/members`);
  if (Array.isArray(fromApi)) return fromApi;
  if (Array.isArray(fromApi?.data?.members)) return fromApi.data.members;
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(
        `kriri:cache:members:${organizationId}`,
      );
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore malformed localStorage cache entries
    }
  }
  return [];
}

/**
 * Resolve the signed-in user's workspace role from authoritative server workspace
 * context first, then workspace member records, falling back to Clerk membership role.
 */
export function resolveWorkspaceUserRole({
  workspace = null,
  members = [],
  user = null,
  organization = null,
  membership = null,
}) {
  if (workspace?.role) {
    const serverRole = normalizeWorkspaceRole(workspace.role);
    if (serverRole) return serverRole;
  }

  if (!organization) return "Owner";

  if (Array.isArray(members) && members.length > 0 && user) {
    const email = (
      user.primaryEmailAddress?.emailAddress ||
      user.emailAddresses?.[0]?.emailAddress ||
      ""
    ).toLowerCase();
    const matched = members.find(
      (m) =>
        (user.id &&
          (m.clerk_user_id === user.id || String(m.id) === String(user.id))) ||
        (email && m.email && m.email.toLowerCase() === email),
    );
    if (matched?.role) {
      return normalizeWorkspaceRole(matched.role) || matched.role;
    }
  }

  const clerkRole = (membership?.role || "").toLowerCase();
  if (clerkRole.includes("owner") || clerkRole === "org:admin") return "Owner";
  if (clerkRole.includes("admin")) return "Admin";
  if (clerkRole.includes("member")) return "Member";
  return null;
}

/**
 * Workspace members can create and edit projects unless explicitly Viewer or Guest.
 * Defaults to true while role loads so controls do not vanish unnecessarily.
 */
export function canUserManageProjects(role) {
  const normalized = (role || "").trim().toLowerCase();
  return normalized !== "guest" && normalized !== "viewer";
}

export function canUserManageIssues(role) {
  return canUserManageProjects(role);
}

export function canUserComment(role) {
  return canUserManageProjects(role);
}

export function canUserManageMilestones(role) {
  const canonical = normalizeWorkspaceRole(role);
  if (!canonical) return false;
  return (
    canonical === "Owner" ||
    canonical === "Admin" ||
    canonical === "Project Manager"
  );
}

export function canUserDeleteProjects(role) {
  return canUserManageMilestones(role);
}

export function canUserViewAnalytics(role) {
  return !isGuestRole(role);
}

export function canUserViewTeam(role) {
  return !isGuestRole(role);
}

export function canUserUseAIReadOnly(role) {
  return !isGuestRole(role);
}

export function canUserUseAIWrite(role) {
  return canUserManageProjects(role);
}

export function canUserViewWorkspaceSettings(role) {
  return !isGuestRole(role);
}

export function canUserManageWorkspaceSettings(role) {
  const canonical = normalizeWorkspaceRole(role);
  return canonical === "Owner" || canonical === "Admin";
}

export function canUserManageTeam(role) {
  return canUserManageWorkspaceSettings(role);
}
