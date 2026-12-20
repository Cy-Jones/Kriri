const { test } = require("node:test");
const assert = require("node:assert");
const db = require("../src/config/database");
const projectController = require("../src/controllers/project.controller");
const taskController = require("../src/controllers/task.controller");
const commentController = require("../src/controllers/comment.controller");
const workspaceController = require("../src/controllers/workspace.controller");

test("KRIRI Backend & Database Optimization Suite", async (t) => {
  // 1. Setup isolated test data
  const userRes = await db.query(
    "INSERT INTO users (clerk_user_id, name, email) VALUES ($1, $2, $3) ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name RETURNING *",
    [`clerk_test_opt_${Date.now()}`, "Optimization Tester", `opt_${Date.now()}@test.com`],
  );
  const user = userRes.rows[0];

  const wsRes = await db.query(
    "INSERT INTO workspaces (name, slug, owner_id) VALUES ($1, $2, $3) RETURNING *",
    ["Opt Workspace", `opt-ws-${Date.now()}`, user.id],
  );
  const ws = wsRes.rows[0];

  const projRes = await db.query(
    "INSERT INTO projects (workspace_id, name, slug, identifier, lead_id, status, health) VALUES ($1, 'Opt Project', $2, 'OPT', $3, 'In Progress', 'On Track') RETURNING *",
    [ws.id, `opt-proj-${Date.now()}`, user.id],
  );
  const proj = projRes.rows[0];

  const taskRes = await db.query(
    "INSERT INTO tasks (project_id, title, description, status, priority, due_date, assignee_id, reporter_id) VALUES ($1, 'Opt Task Title', 'A massive 10KB rich markdown description that should not be in bulk list', 'In Progress', 'High', NOW() + INTERVAL '2 days', $2, $3) RETURNING *",
    [proj.id, user.id, user.id],
  );
  const task = taskRes.rows[0];

  await t.test("1. getAllProjects scopes CTEs to active workspace and populates joined lead", async () => {
    let projectsData = null;
    const req = {
      workspace: { id: ws.id },
    };
    const res = {
      json: (data) => {
        projectsData = data;
      },
      status: () => res,
    };

    await projectController.getAllProjects(req, res);

    assert.ok(Array.isArray(projectsData));
    assert.strictEqual(projectsData.length, 1);
    const p = projectsData[0];
    assert.strictEqual(p.id, proj.id);
    assert.strictEqual(p.issue_count, 1);
    assert.ok(p.lead, "lead should be populated via LEFT JOIN");
    assert.strictEqual(p.lead.id, user.id);
    assert.strictEqual(p.lead.name, user.name);
    assert.ok(Array.isArray(p.members));
    assert.ok(Array.isArray(p.milestones));
  });

  await t.test("2. getAllTasks omits heavyweight description column from bulk list", async () => {
    let tasksData = null;
    const req = {
      workspace: { id: ws.id },
      query: {},
    };
    const res = {
      json: (data) => {
        tasksData = data;
      },
      status: () => res,
    };

    await taskController.getAllTasks(req, res);

    assert.ok(Array.isArray(tasksData));
    assert.strictEqual(tasksData.length, 1);
    const t = tasksData[0];
    assert.strictEqual(t.id, task.id);
    assert.strictEqual(t.title, "Opt Task Title");
    assert.strictEqual(t.status, "In Progress");
    assert.strictEqual(t.priority, "High");
    assert.strictEqual(t.project_identifier, "OPT");
    assert.strictEqual(t.assignee_name, user.name);
    // Crucial: description must be undefined / omitted to prevent network payload bloat
    assert.strictEqual(t.description, undefined, "description column must be omitted from bulk list");
  });

  await t.test("3. getCurrentWorkspaceSummary returns merged project & task metrics in exact contract", async () => {
    let summaryData = null;
    const req = {
      workspace: { id: ws.id },
      user: { id: user.id },
    };
    const res = {
      json: (data) => {
        summaryData = data;
      },
      status: () => res,
    };

    await workspaceController.getCurrentWorkspaceSummary(req, res);

    assert.ok(summaryData);
    assert.strictEqual(summaryData.activeProjectCount, 1);
    assert.strictEqual(summaryData.stats.inProgress, 1);
    assert.strictEqual(summaryData.stats.totalProjects, 1);
    assert.strictEqual(summaryData.priorityDistribution.totalActive, 1);
    assert.strictEqual(summaryData.priorityDistribution.high, 1);
    assert.strictEqual(summaryData.healthDistribution.onTrack, 1);
    assert.strictEqual(summaryData.healthDistribution.onTrackRate, 100);
    assert.strictEqual(summaryData.myIssues.length, 1);
    assert.strictEqual(summaryData.recentProjects.length, 1);
  });

  await t.test("4. getCurrentWorkspaceAnalytics trims bloated task arrays from velocity response", async () => {
    let analyticsData = null;
    const req = {
      workspace: { id: ws.id },
      user: { id: user.id },
    };
    const res = {
      json: (data) => {
        analyticsData = data;
      },
      status: () => res,
    };

    await workspaceController.getCurrentWorkspaceAnalytics(req, res);

    assert.ok(analyticsData);
    assert.ok(analyticsData.velocity);
    assert.ok(Array.isArray(analyticsData.velocity["7 days"]));

    const bucket7d = analyticsData.velocity["7 days"][0];
    assert.ok(typeof bucket7d.completed === "number");
    assert.ok(typeof bucket7d.created === "number");
    assert.ok(typeof bucket7d.shipped === "number");
    assert.ok(bucket7d.details);
    // Crucial: completedTasks and createdTasks must be empty arrays to prevent multi-megabyte duplication
    assert.deepStrictEqual(bucket7d.details.completedTasks, []);
    assert.deepStrictEqual(bucket7d.details.createdTasks, []);
    assert.ok(bucket7d.startIso);
    assert.ok(bucket7d.endIso);
    assert.ok(analyticsData.statsByRange && analyticsData.statsByRange["7 days"]);
    assert.ok(analyticsData.statusDistribution);
    assert.ok(Array.isArray(analyticsData.priorityCompletion));
    assert.ok(analyticsData.milestoneStats);
    assert.ok(analyticsData.diagnostics);
    assert.ok(analyticsData.diagnostics.cycleTime);
    assert.ok(analyticsData.diagnostics.effort);
    assert.ok(analyticsData.diagnostics.aging);
    assert.ok(analyticsData.diagnostics.blockers);
    assert.ok(Array.isArray(analyticsData.diagnostics.projectsList));
  });

  await t.test("5. getAnalyticsDrilldown queries real database tasks and supports project scoping", async () => {
    let drilldownData = null;
    const now = new Date();
    const start = new Date(now.getTime() - 86400000).toISOString();
    const end = new Date(now.getTime() + 86400000).toISOString();
    const req = {
      workspace: { id: ws.id },
      user: { id: user.id },
      query: { metric: "created", start, end, projectId: String(proj.id) },
    };
    const res = {
      json: (data) => {
        drilldownData = data;
      },
      status: () => res,
    };

    await workspaceController.getAnalyticsDrilldown(req, res);

    assert.ok(drilldownData);
    assert.ok(Array.isArray(drilldownData.tasks));
    assert.strictEqual(drilldownData.tasks.length, 1);
    assert.strictEqual(drilldownData.tasks[0].id, task.id);
    assert.strictEqual(drilldownData.tasks[0].projectIdentifier, "OPT");
  });

  await t.test("6. updateProject creates enriched project_assigned notification without duplicates", async () => {
    const secondClerkId = `clerk_test_lead_${Date.now()}`;
    const secondRes = await db.query(
      "INSERT INTO users (clerk_user_id, name, email) VALUES ($1, $2, $3) RETURNING *",
      [secondClerkId, "Lead Recipient", `lead_${Date.now()}@test.com`],
    );
    const secondUser = secondRes.rows[0];

    try {
      const updateRes = {
        statusCode: 200,
        body: null,
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(data) {
          this.body = data;
        },
      };

      await projectController.updateProject(
        {
          params: { id: String(proj.id) },
          workspace: { id: ws.id },
          user: { id: user.id, name: user.name, clerk_user_id: user.clerk_user_id },
          auth: { userId: user.clerk_user_id },
          body: { lead: { id: secondUser.id } },
        },
        updateRes,
      );

      assert.strictEqual(updateRes.statusCode, 200);
      assert.strictEqual(updateRes.body.lead_id, secondUser.id);

      // Re-saving unchanged lead must not create a duplicate notification
      await projectController.updateProject(
        {
          params: { id: String(proj.id) },
          workspace: { id: ws.id },
          user: { id: user.id, name: user.name, clerk_user_id: user.clerk_user_id },
          auth: { userId: user.clerk_user_id },
          body: { lead: { id: secondUser.id }, status: "In Progress" },
        },
        updateRes,
      );

      let notifications = null;
      await workspaceController.getCurrentWorkspaceNotifications(
        {
          workspace: { id: ws.id },
          user: { id: secondUser.id, clerk_user_id: secondClerkId },
          auth: { userId: secondClerkId },
        },
        {
          json: (data) => {
            notifications = data;
          },
          status: () => ({ json: () => {} }),
        },
      );

      assert.ok(Array.isArray(notifications));
      const projNotifs = notifications.filter(
        (n) => n.entity_type === "project" && n.entity_id === proj.id,
      );
      assert.strictEqual(projNotifs.length, 1);
      assert.strictEqual(projNotifs[0].type, "project_assigned");
      assert.strictEqual(projNotifs[0].project_name, "Opt Project");
      assert.strictEqual(projNotifs[0].project_identifier, "OPT");
      assert.strictEqual(projNotifs[0].project_id, proj.id);
      assert.strictEqual(projNotifs[0].project_lead_name, secondUser.name);
      assert.strictEqual(projNotifs[0].actor_name, user.name);
    } finally {
      await db.query("DELETE FROM notifications WHERE workspace_id = $1", [ws.id]);
      await db.query("DELETE FROM users WHERE id = $1", [secondUser.id]);
    }
  });

  await t.test("7. addComment notifies reporter, assigner admin, and participants in two-way inbox threads", async () => {
    const ts = Date.now();
    const assigneeRes = await db.query(
      "INSERT INTO users (clerk_user_id, name, email) VALUES ($1, $2, $3) RETURNING *",
      [`clerk_test_assignee_${ts}`, "User B Assignee", `assignee_${ts}@test.com`],
    );
    const adminAssignerRes = await db.query(
      "INSERT INTO users (clerk_user_id, name, email) VALUES ($1, $2, $3) RETURNING *",
      [`clerk_test_admin_${ts}`, "User A Admin", `admin_${ts}@test.com`],
    );
    const assigneeUser = assigneeRes.rows[0];
    const adminUser = adminAssignerRes.rows[0];

    // Create a task reported by `user` where `adminUser` reassigns it to `assigneeUser`
    const subTaskRes = await db.query(
      "INSERT INTO tasks (project_id, title, status, priority, reporter_id, assignee_id) VALUES ($1, 'Two-Way Thread Task', 'Todo', 'Medium', $2, $2) RETURNING *",
      [proj.id, user.id],
    );
    const threadTask = subTaskRes.rows[0];

    try {
      const updateTaskRes = {
        statusCode: 200,
        body: null,
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(data) {
          this.body = data;
        },
      };

      await taskController.updateTask(
        {
          params: { id: String(threadTask.id) },
          workspace: { id: ws.id },
          user: { id: adminUser.id, name: adminUser.name, clerk_user_id: adminUser.clerk_user_id },
          auth: { userId: adminUser.clerk_user_id },
          body: { assignee_id: assigneeUser.id },
        },
        updateTaskRes,
      );
      assert.strictEqual(updateTaskRes.statusCode, 200);

      // Assignee (User B) posts a comment
      const commentRes = {
        statusCode: 200,
        body: null,
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(data) {
          this.body = data;
        },
      };

      await commentController.addComment(
        {
          workspace: { id: ws.id },
          user: { id: assigneeUser.id, name: assigneeUser.name, clerk_user_id: assigneeUser.clerk_user_id },
          auth: { userId: assigneeUser.clerk_user_id },
          body: { task_id: threadTask.id, content: "Looks good, please confirm API key scope." },
        },
        commentRes,
      );
      assert.strictEqual(commentRes.statusCode, 201);

      // Both reporter (`user`) and admin assigner (`adminUser`) must receive User B's comment notification
      for (const participant of [user, adminUser]) {
        let inboxRows = null;
        await workspaceController.getCurrentWorkspaceNotifications(
          {
            workspace: { id: ws.id },
            user: participant,
            auth: { userId: participant.clerk_user_id },
          },
          {
            json: (data) => {
              inboxRows = data;
            },
            status: () => ({ json: () => {} }),
          },
        );
        const matches = inboxRows.filter(
          (n) => n.type === "task_comment" && n.entity_type === "task" && n.entity_id === threadTask.id,
        );
        assert.strictEqual(matches.length, 1, `Expected comment notification for ${participant.name}`);
        assert.match(matches[0].message, /please confirm API key scope/);
      }

      // Now Admin User A responds from Inbox via POST /comments -> Assignee User B must receive the reply notification
      await commentController.addComment(
        {
          workspace: { id: ws.id },
          user: { id: adminUser.id, name: adminUser.name, clerk_user_id: adminUser.clerk_user_id },
          auth: { userId: adminUser.clerk_user_id },
          body: { task_id: threadTask.id, content: "Confirmed — use read+write scope." },
        },
        commentRes,
      );
      assert.strictEqual(commentRes.statusCode, 201);

      let assigneeInbox = null;
      await workspaceController.getCurrentWorkspaceNotifications(
        {
          workspace: { id: ws.id },
          user: assigneeUser,
          auth: { userId: assigneeUser.clerk_user_id },
        },
        {
          json: (data) => {
            assigneeInbox = data;
          },
          status: () => ({ json: () => {} }),
        },
      );
      const replyMatches = assigneeInbox.filter(
        (n) => n.type === "task_comment" && n.entity_id === threadTask.id && n.actor_id === adminUser.clerk_user_id,
      );
      assert.strictEqual(replyMatches.length, 1);
      assert.match(replyMatches[0].message, /Confirmed/);
    } finally {
      await db.query("DELETE FROM comments WHERE task_id = $1", [threadTask.id]);
      await db.query("DELETE FROM notifications WHERE workspace_id = $1", [ws.id]);
      await db.query("DELETE FROM tasks WHERE id = $1", [threadTask.id]);
      await db.query("DELETE FROM users WHERE id IN ($1, $2)", [assigneeUser.id, adminUser.id]);
    }
  });

  await t.test("8. addComment strips token markup in notifications and alerts @mentioned members", async () => {
    const ts = Date.now();
    const mentionedRes = await db.query(
      "INSERT INTO users (clerk_user_id, name, email) VALUES ($1, $2, $3) RETURNING *",
      [`clerk_test_mention_${ts}`, "Mentioned Teammate", `mention_${ts}@test.com`],
    );
    const mentionedUser = mentionedRes.rows[0];
    await db.query(
      "INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'Member') ON CONFLICT DO NOTHING",
      [ws.id, mentionedUser.id],
    );

    try {
      const commentRes = {
        statusCode: 200,
        body: null,
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(data) {
          this.body = data;
        },
      };

      await commentController.addComment(
        {
          workspace: { id: ws.id },
          user,
          auth: { userId: user.clerk_user_id },
          body: {
            task_id: task.id,
            content: `Please review [@Opt Project](project:${proj.id}) [@Mentioned Teammate](member:${mentionedUser.id})`,
          },
        },
        commentRes,
      );
      assert.strictEqual(commentRes.statusCode, 201);

      let inboxRows = null;
      await workspaceController.getCurrentWorkspaceNotifications(
        {
          workspace: { id: ws.id },
          user: mentionedUser,
          auth: { userId: mentionedUser.clerk_user_id },
        },
        {
          json: (data) => {
            inboxRows = data;
          },
          status: () => ({ json: () => {} }),
        },
      );
      const mentionNotifs = (inboxRows || []).filter(
        (n) => n.type === "task_comment" && n.entity_id === task.id,
      );
      assert.strictEqual(mentionNotifs.length, 1);
      assert.doesNotMatch(mentionNotifs[0].message, /\[@/);
      assert.match(mentionNotifs[0].message, /@Mentioned Teammate/);
    } finally {
      await db.query("DELETE FROM comments WHERE task_id = $1", [task.id]);
      await db.query("DELETE FROM notifications WHERE workspace_id = $1", [ws.id]);
      await db.query("DELETE FROM workspace_members WHERE workspace_id = $1 AND user_id = $2", [ws.id, mentionedUser.id]);
      await db.query("DELETE FROM users WHERE id = $1", [mentionedUser.id]);
    }
  });

  // Cleanup test data
  await db.query("DELETE FROM notifications WHERE workspace_id = $1", [ws.id]);
  await db.query("DELETE FROM tasks WHERE project_id = $1", [proj.id]);
  await db.query("DELETE FROM projects WHERE id = $1", [proj.id]);
  await db.query("DELETE FROM workspaces WHERE id = $1", [ws.id]);
  await db.query("DELETE FROM users WHERE id = $1", [user.id]);
});
