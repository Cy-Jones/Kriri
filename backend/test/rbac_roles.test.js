const { test } = require("node:test");
const assert = require("node:assert/strict");
const db = require("../src/config/database");
const projectController = require("../src/controllers/project.controller");
const taskController = require("../src/controllers/task.controller");
const commentController = require("../src/controllers/comment.controller");
const milestoneController = require("../src/controllers/milestone.controller");
const workspaceController = require("../src/controllers/workspace.controller");
const aiController = require("../src/controllers/ai.controller");
const { requireMinimumRole } = require("../src/middleware/auth.middleware");

const workspaceRoutes = require("../src/routes/workspace.routes");
const projectRoutes = require("../src/routes/project.routes");
const taskRoutes = require("../src/routes/task.routes");
const milestoneRoutes = require("../src/routes/milestone.routes");
const commentRoutes = require("../src/routes/comment.routes");
const aiRoutes = require("../src/routes/ai.routes");

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
};

/**
 * Finds the matching Express route layer and runs every middleware before the controller
 * (skipping verifyToken if we inject req.user / req.workspace / req.workspaceRole directly).
 */
const runRouteMiddlewaresForRole = (router, method, path, role) => {
  const normalizedMethod = method.toLowerCase();
  const layer = router.stack.find(
    (l) =>
      l.route &&
      l.route.path === path &&
      l.route.methods[normalizedMethod],
  );
  assert.ok(layer, `Expected route ${method.toUpperCase()} ${path} to exist`);

  const req = {
    workspace: { id: 999 },
    workspaceRole: role,
  };
  const res = createMockRes();
  const handlers = layer.route.stack.map((s) => s.handle);
  // Stop right before the final controller handler so we only verify RBAC middleware
  const middlewares = handlers.slice(0, -1);

  let passedAll = true;
  for (const mw of middlewares) {
    let nextCalled = false;
    mw(req, res, () => {
      nextCalled = true;
    });
    if (!nextCalled) {
      passedAll = false;
      break;
    }
  }
  return { passedAll, statusCode: res.statusCode, body: res.body };
};

