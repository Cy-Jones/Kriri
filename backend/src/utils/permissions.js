const db = require("../config/database");

const WORKSPACE_ROLE_HIERARCHY = {
  Owner: 70,
  Admin: 60,
  "Project Manager": 50,
  "Team Lead": 40,
  Member: 30,
  Viewer: 20,
  Guest: 10,
};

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

/**
 * Normalizes any workspace role string into its canonical title-case name.
 */
const normalizeWorkspaceRole = (role) => {
  if (!role) return null;
  const raw = String(role).trim();
  if (!raw) return null;
  return CANONICAL_ROLE_MAP[raw.toLowerCase()] || null;
};

const normalizeRole = normalizeWorkspaceRole;

const getRoleLevel = (role) => {
  const canonical = normalizeWorkspaceRole(role);
  return canonical ? WORKSPACE_ROLE_HIERARCHY[canonical] || 0 : 0;
};

const isAtLeastRole = (role, minimumRole) =>
  getRoleLevel(role) >= getRoleLevel(minimumRole);

const isGuestRole = (role) => normalizeWorkspaceRole(role) === "Guest";

const isViewerRole = (role) => normalizeWorkspaceRole(role) === "Viewer";

const isGuestRequest = (req) => isGuestRole(req?.workspaceRole);

/**
 * SQL predicate scoping project visibility for Guest collaborators.
 * Guests can view a project if they lead/own it, belong to project_members,
 * or are assigned/reported on at least one task inside that project.
 */
const getGuestProjectPredicate = (projectAlias = "p", userIdParam = "$2") => `(
  ${projectAlias}.lead_id = ${userIdParam}
  OR ${projectAlias}.owner_id = ${userIdParam}
  OR EXISTS (
    SELECT 1
    FROM project_members pm_scope
    WHERE pm_scope.project_id = ${projectAlias}.id
      AND pm_scope.user_id = ${userIdParam}
  )
  OR EXISTS (
    SELECT 1
    FROM tasks t_scope
    WHERE t_scope.project_id = ${projectAlias}.id
      AND (t_scope.assignee_id = ${userIdParam} OR t_scope.reporter_id = ${userIdParam})
  )
)`;

/**
 * SQL predicate scoping task visibility for Guest collaborators.
 * Guests can view tasks directly assigned to or reported by them,
 * tasks inside projects where they are lead/owner/project_member,
 * and subtasks of tasks assigned to or reported by them.
 */
const getGuestTaskPredicate = (
  taskAlias = "t",
  projectAlias = "p",
  userIdParam = "$2",
) => `(
  ${taskAlias}.assignee_id = ${userIdParam}
  OR ${taskAlias}.reporter_id = ${userIdParam}
  OR ${projectAlias}.lead_id = ${userIdParam}
  OR ${projectAlias}.owner_id = ${userIdParam}
  OR EXISTS (
    SELECT 1
    FROM project_members pm_scope
    WHERE pm_scope.project_id = ${projectAlias}.id
      AND pm_scope.user_id = ${userIdParam}
  )
  OR EXISTS (
    SELECT 1
    FROM tasks pt_scope
    WHERE pt_scope.id = ${taskAlias}.parent_task_id
      AND (pt_scope.assignee_id = ${userIdParam} OR pt_scope.reporter_id = ${userIdParam})
  )
)`;

/**
 * Checks if a project exists in the workspace and whether a Guest can read it.
 */
const canGuestAccessProject = async ({ projectIdOrSlug, workspaceId, userId }) => {
  const raw = String(projectIdOrSlug ?? "").trim();
  const isNumeric = /^\d+$/.test(raw);
  const { rows } = await db.query(
    `SELECT
       p.id,
       ${getGuestProjectPredicate("p", "$4")} AS has_guest_access
     FROM projects p
     WHERE (p.id = $1 OR p.identifier = $2 OR p.slug = $2)
       AND p.workspace_id = $3`,
    [isNumeric ? parseInt(raw, 10) : -1, raw, workspaceId, userId],
  );

  if (rows.length === 0) {
    return { exists: false, allowed: false, projectId: null };
  }

  return {
    exists: true,
    allowed: Boolean(rows[0].has_guest_access),
    projectId: rows[0].id,
  };
};

/**
 * Checks if a task exists in the workspace and whether a Guest can read it.
 */
const canGuestAccessTask = async ({ taskId, workspaceId, userId }) => {
  const numericTaskId = parseInt(taskId, 10);
  if (!Number.isFinite(numericTaskId)) {
    return { exists: false, allowed: false, taskId: null, projectId: null };
  }

  const { rows } = await db.query(
    `SELECT
       t.id,
       t.project_id,
       ${getGuestTaskPredicate("t", "p", "$3")} AS has_guest_access
     FROM tasks t
     JOIN projects p ON t.project_id = p.id
     WHERE t.id = $1
       AND p.workspace_id = $2`,
    [numericTaskId, workspaceId, userId],
  );

  if (rows.length === 0) {
    return { exists: false, allowed: false, taskId: null, projectId: null };
  }

  return {
    exists: true,
    allowed: Boolean(rows[0].has_guest_access),
    taskId: rows[0].id,
    projectId: rows[0].project_id,
  };
};

/**
 * Request-level project read access check. Zero extra DB queries for non-Guests.
 */
const canAccessProjectForRequest = async (req, projectIdOrSlug) => {
  if (!isGuestRequest(req)) {
    return { exists: true, allowed: true, projectId: projectIdOrSlug };
  }
  return canGuestAccessProject({
    projectIdOrSlug,
    workspaceId: req.workspace?.id,
    userId: req.user?.id,
  });
};

/**
 * Request-level task read access check. Zero extra DB queries for non-Guests.
 */
const canAccessTaskForRequest = async (req, taskId) => {
  if (!isGuestRequest(req)) {
    return { exists: true, allowed: true, taskId, projectId: null };
  }
  return canGuestAccessTask({
    taskId,
    workspaceId: req.workspace?.id,
    userId: req.user?.id,
  });
};

module.exports = {
  WORKSPACE_ROLE_HIERARCHY,
  normalizeWorkspaceRole,
  normalizeRole,
  getRoleLevel,
  isAtLeastRole,
  isGuestRole,
  isViewerRole,
  isGuestRequest,
  getGuestProjectVisibilityClause: getGuestProjectPredicate,
  getGuestTaskVisibilityClause: getGuestTaskPredicate,
  getGuestProjectPredicate,
  getGuestTaskPredicate,
  canGuestAccessProject,
  canGuestAccessTask,
  canAccessProjectForRequest,
  canAccessTaskForRequest,
};