test("RBAC Routes & Role Enforcement Suite", async (t) => {
  await t.test("Route middleware matrix enforces Viewer & Guest rules", () => {
    // Guest can read basic workspace/issues/projects/comments/milestones (scoped inside controllers)
    for (const [router, method, path] of [
      [workspaceRoutes, "get", "/current"],
      [workspaceRoutes, "get", "/current/summary"],
      [workspaceRoutes, "get", "/current/notifications"],
      [projectRoutes, "get", "/"],
      [projectRoutes, "get", "/:id"],
      [taskRoutes, "get", "/"],
      [taskRoutes, "get", "/:id"],
      [milestoneRoutes, "get", "/project/:projectId"],
      [commentRoutes, "get", "/task/:taskId"],
    ]) {
      const check = runRouteMiddlewaresForRole(router, method, path, "Guest");
      assert.equal(
        check.passedAll,
        true,
        `Guest should pass route gate for ${method.toUpperCase()} ${path}`,
      );
    }

    // Guest is strictly blocked from Team directory, Analytics, and AI
    for (const [router, method, path] of [
      [workspaceRoutes, "get", "/:id/members"],
      [workspaceRoutes, "get", "/current/analytics"],
      [workspaceRoutes, "get", "/current/analytics/drilldown"],
      [aiRoutes, "post", "/chat"],
      [aiRoutes, "post", "/stream"],
      [aiRoutes, "post", "/tools/execute"],
    ]) {
      const check = runRouteMiddlewaresForRole(router, method, path, "Guest");
      assert.equal(check.passedAll, false);
      assert.equal(
        check.statusCode,
        403,
        `Guest must receive 403 for ${method.toUpperCase()} ${path}`,
      );
    }

    // Viewer can read Team directory, Analytics, and read-only AI endpoints
    for (const [router, method, path] of [
      [workspaceRoutes, "get", "/:id/members"],
      [workspaceRoutes, "get", "/current/analytics"],
      [workspaceRoutes, "get", "/current/analytics/drilldown"],
      [aiRoutes, "post", "/chat"],
      [aiRoutes, "post", "/stream"],
      [aiRoutes, "get", "/conversations"],
    ]) {
      const check = runRouteMiddlewaresForRole(router, method, path, "Viewer");
      assert.equal(
        check.passedAll,
        true,
        `Viewer should pass route gate for ${method.toUpperCase()} ${path}`,
      );
    }

    // Both Viewer and Guest are blocked from EVERY issue, project, comment, milestone, AI-write & setting mutation
    for (const role of ["Viewer", "Guest"]) {
      for (const [router, method, path] of [
        [taskRoutes, "put", "/:id"],
        [taskRoutes, "post", "/"],
        [taskRoutes, "delete", "/:id"],
        [taskRoutes, "post", "/:id/subtasks"],
        [taskRoutes, "post", "/:id/dependencies"],
        [commentRoutes, "post", "/"],
        [commentRoutes, "post", "/task/:taskId"],
        [projectRoutes, "post", "/"],
        [projectRoutes, "put", "/:id"],
        [projectRoutes, "delete", "/:id"],
        [milestoneRoutes, "post", "/"],
        [milestoneRoutes, "put", "/:id"],
        [workspaceRoutes, "patch", "/current"],
        [workspaceRoutes, "put", "/:id/members/:userId/role"],
        [aiRoutes, "post", "/projects/blueprint"],
        [aiRoutes, "post", "/tasks/generate"],
        [aiRoutes, "post", "/documents"],
      ]) {
        const check = runRouteMiddlewaresForRole(router, method, path, role);
        assert.equal(check.passedAll, false);
        assert.equal(
          check.statusCode,
          403,
          `${role} must receive 403 for ${method.toUpperCase()} ${path}`,
        );
      }
    }
  });

  // Setup isolated multi-user DB fixture for Guest scoping vs Viewer visibility
  const stamp = Date.now();
  const ownerRes = await db.query(
    "INSERT INTO users (clerk_user_id, name, email) VALUES ($1, $2, $3) RETURNING *",
    [`rbac_owner_${stamp}`, "RBAC Owner", `rbac_owner_${stamp}@test.com`],
  );
  const owner = ownerRes.rows[0];

  const guestRes = await db.query(
    "INSERT INTO users (clerk_user_id, name, email) VALUES ($1, $2, $3) RETURNING *",
    [`rbac_guest_${stamp}`, "RBAC Guest", `rbac_guest_${stamp}@test.com`],
  );
  const guest = guestRes.rows[0];

  const wsRes = await db.query(
    "INSERT INTO workspaces (name, slug, owner_id) VALUES ($1, $2, $3) RETURNING *",
    ["RBAC Scope WS", `rbac-ws-${stamp}`, owner.id],
  );
  const ws = wsRes.rows[0];

  await db.query(
    "INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'Owner'), ($1, $3, 'Guest')",
    [ws.id, owner.id, guest.id],
  );

  const projAllowedRes = await db.query(
    "INSERT INTO projects (workspace_id, owner_id, lead_id, name, slug, identifier, status, health) VALUES ($1, $2, $2, 'Shared Guest Project', $3, 'SGP', 'In Progress', 'On Track') RETURNING *",
    [ws.id, owner.id, `sgp-${stamp}`],
  );
  const projAllowed = projAllowedRes.rows[0];

  const projSecretRes = await db.query(
    "INSERT INTO projects (workspace_id, owner_id, lead_id, name, slug, identifier, status, health) VALUES ($1, $2, $2, 'Internal Only Project', $3, 'IOP', 'In Progress', 'On Track') RETURNING *",
    [ws.id, owner.id, `iop-${stamp}`],
  );
  const projSecret = projSecretRes.rows[0];

  const taskAllowedRes = await db.query(
    "INSERT INTO tasks (project_id, title, status, priority, assignee_id, reporter_id) VALUES ($1, 'Assigned Guest Task', 'Todo', 'Medium', $2, $3) RETURNING *",
    [projAllowed.id, guest.id, owner.id],
  );
  const taskAllowed = taskAllowedRes.rows[0];

  const taskUnassignedSameProjRes = await db.query(
    "INSERT INTO tasks (project_id, title, status, priority, assignee_id, reporter_id) VALUES ($1, 'Other Task Same Project', 'Todo', 'Low', $2, $2) RETURNING *",
    [projAllowed.id, owner.id],
  );
  const taskUnassignedSameProj = taskUnassignedSameProjRes.rows[0];

  const taskSecretRes = await db.query(
    "INSERT INTO tasks (project_id, title, status, priority, assignee_id, reporter_id) VALUES ($1, 'Secret Internal Task', 'In Progress', 'High', $2, $2) RETURNING *",
    [projSecret.id, owner.id],
  );
  const taskSecret = taskSecretRes.rows[0];

  await db.query(
    "INSERT INTO comments (task_id, user_id, content) VALUES ($1, $2, 'Allowed guest comment'), ($3, $2, 'Secret comment')",
    [taskAllowed.id, owner.id, taskSecret.id],
  );

  await db.query(
    "INSERT INTO milestones (project_id, name, status) VALUES ($1, 'Shared Milestone', 'Pending'), ($2, 'Secret Milestone', 'Pending')",
    [projAllowed.id, projSecret.id],
  );

  try {
    await t.test("Guest only sees projects and tasks in assigned/shared scope", async () => {
      const guestReq = (extra = {}) => ({
        workspace: { id: ws.id },
        user: { id: guest.id },
        workspaceRole: "Guest",
        query: {},
        params: {},
        ...extra,
      });

      const projRes = createMockRes();
      await projectController.getAllProjects(guestReq(), projRes);
      assert.equal(projRes.statusCode, 200);
      assert.equal(projRes.body.length, 1);
      assert.equal(projRes.body[0].id, projAllowed.id);

      const tasksRes = createMockRes();
      await taskController.getAllTasks(guestReq(), tasksRes);
      assert.equal(tasksRes.statusCode, 200);
      assert.equal(tasksRes.body.length, 1);
      assert.equal(tasksRes.body[0].id, taskAllowed.id);

      // Summary counts must reflect scoped items, not whole workspace
      const summaryRes = createMockRes();
      await workspaceController.getCurrentWorkspaceSummary(guestReq(), summaryRes);
      assert.equal(summaryRes.statusCode, 200);
      assert.equal(summaryRes.body.activeProjectCount, 1);
      assert.equal(summaryRes.body.statusDistribution.total, 1);
    });

    await t.test("Guest receives 403 on out-of-scope project, task, comments, and milestones", async () => {
      const guestReq = (params) => ({
        workspace: { id: ws.id },
        user: { id: guest.id },
        workspaceRole: "Guest",
        params,
      });

      const secretProjRes = createMockRes();
      await projectController.getProjectById(guestReq({ id: String(projSecret.id) }), secretProjRes);
      assert.equal(secretProjRes.statusCode, 403);

      const secretTaskRes = createMockRes();
      await taskController.getTaskById(guestReq({ id: String(taskSecret.id) }), secretTaskRes);
      assert.equal(secretTaskRes.statusCode, 403);

      // Even in projAllowed, Guest is NOT in project_members/lead/owner so taskUnassignedSameProj is 403
      const sameProjUnassignedRes = createMockRes();
      await taskController.getTaskById(
        guestReq({ id: String(taskUnassignedSameProj.id) }),
        sameProjUnassignedRes,
      );
      assert.equal(sameProjUnassignedRes.statusCode, 403);

      const secretCommentsRes = createMockRes();
      await commentController.getTaskComments(guestReq({ taskId: String(taskSecret.id) }), secretCommentsRes);
      assert.equal(secretCommentsRes.statusCode, 403);

      const secretMilestoneRes = createMockRes();
      await milestoneController.getProjectMilestones(
        guestReq({ projectId: String(projSecret.id) }),
        secretMilestoneRes,
      );
      assert.equal(secretMilestoneRes.statusCode, 403);

      // Assigned task & shared project remain accessible
      const allowedTaskRes = createMockRes();
      await taskController.getTaskById(guestReq({ id: String(taskAllowed.id) }), allowedTaskRes);
      assert.equal(allowedTaskRes.statusCode, 200);
      assert.equal(allowedTaskRes.body.id, taskAllowed.id);

      const allowedCommentsRes = createMockRes();
      await commentController.getTaskComments(guestReq({ taskId: String(taskAllowed.id) }), allowedCommentsRes);
      assert.equal(allowedCommentsRes.statusCode, 200);
      assert.equal(allowedCommentsRes.body.length, 1);
    });

    await t.test("Viewer sees entire workspace and AI executeTool blocks Viewer writes", async () => {
      const viewerReq = {
        workspace: { id: ws.id },
        user: { id: guest.id },
        workspaceRole: "Viewer",
        query: {},
        params: {},
      };

      const projRes = createMockRes();
      await projectController.getAllProjects(viewerReq, projRes);
      assert.equal(projRes.statusCode, 200);
      assert.equal(projRes.body.length, 2);

      const tasksRes = createMockRes();
      await taskController.getAllTasks(viewerReq, tasksRes);
      assert.equal(tasksRes.statusCode, 200);
      assert.equal(tasksRes.body.length, 3);

      const aiWriteRes = createMockRes();
      await aiController.executeTool(
        {
          workspace: { id: ws.id },
          user: { id: guest.id },
          workspaceRole: "Viewer",
          body: {
            tool_name: "update_task",
            tool_args: { task_id: taskAllowed.id, status: "Done" },
            is_approved: true,
          },
        },
        aiWriteRes,
      );
      assert.equal(aiWriteRes.statusCode, 403);

      const aiCreateRes = createMockRes();
      await aiController.executeTool(
        {
          workspace: { id: ws.id },
          user: { id: guest.id },
          workspaceRole: "Viewer",
          body: {
            tool_name: "create_task",
            tool_args: { project_id: projAllowed.id, title: "Should fail" },
            is_approved: true,
          },
        },
        aiCreateRes,
      );
      assert.equal(aiCreateRes.statusCode, 403);
    });

    await t.test("updateCurrentWorkspace accepts Guest as default_member_role", async () => {
      const res = createMockRes();
      await workspaceController.updateCurrentWorkspace(
        {
          workspace: { id: ws.id },
          user: { id: owner.id },
          workspaceRole: "Owner",
          body: { default_member_role: "guest" },
        },
        res,
      );
      assert.equal(res.statusCode, 200);
      assert.equal(res.body.default_member_role, "Guest");
    });

    await t.test("requireMinimumRole normalizes case-insensitive Viewer and Guest roles", () => {
      const mw = requireMinimumRole("Member");
      const rViewer = createMockRes();
      mw({ workspace: { id: ws.id }, workspaceRole: "viewer" }, rViewer, () => {});
      assert.equal(rViewer.statusCode, 403);

      const rGuest = createMockRes();
      mw({ workspace: { id: ws.id }, workspaceRole: "guest" }, rGuest, () => {});
      assert.equal(rGuest.statusCode, 403);
    });
  } finally {
    await db.query("DELETE FROM workspaces WHERE id = $1", [ws.id]).catch(() => {});
    await db.query("DELETE FROM users WHERE id = ANY($1::int[])", [[owner.id, guest.id]]).catch(() => {});
  }
});
