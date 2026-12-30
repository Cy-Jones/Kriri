const db = require("../config/database");
const { generateWorkspaceSlug } = require("../utils/slug");
const { safeGetIO } = require("../socket");
const {
  isGuestRequest,
  getGuestProjectPredicate,
  getGuestTaskPredicate,
} = require("../utils/permissions");

exports.createWorkspace = async (req, res) => {
  const { name, slug: requestedSlug } = req.body;
  if (!name)
    return res.status(400).json({ error: "Workspace name is required" });

  const owner_id = req.user.id;

  const { getAuth } = require("@clerk/express");
  const { orgId: clerkOrgId } = getAuth(req);

  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");

    let workspace;
    if (clerkOrgId) {
      // Check if this clerk_org_id already has a workspace
      const existingWs = await client.query(
        "SELECT * FROM workspaces WHERE clerk_org_id = $1",
        [clerkOrgId],
      );

      if (existingWs.rows.length > 0) {
        const updateRes = await client.query(
          "UPDATE workspaces SET name = $1 WHERE id = $2 RETURNING *",
          [name, existingWs.rows[0].id],
        );
        workspace = updateRes.rows[0];
      } else {
        const slug = await generateWorkspaceSlug(requestedSlug || name, client);
        const workspaceRes = await client.query(
          "INSERT INTO workspaces (clerk_org_id, name, slug, owner_id) VALUES ($1, $2, $3, $4) RETURNING *",
          [clerkOrgId, name, slug, owner_id],
        );
        workspace = workspaceRes.rows[0];
      }
    } else {
      const slug = await generateWorkspaceSlug(requestedSlug || name, client);
      const workspaceRes = await client.query(
        "INSERT INTO workspaces (name, slug, owner_id) VALUES ($1, $2, $3) RETURNING *",
        [name, slug, owner_id],
      );
      workspace = workspaceRes.rows[0];
    }

    // Add owner as Owner member
    await client.query(
      "INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
      [workspace.id, owner_id, "Owner"],
    );

    await client.query("COMMIT");
    res.status(201).json(workspace);
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rbErr) {
      console.error("Rollback error:", rbErr);
    }
    console.error(error);
    if (error.constraint === "workspaces_slug_key") {
      return res.status(400).json({ error: "Workspace name already exists." });
    }
    res.status(500).json({ error: "Server error" });
  } finally {
    client.release();
  }
};

exports.getUserWorkspaces = async (req, res) => {
  const user_id = req.user.id;
  try {
    const { rows } = await db.query(
      `
      SELECT w.*, wm.role 
      FROM workspaces w
      JOIN workspace_members wm ON w.id = wm.workspace_id
      WHERE wm.user_id = $1
      ORDER BY w.name ASC
    `,
      [user_id],
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getCurrentWorkspace = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });

  try {
    const wsId = req.workspace.id;
    const { rows } = await db.query(
      `SELECT 
        w.*,
        u.name as owner_name,
        u.email as owner_email,
        (SELECT COUNT(*) FROM workspace_members WHERE workspace_id = w.id)::int as member_count
       FROM workspaces w
       LEFT JOIN users u ON w.owner_id = u.id
       WHERE w.id = $1`,
      [wsId],
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: "Workspace not found" });
    }

    const ws = rows[0];

    res.json({
      ...ws,
      role: req.workspaceRole,
      plan: ws.plan || "Free",
      current_user_id: req.user?.id ?? null,
    });
  } catch (err) {
    console.error("getCurrentWorkspace error:", err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.checkSlugAvailability = async (req, res) => {
  const { slug } = req.query;
  if (!slug || typeof slug !== "string") {
    return res.status(400).json({ error: "Slug query parameter is required" });
  }

  const cleanSlug = slug.toLowerCase().trim();
  const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  if (!slugRegex.test(cleanSlug) || cleanSlug.length < 2 || cleanSlug.length > 60) {
    return res.json({
      available: false,
      reason: "Slug must be 2-60 characters and contain only lowercase letters, numbers, and hyphens.",
      slug: cleanSlug,
    });
  }

  try {
    const currentWsId = req.workspace?.id;
    const { rows } = await db.query(
      "SELECT id FROM workspaces WHERE slug = $1 AND id != COALESCE($2, -1) LIMIT 1",
      [cleanSlug, currentWsId || -1],
    );

    res.json({
      available: rows.length === 0,
      slug: cleanSlug,
      reason: rows.length > 0 ? "This URL is already taken by another workspace." : null,
    });
  } catch (err) {
    console.error("checkSlugAvailability error:", err);
    res.status(500).json({ error: "Server error checking slug" });
  }
};

const {
  isStorageConfigured,
  uploadBuffer,
  deleteObject,
  extractKeyFromPublicUrl,
  estimateDataUrlBytes,
  getUserStorageQuotaBytes,
  getUserStorageUsageBytes,
  checkUserStorageQuota,
  buildQuotaExceededPayload,
} = require("../services/storage.service");

exports.uploadWorkspaceLogo = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });

  const { image } = req.body;
  if (!image || typeof image !== "string") {
    return res.status(400).json({ error: "Image data URI is required" });
  }

  // Validate base64 image data URI: data:image/(png|jpeg|jpg|webp);base64,...
  const match = image.match(/^data:image\/(png|jpeg|jpg|webp);base64,/i);
  if (!match) {
    return res.status(400).json({
      error: "Unsupported image format. Allowed formats: PNG, JPG, JPEG, WebP.",
    });
  }

  // Calculate approximate file size in bytes
  const rawExt = match[1].toLowerCase();
  const ext = rawExt === "jpeg" ? "jpg" : rawExt;
  const contentType = `image/${rawExt}`;
  const base64Data = image.replace(/^data:image\/\w+;base64,/i, "");
  const buffer = Buffer.from(base64Data, "base64");
  const sizeInBytes = buffer.length;
  const maxSize = 2 * 1024 * 1024; // 2MB

  if (sizeInBytes > maxSize) {
    return res.status(400).json({
      error: "Image size exceeds 2MB limit. Please choose a smaller file.",
    });
  }

  try {
    const prevRes = await db.query(
      "SELECT logo_url FROM workspaces WHERE id = $1",
      [req.workspace.id],
    );
    const oldLogoUrl = prevRes.rows[0]?.logo_url || null;
    const replacedBytes = estimateDataUrlBytes(oldLogoUrl);

    const quota = await checkUserStorageQuota(db, {
      userId: req.workspace.owner_id ?? req.user?.id,
      incomingBytes: sizeInBytes,
      replacedBytes,
    });
    if (!quota.allowed) {
      return res.status(413).json(buildQuotaExceededPayload(quota));
    }

    let nextLogoUrl = image;
    if (isStorageConfigured()) {
      const key = `workspaces/${req.workspace.id}/logo-${Date.now()}.${ext}`;
      nextLogoUrl = await uploadBuffer({
        key,
        buffer,
        contentType,
        cacheControl: "public, max-age=31536000, immutable",
      });
    } else {
      console.warn(
        "[Storage] R2 is not configured — falling back to storing workspace logo data URI in Postgres.",
      );
    }

    const { rows } = await db.query(
      "UPDATE workspaces SET logo_url = $1, updated_at = NOW() WHERE id = $2 RETURNING logo_url, updated_at",
      [nextLogoUrl, req.workspace.id],
    );

    if (oldLogoUrl) {
      const oldKey = extractKeyFromPublicUrl(oldLogoUrl);
      if (oldKey) {
        await deleteObject(oldKey);
      }
    }

    res.json({
      success: true,
      logo_url: rows[0].logo_url,
      updated_at: rows[0].updated_at,
      storage: {
        used_bytes: quota.nextBytes,
        quota_bytes: quota.quotaBytes,
        remaining_bytes: Math.max(0, quota.quotaBytes - quota.nextBytes),
      },
    });
  } catch (err) {
    console.error("uploadWorkspaceLogo error:", err);
    res.status(500).json({ error: "Failed to upload workspace logo" });
  }
};

exports.removeWorkspaceLogo = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });

  try {
    const { rows } = await db.query(
      "UPDATE workspaces SET logo_url = NULL, updated_at = NOW() WHERE id = $1 RETURNING logo_url, updated_at",
      [req.workspace.id],
    );

    res.json({
      success: true,
      logo_url: null,
      updated_at: rows[0].updated_at,
    });
  } catch (err) {
    console.error("removeWorkspaceLogo error:", err);
    res.status(500).json({ error: "Failed to remove workspace logo" });
  }
};

exports.updateCurrentWorkspace = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });

  const wsId = req.workspace.id;
  const updates = [];
  const values = [];
  let paramIdx = 1;

  const {
    name,
    description,
    slug,
    logo_url,
    default_language,
    default_timezone,
    date_format,
    time_format,
    first_day_of_week,
    default_project_view,
    default_task_view,
    default_task_priority,
    default_project_visibility,
    default_member_role,
    notify_new_members,
    notify_workspace_activity,
    default_task_status,
    issue_key_prefix,
    auto_archive_days,
    require_assignee,
    require_due_date,
    ai_default_access_mode,
  } = req.body;

  // 1. Name validation
  if (name !== undefined) {
    if (typeof name !== "string") {
      return res.status(400).json({ error: "Workspace name must be a string" });
    }
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      return res.status(400).json({
        error: "Workspace name must be between 2 and 60 characters",
      });
    }
    updates.push(`name = $${paramIdx++}`);
    values.push(trimmedName);
  }

  // 2. Description validation
  if (description !== undefined) {
    if (description === null || description === "") {
      updates.push(`description = NULL`);
    } else {
      if (typeof description !== "string") {
        return res.status(400).json({ error: "Description must be a string" });
      }
      if (description.length > 250) {
        return res.status(400).json({
          error: "Workspace description cannot exceed 250 characters",
        });
      }
      updates.push(`description = $${paramIdx++}`);
      values.push(description.trim());
    }
  }

  // 3. Slug is read-only in workspace settings (managed by Clerk for org workspaces)
  // Ignore incoming slug mutations to prevent accidental URL changes.

  // 4. Logo URL
  if (logo_url !== undefined) {
    if (logo_url === null || logo_url === "") {
      updates.push(`logo_url = NULL`);
    } else {
      if (typeof logo_url !== "string") {
        return res.status(400).json({ error: "Invalid logo URL" });
      }
      const trimmedLogoUrl = logo_url.trim();
      const isHttpUrl = /^https?:\/\/.+/i.test(trimmedLogoUrl);
      const isImageDataUri = /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmedLogoUrl);
      if (!isHttpUrl && !isImageDataUri) {
        return res.status(400).json({
          error: "Logo URL must be an http/https URL or a valid PNG, JPG, JPEG, or WebP data URI.",
        });
      }
      updates.push(`logo_url = $${paramIdx++}`);
      values.push(trimmedLogoUrl);
    }
  }

  // 5. Default Language
  if (default_language !== undefined) {
    const supportedLangs = ["en", "en-US", "en-GB"];
    if (!supportedLangs.includes(default_language)) {
      return res.status(400).json({ error: "Unsupported language selection" });
    }
    updates.push(`default_language = $${paramIdx++}`);
    values.push("en");
  }

  // 6. Default Timezone
  if (default_timezone !== undefined) {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: default_timezone });
    } catch {
      return res.status(400).json({ error: "Invalid IANA time zone identifier" });
    }
    updates.push(`default_timezone = $${paramIdx++}`);
    values.push(default_timezone);
  }

  // 7. Date Format
  if (date_format !== undefined) {
    const validDateFormats = ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"];
    if (!validDateFormats.includes(date_format)) {
      return res.status(400).json({ error: "Invalid date format selection" });
    }
    updates.push(`date_format = $${paramIdx++}`);
    values.push(date_format);
  }

  // 8. Time Format
  if (time_format !== undefined) {
    const validTimeFormats = ["12h", "24h"];
    if (!validTimeFormats.includes(time_format)) {
      return res.status(400).json({ error: "Invalid time format selection" });
    }
    updates.push(`time_format = $${paramIdx++}`);
    values.push(time_format);
  }

  // 9. First Day of Week
  if (first_day_of_week !== undefined) {
    const cleanDay = String(first_day_of_week).toLowerCase().trim();
    const validDays = ["sunday", "monday", "saturday"];
    if (!validDays.includes(cleanDay)) {
      return res.status(400).json({ error: "Invalid first day of week selection" });
    }
    updates.push(`first_day_of_week = $${paramIdx++}`);
    values.push(cleanDay);
  }

  // 10. Default Project View
  if (default_project_view !== undefined) {
    const cleanProjectView = String(default_project_view).trim().toLowerCase();
    const validProjectViews = ["list", "board", "timeline"];
    if (!validProjectViews.includes(cleanProjectView)) {
      return res.status(400).json({ error: "Invalid default project view selection" });
    }
    updates.push(`default_project_view = $${paramIdx++}`);
    values.push(cleanProjectView);
  }

  // 11. Default Task View
  if (default_task_view !== undefined) {
    const cleanTaskView = String(default_task_view).trim().toLowerCase();
    const validTaskViews = ["list", "board"];
    if (!validTaskViews.includes(cleanTaskView)) {
      return res.status(400).json({ error: "Invalid default task view selection" });
    }
    updates.push(`default_task_view = $${paramIdx++}`);
    values.push(cleanTaskView);
  }

  // 12. Default Task Priority
  if (default_task_priority !== undefined) {
    const rawPriority = String(default_task_priority || "").trim().toLowerCase();
    const priorityMap = {
      "no priority": "No priority",
      "no_priority": "No priority",
      "no-priority": "No priority",
      "none": "No priority",
      "": "No priority",
      "low": "Low",
      "medium": "Medium",
      "high": "High",
      "urgent": "Urgent",
    };
    const normalizedPriority = priorityMap[rawPriority];
    if (!normalizedPriority) {
      return res.status(400).json({ error: "Invalid default task priority selection" });
    }
    updates.push(`default_task_priority = $${paramIdx++}`);
    values.push(normalizedPriority);
  }

  // 13. Default Project Visibility
  if (default_project_visibility !== undefined) {
    const cleanVisibility = String(default_project_visibility).trim().toLowerCase();
    const validVisibilities = ["private", "workspace"];
    if (!validVisibilities.includes(cleanVisibility)) {
      return res.status(400).json({ error: "Invalid project visibility selection" });
    }
    updates.push(`default_project_visibility = $${paramIdx++}`);
    values.push(cleanVisibility);
  }

  // 14. Default Member Role
  if (default_member_role !== undefined) {
    const cleanRole = String(default_member_role).trim().toLowerCase();
    const roleMap = {
      member: "Member",
      viewer: "Viewer",
      admin: "Admin",
      guest: "Guest",
    };
    if (!roleMap[cleanRole]) {
      return res.status(400).json({ error: "Invalid default member role selection" });
    }
    updates.push(`default_member_role = $${paramIdx++}`);
    values.push(roleMap[cleanRole]);
  }

  // 15. Notification Toggles
  if (notify_new_members !== undefined) {
    updates.push(`notify_new_members = $${paramIdx++}`);
    values.push(Boolean(notify_new_members));
  }
  if (notify_workspace_activity !== undefined) {
    updates.push(`notify_workspace_activity = $${paramIdx++}`);
    values.push(Boolean(notify_workspace_activity));
  }

  // 16. Workflow Defaults & Issue Policies
  if (default_task_status !== undefined) {
    const cleanStatus = String(default_task_status).trim();
    const validStatuses = ["Backlog", "Todo", "In Progress"];
    if (!validStatuses.includes(cleanStatus)) {
      return res.status(400).json({ error: "Invalid default task status selection" });
    }
    updates.push(`default_task_status = $${paramIdx++}`);
    values.push(cleanStatus);
  }
  if (issue_key_prefix !== undefined) {
    if (issue_key_prefix === null || String(issue_key_prefix).trim() === "") {
      updates.push(`issue_key_prefix = NULL`);
    } else {
      const cleanPrefix = String(issue_key_prefix)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
        .slice(0, 6);
      if (cleanPrefix.length < 2) {
        return res.status(400).json({
          error: "Issue key prefix must be 2–6 letters or numbers",
        });
      }
      updates.push(`issue_key_prefix = $${paramIdx++}`);
      values.push(cleanPrefix);
    }
  }
  if (auto_archive_days !== undefined) {
    if (auto_archive_days === null || auto_archive_days === "" || auto_archive_days === "never") {
      updates.push(`auto_archive_days = NULL`);
    } else {
      const days = parseInt(auto_archive_days, 10);
      if (![14, 30, 90].includes(days)) {
        return res.status(400).json({
          error: "Auto-archive window must be 14, 30, 90 days, or never",
        });
      }
      updates.push(`auto_archive_days = $${paramIdx++}`);
      values.push(days);
    }
  }
  if (require_assignee !== undefined) {
    updates.push(`require_assignee = $${paramIdx++}`);
    values.push(Boolean(require_assignee));
  }
  if (require_due_date !== undefined) {
    updates.push(`require_due_date = $${paramIdx++}`);
    values.push(Boolean(require_due_date));
  }
  if (ai_default_access_mode !== undefined) {
    const mode = String(ai_default_access_mode).trim().toLowerCase();
    if (!["read_only", "read_write"].includes(mode)) {
      return res.status(400).json({ error: "Invalid AI default access mode" });
    }
    updates.push(`ai_default_access_mode = $${paramIdx++}`);
    values.push(mode);
  }

  if (updates.length === 0) {
    return res.status(400).json({ error: "No settings provided for update" });
  }

  updates.push(`updated_at = NOW()`);
  values.push(wsId);

  const queryText = `
    UPDATE workspaces
    SET ${updates.join(", ")}
    WHERE id = $${paramIdx}
    RETURNING *;
  `;

  try {
    const { rows } = await db.query(queryText, values);
    const updatedWs = rows[0];

    // Sync Clerk organization name if linked (slug is read-only here)
    if (updatedWs.clerk_org_id && name) {
      try {
        const { clerkClient } = require("@clerk/express");
        await clerkClient.organizations.updateOrganization(updatedWs.clerk_org_id, {
          name: name.trim(),
        });
      } catch (clerkErr) {
        console.warn("Clerk organization sync warning:", clerkErr.message);
      }
    }

    res.json(updatedWs);
  } catch (err) {
    console.error("updateCurrentWorkspace error:", err);
    if (err.code === "23505") {
      return res.status(400).json({ error: "Slug is already in use by another workspace" });
    }
    res.status(500).json({ error: "Server error updating workspace" });
  }
};

exports.getCurrentWorkspaceSummary = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });

  try {
    const wsId = req.workspace.id;
    const userId = req.user.id;
    const isGuest = isGuestRequest(req);
    const wsParams = isGuest ? [wsId, userId] : [wsId];
    const guestProjFilter = isGuest
      ? ` AND ${getGuestProjectPredicate("p", "$2")}`
      : "";
    const guestTaskFilter = isGuest
      ? ` AND ${getGuestTaskPredicate("t", "p", "$2")}`
      : "";

    const [
      projectSummaryRes,
      taskSummaryRes,
      myIssuesRes,
      recentProjectsRes,
      upcomingMilestonesRes,
      milestoneStatsRes,
    ] = await Promise.all([
      db.query(
        `SELECT 
             COUNT(*) as "count",
             COUNT(*) as "total",
             COUNT(*) FILTER (WHERE status IN ('Completed', 'Done')) as "completed",
             COUNT(*) FILTER (WHERE status = 'In Progress') as "inProgress",
             COUNT(*) FILTER (WHERE status IN ('Planned', 'Planning', 'Backlog', 'Paused') OR (status NOT IN ('Completed', 'Done', 'In Progress', 'Canceled'))) as "pending",
             COUNT(*) FILTER (WHERE health = 'On Track' OR status IN ('Completed', 'Done', 'Canceled')) as "onTrack",
             COUNT(*) FILTER (WHERE health = 'At Risk' AND status NOT IN ('Completed', 'Done', 'Canceled')) as "atRisk",
             COUNT(*) FILTER (WHERE health = 'Off Track' AND status NOT IN ('Completed', 'Done', 'Canceled')) as "offTrack"
           FROM projects p WHERE p.workspace_id = $1 AND p.status != 'Archived'${guestProjFilter}`,
        wsParams,
      ),
      db.query(
        `SELECT 
            COUNT(*) FILTER (WHERE t.status = 'Todo' OR t.status = 'In Progress' OR t.status = 'In Review') as "inProgress",
            COUNT(*) FILTER (WHERE t.status = 'Done' AND t.updated_at >= NOW() - INTERVAL '7 days') as "completedLast7Days",
            COUNT(*) FILTER (WHERE t.due_date < NOW() AND t.status != 'Done') as "overdue",
            COUNT(*) FILTER (WHERE t.due_date::date = NOW()::date AND t.status != 'Done') as "dueToday",
            COUNT(*) FILTER (WHERE t.status != 'Done' AND t.status != 'Canceled') as "totalActive",
            COUNT(*) FILTER (WHERE t.priority = 'Urgent' AND t.status != 'Done' AND t.status != 'Canceled') as "urgent",
            COUNT(*) FILTER (WHERE t.priority = 'High' AND t.status != 'Done' AND t.status != 'Canceled') as "high",
            COUNT(*) FILTER (WHERE t.priority = 'Medium' AND t.status != 'Done' AND t.status != 'Canceled') as "medium",
            COUNT(*) FILTER (WHERE (t.priority = 'Low' OR (t.priority != 'Urgent' AND t.priority != 'High' AND t.priority != 'Medium')) AND t.status != 'Done' AND t.status != 'Canceled') as "low",
            COUNT(*) as "totalTasks",
            COUNT(*) FILTER (WHERE t.status = 'Backlog') as "statusBacklog",
            COUNT(*) FILTER (WHERE t.status = 'Todo') as "statusTodo",
            COUNT(*) FILTER (WHERE t.status = 'In Progress') as "statusInProgress",
            COUNT(*) FILTER (WHERE t.status = 'In Review') as "statusInReview",
            COUNT(*) FILTER (WHERE t.status = 'Done') as "statusDone",
            COUNT(*) FILTER (WHERE t.status = 'Canceled') as "statusCanceled",
            COUNT(*) FILTER (WHERE t.priority = 'Urgent' AND t.status = 'Done') as "urgentDone",
            COUNT(*) FILTER (WHERE t.priority = 'Urgent' AND t.status != 'Canceled') as "urgentTotal",
            COUNT(*) FILTER (WHERE t.priority = 'High' AND t.status = 'Done') as "highDone",
            COUNT(*) FILTER (WHERE t.priority = 'High' AND t.status != 'Canceled') as "highTotal",
            COUNT(*) FILTER (WHERE t.priority = 'Medium' AND t.status = 'Done') as "mediumDone",
            COUNT(*) FILTER (WHERE t.priority = 'Medium' AND t.status != 'Canceled') as "mediumTotal",
            COUNT(*) FILTER (WHERE (t.priority = 'Low' OR t.priority IS NULL OR t.priority NOT IN ('Urgent', 'High', 'Medium')) AND t.status = 'Done') as "lowDone",
            COUNT(*) FILTER (WHERE (t.priority = 'Low' OR t.priority IS NULL OR t.priority NOT IN ('Urgent', 'High', 'Medium')) AND t.status != 'Canceled') as "lowTotal"
          FROM tasks t
          JOIN projects p ON t.project_id = p.id
          WHERE p.workspace_id = $1${guestTaskFilter}`,
        wsParams,
      ),
      db.query(
        `SELECT t.id, t.title, t.status, t.priority, t.due_date, p.slug as project_slug, p.identifier as project_identifier
          FROM tasks t
          JOIN projects p ON t.project_id = p.id
          WHERE p.workspace_id = $1 AND t.assignee_id = $2 AND t.status != 'Done'
          ORDER BY (CASE t.priority WHEN 'Urgent' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 WHEN 'Low' THEN 4 ELSE 5 END) ASC, t.due_date ASC NULLS LAST
          LIMIT 10`,
        [wsId, userId],
      ),
      db.query(
        `SELECT p.id, p.name, p.slug, p.identifier, p.status, p.health, p.progress, p.due_date, p.priority, p.updated_at,
                (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'Done'${guestTaskFilter}) as "doneTaskCount",
                (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status != 'Canceled'${guestTaskFilter}) as "totalTaskCount"
          FROM projects p
          WHERE p.workspace_id = $1 AND p.status != 'Archived'${guestProjFilter}
          ORDER BY
            (CASE WHEN p.status IN ('Completed', 'Done', 'Canceled') THEN 1 ELSE 0 END) ASC,
            (CASE p.health
              WHEN 'Off Track' THEN 1
              WHEN 'At Risk' THEN 2
              WHEN 'On Track' THEN 3
              ELSE 4
            END) ASC,
            (CASE
              WHEN p.status IN ('In Progress', 'In Review') THEN 1
              WHEN p.status IN ('Planned', 'Planning') THEN 2
              ELSE 3
            END) ASC,
            p.updated_at DESC`,
        wsParams,
      ),
      db.query(
        `SELECT m.id, m.name, m.description, m.status, m.due_date,
                p.id as project_id, p.name as project_name, p.identifier as project_identifier, p.slug as project_slug
         FROM milestones m
         JOIN projects p ON m.project_id = p.id
         WHERE p.workspace_id = $1 AND p.status != 'Archived'${guestProjFilter}
         ORDER BY (CASE WHEN m.status = 'In Progress' THEN 1 WHEN m.status = 'Pending' THEN 2 ELSE 3 END) ASC,
                  m.due_date ASC NULLS LAST
         LIMIT 6`,
        wsParams,
      ),
      db.query(
        `SELECT 
           COUNT(*) as total,
           COUNT(*) FILTER (WHERE m.status IN ('Completed', 'Done')) as completed,
           COUNT(*) FILTER (WHERE m.status = 'In Progress') as in_progress,
           COUNT(*) FILTER (WHERE m.status = 'Pending' OR m.status IS NULL OR m.status NOT IN ('Completed', 'Done', 'In Progress')) as pending,
           COUNT(*) FILTER (WHERE m.status NOT IN ('Completed', 'Done') AND m.due_date IS NOT NULL AND m.due_date < NOW()) as overdue
         FROM milestones m
         JOIN projects p ON m.project_id = p.id
         WHERE p.workspace_id = $1 AND p.status != 'Archived'${guestProjFilter}`,
        wsParams,
      ),
    ]);

    const projStats = projectSummaryRes.rows[0] || {};
    const taskStats = taskSummaryRes.rows[0] || {};

    const totalMilestones = parseInt(milestoneStatsRes.rows[0]?.total || 0);
    const completedMilestones = parseInt(milestoneStatsRes.rows[0]?.completed || 0);
    const inProgressMilestones = parseInt(milestoneStatsRes.rows[0]?.in_progress || 0);
    const pendingMilestones = parseInt(milestoneStatsRes.rows[0]?.pending || 0);
    const overdueMilestones = parseInt(milestoneStatsRes.rows[0]?.overdue || 0);

    const totalProjectsCount = parseInt(projStats.total || projStats.count) || 0;
    const onTrackCount = parseInt(projStats.onTrack || 0);
    const atRiskCount = parseInt(projStats.atRisk || 0);
    const offTrackCount = parseInt(projStats.offTrack || 0);
    const onTrackRate = totalProjectsCount > 0 ? Math.round((onTrackCount / totalProjectsCount) * 100) : 100;

    const totalActiveTasks = parseInt(taskStats.totalActive || 0);
    const urgentTasks = parseInt(taskStats.urgent || 0);
    const highTasks = parseInt(taskStats.high || 0);
    const mediumTasks = parseInt(taskStats.medium || 0);
    const lowTasks = parseInt(taskStats.low || 0);

    const payload = {
      activeProjectCount: parseInt(projStats.count || 0),
      stats: {
        inProgress: parseInt(taskStats.inProgress || 0),
        completedLast7Days: parseInt(taskStats.completedLast7Days || 0),
        overdue: parseInt(taskStats.overdue || 0),
        dueToday: parseInt(taskStats.dueToday || 0),
        totalProjects: parseInt(projStats.count || 0),
        completedProjects: parseInt(projStats.completed || 0),
        inProgressProjects: parseInt(projStats.inProgress || 0),
        pendingProjects: parseInt(projStats.pending || 0),
      },
      myIssues: myIssuesRes.rows,
      recentProjects: recentProjectsRes.rows,
      upcomingMilestones: upcomingMilestonesRes.rows,
      milestoneStats: {
        total: totalMilestones,
        completed: completedMilestones,
        inProgress: inProgressMilestones,
        pending: pendingMilestones,
        overdue: overdueMilestones,
        completionRate:
          totalMilestones > 0
            ? Math.round((completedMilestones / totalMilestones) * 100)
            : 0,
      },
      priorityDistribution: {
        totalActive: totalActiveTasks,
        urgent: urgentTasks,
        high: highTasks,
        medium: mediumTasks,
        low: lowTasks,
      },
      healthDistribution: {
        total: totalProjectsCount,
        onTrack: onTrackCount,
        atRisk: atRiskCount,
        offTrack: offTrackCount,
        onTrackRate,
      },
      statusDistribution: {
        total: parseInt(taskStats.totalTasks || 0),
        backlog: parseInt(taskStats.statusBacklog || 0),
        todo: parseInt(taskStats.statusTodo || 0),
        inProgress: parseInt(taskStats.statusInProgress || 0),
        inReview: parseInt(taskStats.statusInReview || 0),
        done: parseInt(taskStats.statusDone || 0),
        canceled: parseInt(taskStats.statusCanceled || 0),
      },
      priorityCompletion: [
        {
          key: "urgent",
          label: "Urgent",
          done: parseInt(taskStats.urgentDone || 0),
          total: parseInt(taskStats.urgentTotal || 0),
        },
        {
          key: "high",
          label: "High",
          done: parseInt(taskStats.highDone || 0),
          total: parseInt(taskStats.highTotal || 0),
        },
        {
          key: "medium",
          label: "Medium",
          done: parseInt(taskStats.mediumDone || 0),
          total: parseInt(taskStats.mediumTotal || 0),
        },
        {
          key: "low",
          label: "Low",
          done: parseInt(taskStats.lowDone || 0),
          total: parseInt(taskStats.lowTotal || 0),
        },
      ],
    };
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getCurrentWorkspaceNotifications = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });
  const wsId = req.workspace.id;
  const userId = req.auth?.userId || req.user?.clerk_user_id;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  try {
    const result = await db.query(
      `SELECT 
         n.*,
         CASE WHEN n.snoozed_until IS NOT NULL AND n.snoozed_until > NOW() THEN n.snoozed_until ELSE NULL END as snoozed_until,
         u.name as actor_name,
         u.avatar_url as actor_avatar,
         COALESCE(proj.name, p.name) as project_name,
         COALESCE(proj.identifier, proj.slug, p.slug) as project_identifier,
         COALESCE(proj.id, t.project_id) as project_id,
         proj.status as project_status,
         proj.priority as project_priority,
         proj.health as project_health,
         proj.due_date as project_due_date,
         proj_lead.name as project_lead_name,
         proj_lead.avatar_url as project_lead_avatar_url,
         t.title as task_title,
         t.status as task_status,
         t.priority as task_priority,
         t.due_date as task_due_date
       FROM notifications n
       LEFT JOIN users u ON n.actor_id = u.clerk_user_id
       LEFT JOIN tasks t ON n.entity_type = 'task' AND n.entity_id = t.id
       LEFT JOIN projects p ON t.project_id = p.id
       LEFT JOIN projects proj ON n.entity_type = 'project' AND n.entity_id = proj.id
       LEFT JOIN users proj_lead ON proj.lead_id = proj_lead.id
       WHERE n.workspace_id = $1 AND n.user_id = $2 
       ORDER BY n.created_at DESC 
       LIMIT 50`,
      [wsId, userId],
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching notifications:", error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.markNotificationAsRead = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });
  const { id } = req.params;
  const userId = req.auth?.userId || req.user?.clerk_user_id;
  const isRead = req.body?.is_read !== undefined ? Boolean(req.body.is_read) : true;

  try {
    const result = await db.query(
      `UPDATE notifications 
       SET is_read = $4 
       WHERE id = $1 AND user_id = $2 AND workspace_id = $3
       RETURNING *`,
      [id, userId, req.workspace.id, isRead],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Notification not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error marking notification as read:", error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.snoozeNotification = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });
  const { id } = req.params;
  const userId = req.auth?.userId || req.user?.clerk_user_id;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  let snoozedUntil = null;
  const rawValue = req.body?.snoozed_until;
  const preset = req.body?.preset;

  if (preset === "unsnooze" || rawValue === null) {
    snoozedUntil = null;
  } else if (preset) {
    const target = new Date();
    if (preset === "later_today") {
      target.setHours(target.getHours() + 3);
    } else if (preset === "tomorrow") {
      target.setDate(target.getDate() + 1);
      target.setHours(9, 0, 0, 0);
    } else if (preset === "next_week") {
      target.setDate(target.getDate() + 7);
      target.setHours(9, 0, 0, 0);
    }
    snoozedUntil = target.toISOString();
  } else if (rawValue) {
    const parsed = new Date(rawValue);
    if (Number.isNaN(parsed.getTime())) {
      return res.status(400).json({ error: "Invalid snoozed_until timestamp" });
    }
    snoozedUntil = parsed.toISOString();
  }

  try {
    const result = await db.query(
      `UPDATE notifications
       SET snoozed_until = $4
       WHERE id = $1 AND user_id = $2 AND workspace_id = $3
       RETURNING *`,
      [id, userId, req.workspace.id, snoozedUntil],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Notification not found" });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error snoozing notification:", error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.markAllNotificationsAsRead = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });
  const userId = req.auth?.userId || req.user?.clerk_user_id;

  try {
    await db.query(
      `UPDATE notifications 
       SET is_read = TRUE 
       WHERE workspace_id = $1 AND user_id = $2 AND is_read = FALSE`,
      [req.workspace.id, userId],
    );
    res.json({ success: true });
  } catch (error) {
    console.error("Error marking all as read:", error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.deleteNotification = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });
  const { id } = req.params;

  try {
    const result = await db.query(
      `DELETE FROM notifications 
       WHERE id = $1 AND workspace_id = $2
       RETURNING id`,
      [id, req.workspace.id],
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Notification not found" });
    }
    res.json({ success: true, id });
  } catch (error) {
    console.error("Error deleting notification:", error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getCurrentWorkspaceAnalytics = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });

  try {
    const wsId = req.workspace.id;
    const rawProjectId = req.query?.projectId ? parseInt(req.query.projectId, 10) : null;
    const scopedProjId = Number.isInteger(rawProjectId) && rawProjectId > 0 ? rawProjectId : null;
    const queryParams = scopedProjId ? [wsId, scopedProjId] : [wsId];
    const projFilterT = scopedProjId ? " AND p.id = $2" : "";
    const projFilterP = scopedProjId ? " AND id = $2" : "";

    // 1. Completion rate, status/priority breakdowns, period stats & deep engineering diagnostics
    const [
      statsRes,
      pStatsRes,
      milestoneStatsRes,
      cycleEffortRes,
      agingRes,
      domainEffortRes,
      blockerStatsRes,
      topBlockersRes,
      projectEffortRes,
      workspaceProjectsListRes,
    ] = await Promise.all([
      db.query(
        `SELECT 
           COUNT(*) as "totalIssues",
           COUNT(*) FILTER (WHERE t.status = 'Done') as "completedIssues",
           COUNT(*) FILTER (WHERE t.status != 'Done' AND t.status != 'Canceled') as "activeIssues",
           COUNT(*) FILTER (WHERE t.status != 'Done' AND t.status != 'Canceled' AND t.due_date IS NOT NULL AND t.due_date < NOW()) as "overdueIssues",
           COUNT(*) FILTER (WHERE t.status != 'Done' AND t.status != 'Canceled' AND t.due_date IS NOT NULL AND t.due_date::date = NOW()::date) as "dueTodayIssues",
           COALESCE(ROUND((COUNT(*) FILTER (WHERE t.status = 'Done' AND (t.completed_at <= t.due_date OR t.updated_at <= t.due_date))::numeric / NULLIF(COUNT(*) FILTER (WHERE t.status = 'Done'), 0)) * 100, 1), 0) as "onTimeDelivery",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= NOW() - INTERVAL '7 days') as "completed7d",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= NOW() - INTERVAL '14 days' AND COALESCE(t.completed_at, t.updated_at) < NOW() - INTERVAL '7 days') as "completedPrior7d",
           COUNT(*) FILTER (WHERE t.created_at >= NOW() - INTERVAL '7 days') as "created7d",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= NOW() - INTERVAL '30 days') as "completedThisPeriod",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= NOW() - INTERVAL '60 days' AND COALESCE(t.completed_at, t.updated_at) < NOW() - INTERVAL '30 days') as "completedPriorPeriod",
           COUNT(*) FILTER (WHERE t.created_at >= NOW() - INTERVAL '30 days') as "created30d",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= NOW() - INTERVAL '90 days') as "completed90d",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= NOW() - INTERVAL '180 days' AND COALESCE(t.completed_at, t.updated_at) < NOW() - INTERVAL '90 days') as "completedPrior90d",
           COUNT(*) FILTER (WHERE t.created_at >= NOW() - INTERVAL '90 days') as "created90d",
           COUNT(*) FILTER (WHERE t.status = 'Backlog') as "statusBacklog",
           COUNT(*) FILTER (WHERE t.status = 'Todo') as "statusTodo",
           COUNT(*) FILTER (WHERE t.status = 'In Progress') as "statusInProgress",
           COUNT(*) FILTER (WHERE t.status = 'In Review') as "statusInReview",
           COUNT(*) FILTER (WHERE t.status = 'Done') as "statusDone",
           COUNT(*) FILTER (WHERE t.status = 'Canceled') as "statusCanceled",
           COUNT(*) FILTER (WHERE t.priority = 'Urgent' AND t.status = 'Done') as "urgentDone",
           COUNT(*) FILTER (WHERE t.priority = 'Urgent' AND t.status != 'Canceled') as "urgentTotal",
           COUNT(*) FILTER (WHERE t.priority = 'High' AND t.status = 'Done') as "highDone",
           COUNT(*) FILTER (WHERE t.priority = 'High' AND t.status != 'Canceled') as "highTotal",
           COUNT(*) FILTER (WHERE t.priority = 'Medium' AND t.status = 'Done') as "mediumDone",
           COUNT(*) FILTER (WHERE t.priority = 'Medium' AND t.status != 'Canceled') as "mediumTotal",
           COUNT(*) FILTER (WHERE (t.priority = 'Low' OR t.priority IS NULL OR t.priority NOT IN ('Urgent', 'High', 'Medium')) AND t.status = 'Done') as "lowDone",
           COUNT(*) FILTER (WHERE (t.priority = 'Low' OR t.priority IS NULL OR t.priority NOT IN ('Urgent', 'High', 'Medium')) AND t.status != 'Canceled') as "lowTotal"
         FROM tasks t
         JOIN projects p ON t.project_id = p.id
         WHERE p.workspace_id = $1${projFilterT}`,
        queryParams,
      ),
      db.query(
        `SELECT 
           COUNT(*) as "totalProjects",
           COUNT(*) FILTER (WHERE status IN ('Completed', 'Done')) as "completedProjects",
           COUNT(*) FILTER (WHERE status = 'In Progress') as "inProgressProjects",
           COUNT(*) FILTER (WHERE status IN ('Planned', 'Planning', 'Backlog', 'Paused') OR (status NOT IN ('Completed', 'Done', 'In Progress', 'Canceled'))) as "pendingProjects",
           COUNT(*) FILTER (WHERE status NOT IN ('Completed', 'Done', 'Canceled', 'Archived')) as "activeProjects",
           COUNT(*) FILTER (WHERE health = 'On Track') as "onTrackProjects",
           COUNT(*) FILTER (WHERE health = 'At Risk') as "atRiskProjects",
           COUNT(*) FILTER (WHERE health = 'Off Track') as "offTrackProjects",
           ROUND(AVG(COALESCE(progress, 0))) as "overallCompletion",
           COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days') as "newProjects7d",
           COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') as "newProjectsThisPeriod",
           COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '90 days') as "newProjects90d",
           COUNT(*) FILTER (WHERE status IN ('Completed', 'Done') AND updated_at >= NOW() - INTERVAL '7 days') as "completedProjects7d",
           COUNT(*) FILTER (WHERE status IN ('Completed', 'Done') AND updated_at >= NOW() - INTERVAL '30 days') as "completedProjects30d",
           COUNT(*) FILTER (WHERE status IN ('Completed', 'Done') AND updated_at >= NOW() - INTERVAL '90 days') as "completedProjects90d"
         FROM projects
         WHERE workspace_id = $1${projFilterP}`,
        queryParams,
      ),
      db.query(
        `SELECT
           COUNT(*) as total,
           COUNT(*) FILTER (WHERE m.status IN ('Completed', 'Done')) as completed,
           COUNT(*) FILTER (WHERE m.status = 'In Progress') as in_progress,
           COUNT(*) FILTER (WHERE m.status = 'Pending' OR m.status IS NULL OR m.status NOT IN ('Completed', 'Done', 'In Progress')) as pending,
           COUNT(*) FILTER (WHERE m.status NOT IN ('Completed', 'Done') AND m.due_date IS NOT NULL AND m.due_date < NOW()) as overdue
         FROM milestones m
         JOIN projects p ON m.project_id = p.id
         WHERE p.workspace_id = $1 AND p.status != 'Archived'${projFilterT}`,
        queryParams,
      ),
      db.query(
        `SELECT
           COUNT(*) FILTER (WHERE t.status = 'Done')::int as "doneCount",
           COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(t.completed_at, t.updated_at) - t.created_at)) / 3600.0) FILTER (WHERE t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= t.created_at)::numeric, 1), 0) as "avgCycleHours",
           COALESCE(ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (COALESCE(t.completed_at, t.updated_at) - t.created_at)) / 3600.0) FILTER (WHERE t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= t.created_at))::numeric, 1), 0) as "medianCycleHours",
           COALESCE(ROUND((PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM (COALESCE(t.completed_at, t.updated_at) - t.created_at)) / 3600.0) FILTER (WHERE t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= t.created_at))::numeric, 1), 0) as "p90CycleHours",
           COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(t.completed_at, t.updated_at) - t.created_at)) / 3600.0) FILTER (WHERE t.status = 'Done' AND t.priority = 'Urgent' AND COALESCE(t.completed_at, t.updated_at) >= t.created_at)::numeric, 1), 0) as "urgentCycleHours",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND t.priority = 'Urgent')::int as "urgentDoneCount",
           COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(t.completed_at, t.updated_at) - t.created_at)) / 3600.0) FILTER (WHERE t.status = 'Done' AND t.priority = 'High' AND COALESCE(t.completed_at, t.updated_at) >= t.created_at)::numeric, 1), 0) as "highCycleHours",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND t.priority = 'High')::int as "highDoneCount",
           COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(t.completed_at, t.updated_at) - t.created_at)) / 3600.0) FILTER (WHERE t.status = 'Done' AND t.priority = 'Medium' AND COALESCE(t.completed_at, t.updated_at) >= t.created_at)::numeric, 1), 0) as "mediumCycleHours",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND t.priority = 'Medium')::int as "mediumDoneCount",
           COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(t.completed_at, t.updated_at) - t.created_at)) / 3600.0) FILTER (WHERE t.status = 'Done' AND (t.priority = 'Low' OR t.priority IS NULL OR t.priority NOT IN ('Urgent','High','Medium')) AND COALESCE(t.completed_at, t.updated_at) >= t.created_at)::numeric, 1), 0) as "lowCycleHours",
           COUNT(*) FILTER (WHERE t.status = 'Done' AND (t.priority = 'Low' OR t.priority IS NULL OR t.priority NOT IN ('Urgent','High','Medium')))::int as "lowDoneCount",
           COALESCE(ROUND(SUM(t.estimated_hours)::numeric, 1), 0) as "totalEstimatedHours",
           COALESCE(ROUND(SUM(t.actual_hours)::numeric, 1), 0) as "totalActualHours",
           COUNT(*) FILTER (WHERE t.estimated_hours IS NOT NULL AND t.actual_hours IS NOT NULL AND t.actual_hours > t.estimated_hours)::int as "overrunCount",
           COUNT(*) FILTER (WHERE t.estimated_hours IS NOT NULL AND t.actual_hours IS NOT NULL)::int as "trackedEffortCount"
         FROM tasks t
         JOIN projects p ON t.project_id = p.id
         WHERE p.workspace_id = $1${projFilterT}`,
        queryParams,
      ),
      db.query(
        `SELECT
           COALESCE(t.status, 'Todo') as status,
           COUNT(*) FILTER (WHERE EXTRACT(EPOCH FROM (NOW() - t.created_at)) / 86400.0 < 3)::int as d3,
           COUNT(*) FILTER (WHERE EXTRACT(EPOCH FROM (NOW() - t.created_at)) / 86400.0 >= 3 AND EXTRACT(EPOCH FROM (NOW() - t.created_at)) / 86400.0 <= 7)::int as d7,
           COUNT(*) FILTER (WHERE EXTRACT(EPOCH FROM (NOW() - t.created_at)) / 86400.0 > 7 AND EXTRACT(EPOCH FROM (NOW() - t.created_at)) / 86400.0 <= 14)::int as d14,
           COUNT(*) FILTER (WHERE EXTRACT(EPOCH FROM (NOW() - t.created_at)) / 86400.0 > 14)::int as d14p,
           COALESCE(ROUND(AVG(EXTRACT(EPOCH FROM (NOW() - t.created_at)) / 86400.0)::numeric, 1), 0) as "avgAgeDays",
           COUNT(*)::int as total
         FROM tasks t
         JOIN projects p ON t.project_id = p.id
         WHERE p.workspace_id = $1${projFilterT} AND t.status NOT IN ('Done', 'Canceled')
         GROUP BY COALESCE(t.status, 'Todo')`,
        queryParams,
      ),
      db.query(
        `SELECT
           LOWER(lbl) as domain,
           COUNT(DISTINCT p.id)::int as "projectCount",
           COUNT(t.id)::int as "totalTasks",
           COUNT(t.id) FILTER (WHERE t.status = 'Done')::int as "doneTasks",
           COALESCE(ROUND(SUM(t.estimated_hours)::numeric, 1), 0) as "estimatedHours",
           COALESCE(ROUND(SUM(t.actual_hours)::numeric, 1), 0) as "actualHours"
         FROM projects p
         CROSS JOIN LATERAL jsonb_array_elements_text(
           CASE WHEN jsonb_typeof(p.labels) = 'array' AND jsonb_array_length(p.labels) > 0
                THEN p.labels ELSE '["general"]'::jsonb END
         ) as lbl
         LEFT JOIN tasks t ON t.project_id = p.id
         WHERE p.workspace_id = $1${projFilterT}
         GROUP BY LOWER(lbl)
         ORDER BY "estimatedHours" DESC, "totalTasks" DESC`,
        queryParams,
      ),
      db.query(
        `SELECT
           COUNT(*)::int as "dependencyCount",
           COUNT(DISTINCT td.task_id) FILTER (WHERE dt.status NOT IN ('Done', 'Canceled') AND bt.status NOT IN ('Done', 'Canceled'))::int as "blockedTaskCount",
           COUNT(DISTINCT td.depends_on_task_id) FILTER (WHERE dt.status NOT IN ('Done', 'Canceled') AND bt.status NOT IN ('Done', 'Canceled'))::int as "unresolvedBlockerCount"
         FROM task_dependencies td
         JOIN tasks dt ON td.task_id = dt.id
         JOIN projects p ON dt.project_id = p.id
         JOIN tasks bt ON td.depends_on_task_id = bt.id
         WHERE td.workspace_id = $1${projFilterT}`,
        queryParams,
      ),
      db.query(
        `SELECT
           bt.id as "blockerId",
           bt.title as "blockerTitle",
           bt.status as "blockerStatus",
           bt.priority as "blockerPriority",
           bp.id as "projectId",
           bp.identifier as "projectIdentifier",
           bp.name as "projectName",
           COUNT(DISTINCT td.task_id)::int as "blockedCount"
         FROM task_dependencies td
         JOIN tasks dt ON td.task_id = dt.id
         JOIN projects p ON dt.project_id = p.id
         JOIN tasks bt ON td.depends_on_task_id = bt.id
         JOIN projects bp ON bt.project_id = bp.id
         WHERE td.workspace_id = $1
           AND dt.status NOT IN ('Done', 'Canceled')
           AND bt.status NOT IN ('Done', 'Canceled')${projFilterT}
         GROUP BY bt.id, bt.title, bt.status, bt.priority, bp.id, bp.identifier, bp.name
         ORDER BY "blockedCount" DESC, bt.id ASC`,
        queryParams,
      ),
      db.query(
        `SELECT
           p.id,
           p.name,
           p.identifier,
           p.health,
           p.status,
           p.progress,
           COALESCE(ROUND(SUM(t.estimated_hours)::numeric, 1), 0) as "estimatedHours",
           COALESCE(ROUND(SUM(t.actual_hours)::numeric, 1), 0) as "actualHours",
           COUNT(t.id) FILTER (WHERE t.status != 'Done' AND t.status != 'Canceled' AND t.due_date IS NOT NULL AND t.due_date < NOW())::int as "overdueTasks",
           (SELECT COUNT(*)::int FROM milestones m WHERE m.project_id = p.id AND m.status NOT IN ('Completed', 'Done') AND m.due_date IS NOT NULL AND m.due_date < NOW()) as "overdueMilestones"
         FROM projects p
         LEFT JOIN tasks t ON t.project_id = p.id
         WHERE p.workspace_id = $1${projFilterT}
         GROUP BY p.id, p.name, p.identifier, p.health, p.status, p.progress
         ORDER BY (COALESCE(SUM(t.actual_hours), 0) - COALESCE(SUM(t.estimated_hours), 0)) DESC, "overdueTasks" DESC`,
        queryParams,
      ),
      db.query(
        `SELECT id, name, identifier, status, health
         FROM projects
         WHERE workspace_id = $1 AND status != 'Archived'
         ORDER BY name ASC`,
        [wsId],
      ),
    ]);

    // 3. Projects to watch and all projects for bracket drilldowns
    const pAllRes = await db.query(
      `SELECT 
         p.id, p.name, p.identifier, p.health, p.status, p.progress, p.labels,
         (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status != 'Done' AND t.status != 'Canceled') as "remainingTasks",
         u.name as "leadName"
       FROM projects p
       LEFT JOIN users u ON p.lead_id = u.id
       WHERE p.workspace_id = $1${projFilterT}
       ORDER BY p.position ASC, p.id ASC`,
      queryParams,
    );

    const formatProjectRow = (r) => {
      const labels = Array.isArray(r.labels) ? r.labels : [];
      const category = labels[0] ? labels[0].charAt(0).toUpperCase() + labels[0].slice(1) : "General";
      const tasksLeft = parseInt(r.remainingTasks) || 0;
      return {
        id: r.id,
        name: r.name,
        identifier: r.identifier,
        health: r.health || "On Track",
        status: r.status,
        progress: r.progress || 0,
        category,
        leadName: r.leadName,
        subtitle: `${category} · ${tasksLeft} tasks left`,
      };
    };

    const allFormattedProjects = pAllRes.rows.map(formatProjectRow);

    const pWatchList = [...allFormattedProjects]
      .sort((a, b) => {
        const score = (p) => (p.health === "At Risk" || p.health === "Off Track" ? 1 : p.status === "In Progress" ? 2 : 3);
        return score(a) - score(b);
      })
      .slice(0, 4);

    // 4. Real Velocity Buckets Generator for 7d, 30d, 90d (Optimized & Trimmed)
    const tVelocityRows = await db.query(
      `SELECT 
         COALESCE(t.completed_at, t.updated_at) as update_ts,
         t.created_at as create_ts,
         t.status,
         p.id as project_id,
         p.name as project_name,
         p.identifier as project_identifier,
         p.progress as project_progress,
         p.health as project_health
       FROM tasks t
       JOIN projects p ON t.project_id = p.id
       WHERE p.workspace_id = $1${projFilterT} AND (COALESCE(t.completed_at, t.updated_at) >= NOW() - INTERVAL '90 days' OR t.created_at >= NOW() - INTERVAL '90 days')
       ORDER BY COALESCE(t.completed_at, t.updated_at) DESC LIMIT 5000`,
      queryParams,
    );

    const pVelocityRows = await db.query(
      `SELECT 
         p.updated_at as update_ts,
         p.id as project_id,
         p.name as project_name,
         p.identifier as project_identifier,
         p.progress as project_progress,
         p.health as project_health,
         p.status
       FROM projects p
       WHERE p.workspace_id = $1${projFilterT} AND p.updated_at >= NOW() - INTERVAL '90 days' AND p.status IN ('Completed', 'Done')
       ORDER BY p.updated_at DESC LIMIT 1000`,
      queryParams,
    );

    const parsedTasks = tVelocityRows.rows.map((r) => ({
      ...r,
      updateTime: r.update_ts ? new Date(r.update_ts).getTime() : 0,
      createTime: r.create_ts ? new Date(r.create_ts).getTime() : 0,
    }));

    const parsedProjects = pVelocityRows.rows.map((r) => ({
      ...r,
      updateTime: r.update_ts ? new Date(r.update_ts).getTime() : 0,
    }));

    const nowMs = Date.now();
    const computeVelocityBuckets = (days, bucketCount) => {
      const buckets = [];
      const stepMs = (days * 86400000) / bucketCount;
      const baseStartMs = nowMs - days * 86400000;

      for (let i = 0; i < bucketCount; i++) {
        const startMs = Math.round(baseStartMs + i * stepMs);
        const endMs = Math.round(i === bucketCount - 1 ? nowMs : baseStartMs + (i + 1) * stepMs);

        const bucketStart = new Date(startMs);
        const bucketEnd = new Date(endMs);
        const dateLabel = bucketEnd.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const startLabel = bucketStart.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const rangeLabel = stepMs <= 86400000 + 60000 ? dateLabel : `${startLabel} – ${dateLabel}`;

        const completedTaskRows = parsedTasks.filter((r) => {
          return r.status === "Done" && r.updateTime >= startMs && r.updateTime <= endMs;
        });

        const createdTaskRows = parsedTasks.filter((r) => {
          return r.createTime >= startMs && r.createTime <= endMs;
        });

        const shippedProjectRows = parsedProjects.filter((r) => {
          return r.updateTime >= startMs && r.updateTime <= endMs;
        });

        const aggregateProjects = (rows) => {
          const m = new Map();
          rows.forEach((r) => {
            if (!m.has(r.project_id)) {
              m.set(r.project_id, {
                id: r.project_id,
                name: r.project_name,
                identifier: r.project_identifier,
                progress: r.project_progress || 0,
                health: r.project_health || "On Track",
                count: 0,
              });
            }
            m.get(r.project_id).count++;
          });
          return Array.from(m.values()).sort((a, b) => b.count - a.count);
        };

        const completedProjects = aggregateProjects(completedTaskRows);
        const createdProjects = aggregateProjects(createdTaskRows);
        const shippedProjects = shippedProjectRows.map((r) => ({
          id: r.project_id,
          name: r.project_name,
          identifier: r.project_identifier,
          progress: 100,
          health: r.project_health || "On Track",
          status: "Completed",
          count: 1,
        }));

        buckets.push({
          date: dateLabel,
          rangeLabel,
          startIso: bucketStart.toISOString(),
          endIso: bucketEnd.toISOString(),
          completed: completedTaskRows.length,
          created: createdTaskRows.length,
          shipped: shippedProjectRows.length,
          isCurrent: i === bucketCount - 1,
          details: {
            completed: completedProjects,
            created: createdProjects,
            shipped: shippedProjects,
            completedTasks: [],
            createdTasks: [],
          },
        });
      }
      return buckets;
    };

    const velocitySeries = {
      "7 days": computeVelocityBuckets(7, 7),
      "30 days": computeVelocityBuckets(30, 10),
      "90 days": computeVelocityBuckets(90, 10),
    };

    // 5. Enriched contributor throughput & open workload by workspace member
    const workloadRes = await db.query(
      `SELECT 
         u.id,
         u.name as user,
         u.email,
         u.avatar_url,
         COALESCE(wm.role, 'Member') as role,
         COUNT(t.id) FILTER (WHERE t.status != 'Done' AND t.status != 'Canceled')::int as "openIssues",
         COUNT(t.id) FILTER (WHERE t.status = 'Done')::int as "completedIssues",
         COUNT(t.id) FILTER (WHERE t.status != 'Done' AND t.status != 'Canceled' AND t.due_date IS NOT NULL AND t.due_date < NOW())::int as "overdueIssues",
         COUNT(t.id) FILTER (WHERE t.status = 'In Progress' OR t.status = 'In Review')::int as "inProgressIssues"
       FROM workspace_members wm
       JOIN users u ON wm.user_id = u.id
       LEFT JOIN tasks t ON t.assignee_id = u.id
         AND t.project_id IN (SELECT id FROM projects WHERE workspace_id = $1${scopedProjId ? " AND id = $2" : ""})
       WHERE wm.workspace_id = $1
       GROUP BY u.id, u.name, u.email, u.avatar_url, wm.role
       ORDER BY "completedIssues" DESC, "openIssues" DESC, u.name ASC`,
      queryParams,
    );

    const stats = statsRes.rows[0] || {};
    const totalIssues = parseInt(stats.totalIssues) || 0;
    const completedIssues = parseInt(stats.completedIssues) || 0;
    const activeIssues = parseInt(stats.activeIssues) || 0;
    const overdueIssues = parseInt(stats.overdueIssues) || 0;
    const dueTodayIssues = parseInt(stats.dueTodayIssues) || 0;
    const onTimeDelivery = parseFloat(stats.onTimeDelivery) || 0;

    const completed7d = parseInt(stats.completed7d) || 0;
    const completedPrior7d = parseInt(stats.completedPrior7d) || 0;
    const created7d = parseInt(stats.created7d) || 0;
    const completedThisPeriod = parseInt(stats.completedThisPeriod) || 0;
    const completedPriorPeriod = parseInt(stats.completedPriorPeriod) || 0;
    const created30d = parseInt(stats.created30d) || 0;
    const completed90d = parseInt(stats.completed90d) || 0;
    const completedPrior90d = parseInt(stats.completedPrior90d) || 0;
    const created90d = parseInt(stats.created90d) || 0;

    const calcDeltaPct = (curr, prev) => {
      if (prev > 0) return Math.round(((curr - prev) / prev) * 100);
      return curr > 0 ? 100 : 0;
    };
    const taskChangePct =
      completedPriorPeriod > 0
        ? Math.round(((completedThisPeriod - completedPriorPeriod) / completedPriorPeriod) * 100)
        : 0;

    const pStats = pStatsRes.rows[0] || {};
    const totalProjects = parseInt(pStats.totalProjects) || 0;
    const completedProjects = parseInt(pStats.completedProjects) || 0;
    const inProgressProjects = parseInt(pStats.inProgressProjects) || 0;
    const activeProjects = parseInt(pStats.activeProjects) || 0;
    const onTrackProjects = parseInt(pStats.onTrackProjects) || 0;
    const atRiskProjects = parseInt(pStats.atRiskProjects) || 0;
    const offTrackProjects = parseInt(pStats.offTrackProjects) || 0;
    const overallCompletion = parseInt(pStats.overallCompletion) || 0;
    const newProjects7d = parseInt(pStats.newProjects7d) || 0;
    const newProjectsThisPeriod = parseInt(pStats.newProjectsThisPeriod) || 0;
    const newProjects90d = parseInt(pStats.newProjects90d) || 0;
    const completedProjects7d = parseInt(pStats.completedProjects7d) || 0;
    const completedProjects30d = parseInt(pStats.completedProjects30d) || 0;
    const completedProjects90d = parseInt(pStats.completedProjects90d) || 0;

    const mStats = milestoneStatsRes.rows[0] || {};
    const totalMilestones = parseInt(mStats.total) || 0;
    const completedMilestones = parseInt(mStats.completed) || 0;
    const inProgressMilestones = parseInt(mStats.in_progress) || 0;
    const pendingMilestones = parseInt(mStats.pending) || 0;
    const overdueMilestones = parseInt(mStats.overdue) || 0;

    const ce = cycleEffortRes.rows[0] || {};
    const avgCycleHours = parseFloat(ce.avgCycleHours) || 0;
    const medianCycleHours = parseFloat(ce.medianCycleHours) || 0;
    const p90CycleHours = parseFloat(ce.p90CycleHours) || 0;
    const totalEstimatedHours = parseFloat(ce.totalEstimatedHours) || 0;
    const totalActualHours = parseFloat(ce.totalActualHours) || 0;
    const effortAccuracyPct =
      totalEstimatedHours > 0
        ? Math.max(
            0,
            Math.round(
              100 -
                (Math.abs(totalActualHours - totalEstimatedHours) / totalEstimatedHours) * 100,
            ),
          )
        : 100;

    const stageOrder = ["In Review", "In Progress", "Todo", "Backlog"];
    const agingByStage = stageOrder.map((st) => {
      const found = agingRes.rows.find((r) => r.status === st);
      return {
        status: st,
        d3: found?.d3 || 0,
        d7: found?.d7 || 0,
        d14: found?.d14 || 0,
        d14p: found?.d14p || 0,
        avgAgeDays: parseFloat(found?.avgAgeDays) || 0,
        total: found?.total || 0,
      };
    });
    const agingBuckets = agingByStage.reduce(
      (acc, r) => ({
        d3: acc.d3 + r.d3,
        d7: acc.d7 + r.d7,
        d14: acc.d14 + r.d14,
        d14p: acc.d14p + r.d14p,
        total: acc.total + r.total,
      }),
      { d3: 0, d7: 0, d14: 0, d14p: 0, total: 0 },
    );

    const bStat = blockerStatsRes.rows[0] || {};

    const payload = {
      selectedProjectId: scopedProjId,
      stats: {
        totalIssues,
        completedIssues,
        activeIssues,
        overdueIssues,
        dueTodayIssues,
        totalProjects,
        completedProjects,
        inProgressProjects,
        pendingProjects:
          parseInt(pStats.pendingProjects) ||
          Math.max(0, totalProjects - completedProjects - inProgressProjects),
        activeProjects,
        atRiskProjects,
        onTimeDelivery,
        overallCompletion,
        completionRate:
          totalIssues > 0 ? Math.round((completedIssues / totalIssues) * 100) : 0,
        onTrackRate:
          totalProjects > 0 ? Math.round((onTrackProjects / totalProjects) * 100) : 100,
        taskChangePct,
        newProjectsThisPeriod,
      },
      statsByRange: {
        "7 days": {
          completedIssues: completed7d,
          priorCompletedIssues: completedPrior7d,
          createdIssues: created7d,
          taskChangePct: calcDeltaPct(completed7d, completedPrior7d),
          newProjects: newProjects7d,
          completedProjects: completedProjects7d,
        },
        "30 days": {
          completedIssues: completedThisPeriod,
          priorCompletedIssues: completedPriorPeriod,
          createdIssues: created30d,
          taskChangePct: calcDeltaPct(completedThisPeriod, completedPriorPeriod),
          newProjects: newProjectsThisPeriod,
          completedProjects: completedProjects30d,
        },
        "90 days": {
          completedIssues: completed90d,
          priorCompletedIssues: completedPrior90d,
          createdIssues: created90d,
          taskChangePct: calcDeltaPct(completed90d, completedPrior90d),
          newProjects: newProjects90d,
          completedProjects: completedProjects90d,
        },
      },
      statusDistribution: {
        total: totalIssues,
        backlog: parseInt(stats.statusBacklog) || 0,
        todo: parseInt(stats.statusTodo) || 0,
        inProgress: parseInt(stats.statusInProgress) || 0,
        inReview: parseInt(stats.statusInReview) || 0,
        done: parseInt(stats.statusDone) || 0,
        canceled: parseInt(stats.statusCanceled) || 0,
      },
      priorityCompletion: [
        {
          key: "urgent",
          label: "Urgent",
          done: parseInt(stats.urgentDone) || 0,
          total: parseInt(stats.urgentTotal) || 0,
        },
        {
          key: "high",
          label: "High",
          done: parseInt(stats.highDone) || 0,
          total: parseInt(stats.highTotal) || 0,
        },
        {
          key: "medium",
          label: "Medium",
          done: parseInt(stats.mediumDone) || 0,
          total: parseInt(stats.mediumTotal) || 0,
        },
        {
          key: "low",
          label: "Low",
          done: parseInt(stats.lowDone) || 0,
          total: parseInt(stats.lowTotal) || 0,
        },
      ],
      milestoneStats: {
        total: totalMilestones,
        completed: completedMilestones,
        inProgress: inProgressMilestones,
        pending: pendingMilestones,
        overdue: overdueMilestones,
        completionRate:
          totalMilestones > 0
            ? Math.round((completedMilestones / totalMilestones) * 100)
            : 0,
      },
      velocity: velocitySeries,
      projectHealth: {
        totalProjects,
        onTrack: onTrackProjects,
        atRisk: atRiskProjects,
        offTrack: offTrackProjects,
        completed: completedProjects,
        inProgress: inProgressProjects,
        overallCompletion,
        brackets: {
          onTrack: allFormattedProjects.filter((p) => p.health === "On Track"),
          atRisk: allFormattedProjects.filter((p) => p.health === "At Risk"),
          offTrack: allFormattedProjects.filter((p) => p.health === "Off Track"),
          completed: allFormattedProjects.filter(
            (p) => p.status === "Completed" || p.status === "Done",
          ),
          inProgress: allFormattedProjects.filter(
            (p) =>
              p.status !== "Completed" &&
              p.status !== "Done" &&
              p.status !== "Canceled" &&
              p.health !== "At Risk" &&
              p.health !== "Off Track",
          ),
        },
      },
      projectsToWatch: pWatchList,
      allProjects: allFormattedProjects,
      workload: workloadRes.rows,
      diagnostics: {
        cycleTime: {
          avgHours: avgCycleHours,
          medianHours: medianCycleHours,
          p90Hours: p90CycleHours,
          doneCount: parseInt(ce.doneCount) || 0,
          byPriority: [
            {
              key: "urgent",
              label: "Urgent",
              avgHours: parseFloat(ce.urgentCycleHours) || 0,
              count: parseInt(ce.urgentDoneCount) || 0,
            },
            {
              key: "high",
              label: "High",
              avgHours: parseFloat(ce.highCycleHours) || 0,
              count: parseInt(ce.highDoneCount) || 0,
            },
            {
              key: "medium",
              label: "Medium",
              avgHours: parseFloat(ce.mediumCycleHours) || 0,
              count: parseInt(ce.mediumDoneCount) || 0,
            },
            {
              key: "low",
              label: "Low",
              avgHours: parseFloat(ce.lowCycleHours) || 0,
              count: parseInt(ce.lowDoneCount) || 0,
            },
          ],
        },
        effort: {
          totalEstimatedHours,
          totalActualHours,
          varianceHours: Math.round((totalActualHours - totalEstimatedHours) * 10) / 10,
          accuracyPct: effortAccuracyPct,
          overrunCount: parseInt(ce.overrunCount) || 0,
          trackedCount: parseInt(ce.trackedEffortCount) || 0,
          byDomain: domainEffortRes.rows.map((r) => ({
            domain: r.domain,
            projectCount: r.projectCount || 0,
            totalTasks: r.totalTasks || 0,
            doneTasks: r.doneTasks || 0,
            estimatedHours: parseFloat(r.estimatedHours) || 0,
            actualHours: parseFloat(r.actualHours) || 0,
          })),
          byProject: projectEffortRes.rows.map((r) => ({
            id: r.id,
            name: r.name,
            identifier: r.identifier,
            health: r.health || "On Track",
            status: r.status,
            progress: r.progress || 0,
            estimatedHours: parseFloat(r.estimatedHours) || 0,
            actualHours: parseFloat(r.actualHours) || 0,
            overdueTasks: r.overdueTasks || 0,
            overdueMilestones: r.overdueMilestones || 0,
          })),
        },
        aging: {
          buckets: agingBuckets,
          byStage: agingByStage,
        },
        blockers: {
          dependencyCount: bStat.dependencyCount || 0,
          blockedTaskCount: bStat.blockedTaskCount || 0,
          unresolvedBlockerCount: bStat.unresolvedBlockerCount || 0,
          topBlockers: topBlockersRes.rows.map((r) => ({
            ...r,
            blockerIdentifier: r.projectIdentifier
              ? `${r.projectIdentifier}-${r.blockerId}`
              : `TASK-${r.blockerId}`,
          })),
        },
        projectsList: workspaceProjectsListRes.rows,
      },
    };

    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getAnalyticsDrilldown = async (req, res) => {
  if (!req.workspace)
    return res.status(404).json({ error: "No active workspace context" });

  const wsId = req.workspace.id;
  const metric = String(req.query.metric || "completed");
  const startRaw = req.query.start;
  const endRaw = req.query.end;
  const rawProjectId = req.query?.projectId ? parseInt(req.query.projectId, 10) : null;
  const scopedProjId = Number.isInteger(rawProjectId) && rawProjectId > 0 ? rawProjectId : null;
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 40, 1), 100);

  const startDate = new Date(startRaw);
  const endDate = new Date(endRaw);
  if (
    !startRaw ||
    !endRaw ||
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime())
  ) {
    return res.status(400).json({ error: "Valid start and end timestamps are required" });
  }

  try {
    const params = scopedProjId
      ? [wsId, startDate.toISOString(), endDate.toISOString(), limit, scopedProjId]
      : [wsId, startDate.toISOString(), endDate.toISOString(), limit];
    const projScopeSql = scopedProjId ? " AND p.id = $5" : "";

    if (metric === "shipped") {
      const { rows } = await db.query(
        `SELECT p.id, p.name, p.identifier, p.progress, p.health, p.status,
                (SELECT COUNT(*)::int FROM tasks t WHERE t.project_id = p.id) as count
         FROM projects p
         WHERE p.workspace_id = $1
           AND p.status IN ('Completed', 'Done')
           AND p.updated_at >= $2
           AND p.updated_at <= $3${projScopeSql}
         ORDER BY p.updated_at DESC
         LIMIT $4`,
        params,
      );
      return res.json({ tasks: [], projects: rows });
    }

    const timeFilter =
      metric === "created"
        ? `t.created_at >= $2 AND t.created_at <= $3`
        : `t.status = 'Done' AND COALESCE(t.completed_at, t.updated_at) >= $2 AND COALESCE(t.completed_at, t.updated_at) <= $3`;

    const orderCol =
      metric === "created"
        ? `t.created_at DESC`
        : `COALESCE(t.completed_at, t.updated_at) DESC`;

    const { rows } = await db.query(
      `SELECT
         t.id,
         t.title,
         t.status,
         t.priority,
         t.due_date,
         p.id as "projectId",
         p.name as "projectName",
         p.identifier as "projectIdentifier",
         u.name as "assigneeName",
         u.avatar_url as "assigneeAvatar"
       FROM tasks t
       JOIN projects p ON t.project_id = p.id
       LEFT JOIN users u ON t.assignee_id = u.id
       WHERE p.workspace_id = $1 AND ${timeFilter}${projScopeSql}
       ORDER BY ${orderCol}
       LIMIT $4`,
      params,
    );

    const tasks = rows.map((r) => ({
      ...r,
      taskIdentifier: r.projectIdentifier
        ? `${r.projectIdentifier}-${r.id}`
        : `TASK-${r.id}`,
    }));

    return res.json({ tasks });
  } catch (err) {
    console.error("Error fetching analytics drilldown:", err);
    return res.status(500).json({ error: "Server error" });
  }
};

exports.getWorkspaceDetails = async (req, res) => {
  const { id } = req.params;

  try {
    const { rows } = await db.query(
      "SELECT * FROM workspaces WHERE id::text = $1 OR clerk_org_id = $1",
      [id],
    );
    if (rows.length === 0)
      return res.status(404).json({ error: "Workspace not found" });

    const workspace = rows[0];

    // Enforce matching with session workspace
    if (req.workspace && req.workspace.id !== workspace.id) {
      return res
        .status(403)
        .json({
          error: "Workspace ID does not match active session organization",
        });
    }

    res.json(workspace);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getWorkspaceMembers = async (req, res) => {
  const { id } = req.params;
  if (
    id &&
    String(id) !== String(req.workspace.id) &&
    id !== req.workspace.clerk_org_id
  ) {
    return res
      .status(403)
      .json({ error: "Workspace ID does not match active workspace context" });
  }

  try {
    const { rows } = await db.query(
      `
        SELECT 
          u.id, 
          u.clerk_user_id,
          u.name, 
          u.email, 
          u.username,
          u.avatar_url, 
          u.last_seen_at,
          wm.role, 
          wm.created_at as joined_at,
          (
            SELECT json_build_object('id', t.id, 'title', t.title, 'status', t.status, 'priority', t.priority)
            FROM tasks t
            WHERE t.assignee_id = u.id AND t.project_id IN (SELECT id FROM projects WHERE workspace_id = $1)
            ORDER BY CASE WHEN t.status = 'In Progress' THEN 1 WHEN t.status = 'Todo' THEN 2 ELSE 3 END, t.updated_at DESC
            LIMIT 1
          ) as current_task,
          (
            SELECT COUNT(*)::int
            FROM tasks t
            WHERE t.assignee_id = u.id AND t.project_id IN (SELECT id FROM projects WHERE workspace_id = $1) AND t.status != 'Done'
          ) as active_tasks_count
        FROM workspace_members wm
        JOIN users u ON wm.user_id = u.id
        WHERE wm.workspace_id = $1
        ORDER BY wm.created_at ASC
      `,
      [req.workspace.id],
    );

    const { isClerkUserOnline } = require("../socket");
    const now = Date.now();
    const enrichedRows = rows.map((m) => {
      const isSelf = Boolean(
        (req.user && (String(m.id) === String(req.user.id) || m.clerk_user_id === req.user.clerk_user_id)) ||
        (req.clerkAuth && m.clerk_user_id === req.clerkAuth.userId)
      );
      const lastSeenMs = m.last_seen_at ? new Date(m.last_seen_at).getTime() : 0;
      const isRecentlyActive = now - lastSeenMs < 3 * 60 * 1000;
      const isOnline = isSelf || isRecentlyActive || (typeof isClerkUserOnline === "function" && isClerkUserOnline(m.clerk_user_id));
      return {
        ...m,
        is_online: Boolean(isOnline),
      };
    });
    res.json(enrichedRows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.updateWorkspaceMemberRole = async (req, res) => {
  const { id, userId } = req.params;
  const { role } = req.body;

  if (
    id &&
    String(id) !== String(req.workspace.id) &&
    id !== req.workspace.clerk_org_id
  ) {
    return res
      .status(403)
      .json({ error: "Workspace ID does not match active workspace context" });
  }

  // Validate role
  const validRoles = [
    "Owner",
    "Admin",
    "Project Manager",
    "Team Lead",
    "Member",
    "Viewer",
    "Guest",
  ];
  if (!validRoles.includes(role)) {
    return res.status(400).json({ error: "Invalid role" });
  }

  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('ws_members_' || $1))", [req.workspace.id]);

    const memberCheck = await client.query(
      "SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2",
      [req.workspace.id, userId],
    );
    if (memberCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Member not found in workspace" });
    }
    const currentRole = memberCheck.rows[0].role;

    // Block Owner changes except by Owner
    if (
      (currentRole === "Owner" || role === "Owner") &&
      req.workspaceRole !== "Owner"
    ) {
      await client.query("ROLLBACK");
      return res
        .status(403)
        .json({ error: "Only Owners can modify Owner roles" });
    }

    // Block last-Owner demotion
    if (currentRole === "Owner" && role !== "Owner") {
      const ownerCount = await client.query(
        "SELECT COUNT(*) FROM workspace_members WHERE workspace_id = $1 AND role = $2",
        [req.workspace.id, "Owner"],
      );
      if (parseInt(ownerCount.rows[0].count, 10) <= 1) {
        await client.query("ROLLBACK");
        return res
          .status(400)
          .json({ error: "Cannot demote the last Owner of the workspace" });
      }
    }

    const { rows } = await client.query(
      `UPDATE workspace_members
       SET role = $1
       WHERE workspace_id = $2 AND user_id = $3
       RETURNING *`,
      [role, req.workspace.id, userId],
    );

    await client.query("COMMIT");
    try {
      safeGetIO()
        ?.to(`workspace_${req.workspace.id}`)
        .emit("MEMBER_ROLE_UPDATED", {
          workspaceId: req.workspace.id,
          userId: rows[0]?.user_id ?? parseInt(userId, 10),
          role: rows[0]?.role ?? role,
        });
    } catch (e) {}
    res.json(rows[0]);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error(error);
    res.status(500).json({ error: "Server error" });
  } finally {
    client.release();
  }
};

exports.removeWorkspaceMember = async (req, res) => {
  const { id, userId } = req.params;

  if (
    id &&
    String(id) !== String(req.workspace.id) &&
    id !== req.workspace.clerk_org_id
  ) {
    return res
      .status(403)
      .json({ error: "Workspace ID does not match active workspace context" });
  }

  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('ws_members_' || $1))", [req.workspace.id]);

    const userRes = await client.query(
      "SELECT clerk_user_id FROM users WHERE id = $1",
      [userId],
    );
    if (userRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "User not found" });
    }
    const clerkUserId = userRes.rows[0].clerk_user_id;

    const memberCheck = await client.query(
      "SELECT role FROM workspace_members WHERE workspace_id = $1 AND user_id = $2",
      [req.workspace.id, userId],
    );
    if (memberCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Member not found in workspace" });
    }

    if (memberCheck.rows[0].role === "Owner") {
      const ownerCount = await client.query(
        "SELECT COUNT(*) FROM workspace_members WHERE workspace_id = $1 AND role = $2",
        [req.workspace.id, "Owner"],
      );
      if (parseInt(ownerCount.rows[0].count, 10) <= 1) {
        await client.query("ROLLBACK");
        return res
          .status(400)
          .json({ error: "Cannot remove the last Owner of the workspace" });
      }
    }

    if (req.workspace.clerk_org_id) {
      try {
        const { clerkClient } = require("@clerk/express");
        await clerkClient.organizations.deleteOrganizationMembership({
          organizationId: req.workspace.clerk_org_id,
          userId: clerkUserId,
        });
      } catch (clerkErr) {
        // handle clerk-already-gone
        if (clerkErr.status === 404) {
          console.log(
            "User already removed from Clerk organization, proceeding to remove from local DB.",
          );
        } else {
          console.error(
            "Failed to remove user from Clerk Organization:",
            clerkErr,
          );
        }
      }
    }

    // 1. Clean up project memberships for this workspace
    await client.query(
      `DELETE FROM project_members pm
       USING projects p
       WHERE pm.project_id = p.id AND p.workspace_id = $1 AND pm.user_id = $2`,
      [req.workspace.id, userId],
    );

    // 2. Unassign tasks in this workspace
    await client.query(
      `UPDATE tasks t
       SET assignee_id = NULL
       FROM projects p
       WHERE t.project_id = p.id AND p.workspace_id = $1 AND t.assignee_id = $2`,
      [req.workspace.id, userId],
    );

    // 3. Clear project lead in this workspace
    await client.query(
      "UPDATE projects SET lead_id = NULL WHERE workspace_id = $1 AND lead_id = $2",
      [req.workspace.id, userId],
    );

    // 4. Remove from workspace_members
    await client.query(
      "DELETE FROM workspace_members WHERE workspace_id = $1 AND user_id = $2",
      [req.workspace.id, userId],
    );

    await client.query("COMMIT");
    res.json({ success: true });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error(error);
    res.status(500).json({ error: "Server error" });
  } finally {
    client.release();
  }
};

exports.transferWorkspaceOwnership = async (req, res) => {
  if (!req.workspace) {
    return res.status(404).json({ error: "No active workspace context" });
  }

  // Personal workspaces cannot be transferred
  if (!req.workspace.clerk_org_id) {
    return res
      .status(400)
      .json({ error: "Personal workspaces cannot be transferred" });
  }

  const { newOwnerId, leaveWorkspace } = req.body;
  if (!newOwnerId) {
    return res.status(400).json({ error: "newOwnerId is required" });
  }

  const client = await db.pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('ws_members_' || $1))",
      [req.workspace.id],
    );

    // Verify current user is owner/admin
    const isOwner =
      req.workspace.owner_id === req.user.id ||
      req.workspaceRole === "Owner" ||
      req.auth?.orgRole === "org:admin";

    if (!isOwner) {
      await client.query("ROLLBACK");
      return res
        .status(403)
        .json({ error: "Only the workspace owner can transfer ownership" });
    }

    // Verify target member is in workspace
    const memberCheck = await client.query(
      "SELECT user_id, role FROM workspace_members WHERE workspace_id = $1 AND (user_id = $2 OR user_id = (SELECT id FROM users WHERE clerk_user_id = $2))",
      [req.workspace.id, String(newOwnerId)],
    );

    if (memberCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res
        .status(404)
        .json({ error: "Target team member not found in workspace" });
    }

    const targetUserId = memberCheck.rows[0].user_id;

    if (targetUserId === req.user.id) {
      await client.query("ROLLBACK");
      return res
        .status(400)
        .json({ error: "Cannot transfer ownership to yourself" });
    }

    // 1. Demote any existing owners in this workspace to 'Admin'
    await client.query(
      "UPDATE workspace_members SET role = 'Admin' WHERE workspace_id = $1 AND role = 'Owner'",
      [req.workspace.id],
    );

    // 2. Promote new owner to Owner in workspace_members
    await client.query(
      "UPDATE workspace_members SET role = 'Owner' WHERE workspace_id = $1 AND user_id = $2",
      [req.workspace.id, targetUserId],
    );

    // 3. Update workspace owner_id in workspaces table
    await client.query(
      "UPDATE workspaces SET owner_id = $1, updated_at = NOW() WHERE id = $2",
      [targetUserId, req.workspace.id],
    );

    // 4. Remove current user if leaveWorkspace requested
    if (leaveWorkspace) {
      await client.query(
        "DELETE FROM workspace_members WHERE workspace_id = $1 AND user_id = $2",
        [req.workspace.id, req.user.id],
      );
    }

    await client.query("COMMIT");
    res.json({
      success: true,
      message: "Workspace ownership transferred successfully",
      newOwnerId: targetUserId,
      leftWorkspace: Boolean(leaveWorkspace),
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Error transferring workspace ownership:", error);
    res.status(500).json({ error: "Server error transferring ownership" });
  } finally {
    client.release();
  }
};

exports.deleteCurrentWorkspace = async (req, res) => {
  if (!req.workspace) {
    return res.status(404).json({ error: "No active workspace context" });
  }

  // Personal workspaces cannot be deleted
  if (!req.workspace.clerk_org_id) {
    return res
      .status(400)
      .json({ error: "Personal workspaces cannot be deleted" });
  }

  try {
    await db.query("DELETE FROM workspaces WHERE id = $1", [req.workspace.id]);
    res.json({
      success: true,
      message: "Workspace deleted successfully",
      deletedId: req.workspace.id,
    });
  } catch (error) {
    console.error("Error deleting workspace:", error);
    res.status(500).json({ error: "Server error deleting workspace" });
  }
};

exports.getWorkspaceStorage = async (req, res) => {
  if (!req.workspace) {
    return res.status(404).json({ error: "No active workspace context" });
  }

  try {
    const userId = req.user?.id ?? req.workspace.owner_id;
    const quotaBytes = getUserStorageQuotaBytes();
    const usedBytes = await getUserStorageUsageBytes(db, userId);

    const { rows: projectRows } = await db.query(
      "SELECT id, name, resources FROM projects WHERE workspace_id = $1 ORDER BY updated_at DESC",
      [req.workspace.id],
    );

    const files = [];
    for (const proj of projectRows) {
      const resources = Array.isArray(proj.resources) ? proj.resources : [];
      for (const item of resources) {
        if (!item || item.kind !== "file") continue;
        const sizeBytes =
          typeof item.size_bytes === "number" && Number.isFinite(item.size_bytes)
            ? item.size_bytes
            : typeof item.url === "string" && item.url.startsWith("data:")
            ? estimateDataUrlBytes(item.url)
            : 0;
        files.push({
          id: item.id,
          project_id: proj.id,
          project_name: proj.name,
          title: item.title || "Untitled file",
          url: item.url && !String(item.url).startsWith("data:") ? item.url : null,
          content_type: item.content_type || "application/octet-stream",
          size_bytes: sizeBytes,
          uploaded_by: item.uploaded_by ?? null,
          added_at: item.added_at || null,
        });
      }
    }

    files.sort((a, b) => new Date(b.added_at || 0).getTime() - new Date(a.added_at || 0).getTime());

    res.json({
      used_bytes: usedBytes,
      quota_bytes: quotaBytes,
      remaining_bytes: Math.max(0, quotaBytes - usedBytes),
      file_count: files.length,
      files,
    });
  } catch (error) {
    console.error("getWorkspaceStorage error:", error);
    res.status(500).json({ error: "Failed to load storage usage" });
  }
};

exports.deleteWorkspaceStorageResource = async (req, res) => {
  if (!req.workspace) {
    return res.status(404).json({ error: "No active workspace context" });
  }

  const { projectId, resourceId } = req.params;
  const roleLower = String(req.workspaceRole || "").toLowerCase();
  const isAdminOrOwner = roleLower === "owner" || roleLower === "admin";

  try {
    const projRes = await db.query(
      "SELECT id, resources FROM projects WHERE id = $1 AND workspace_id = $2",
      [projectId, req.workspace.id],
    );
    if (projRes.rows.length === 0) {
      return res.status(404).json({ error: "Project not found in active workspace" });
    }

    const resources = Array.isArray(projRes.rows[0].resources)
      ? projRes.rows[0].resources
      : [];
    const target = resources.find((r) => r && String(r.id) === String(resourceId));
    if (!target) {
      return res.status(404).json({ error: "File resource not found" });
    }

    if (
      !isAdminOrOwner &&
      String(target.uploaded_by ?? "") !== String(req.user?.id ?? "")
    ) {
      return res.status(403).json({
        error: "Only workspace admins or the file uploader can delete this file.",
      });
    }

    const nextResources = resources.filter(
      (r) => !(r && String(r.id) === String(resourceId)),
    );
    await db.query(
      "UPDATE projects SET resources = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND workspace_id = $3",
      [JSON.stringify(nextResources), projectId, req.workspace.id],
    );

    if (isStorageConfigured() && target.url && !String(target.url).startsWith("data:")) {
      const key = extractKeyFromPublicUrl(target.url);
      if (key) {
        await deleteObject(key).catch(() => undefined);
      }
    }

    const userId = req.user?.id ?? req.workspace.owner_id;
    const quotaBytes = getUserStorageQuotaBytes();
    const usedBytes = await getUserStorageUsageBytes(db, userId);

    res.json({
      success: true,
      deleted_id: resourceId,
      used_bytes: usedBytes,
      quota_bytes: quotaBytes,
      remaining_bytes: Math.max(0, quotaBytes - usedBytes),
    });
  } catch (error) {
    console.error("deleteWorkspaceStorageResource error:", error);
    res.status(500).json({ error: "Failed to delete file resource" });
  }
};

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

exports.exportWorkspaceData = async (req, res) => {
  if (!req.workspace) {
    return res.status(404).json({ error: "No active workspace context" });
  }

  const format = String(req.query.format || "json").toLowerCase() === "csv" ? "csv" : "json";
  const wsId = req.workspace.id;

  try {
    const [projectsRes, tasksRes] = await Promise.all([
      db.query(
        `SELECT id, identifier, name, status, health, progress, start_date, due_date, created_at
         FROM projects WHERE workspace_id = $1 ORDER BY created_at DESC`,
        [wsId],
      ),
      db.query(
        `SELECT t.id, t.project_id, p.name AS project_name, p.identifier AS project_identifier,
                t.title, t.status, t.priority, t.progress, t.estimated_hours, t.actual_hours,
                t.start_date, t.due_date, t.created_at, t.completed_at, u.name AS assignee_name
         FROM tasks t
         JOIN projects p ON p.id = t.project_id
         LEFT JOIN users u ON u.id = t.assignee_id
         WHERE p.workspace_id = $1
         ORDER BY t.created_at DESC`,
        [wsId],
      ),
    ]);

    const safeSlug = String(req.workspace.slug || `workspace-${wsId}`)
      .replace(/[^a-z0-9-_]/gi, "-")
      .toLowerCase();
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (format === "csv") {
      const headers = [
        "type",
        "id",
        "project_name",
        "title",
        "status",
        "priority",
        "progress",
        "estimated_hours",
        "actual_hours",
        "assignee",
        "start_date",
        "due_date",
        "created_at",
      ];
      const rows = [
        headers.join(","),
        ...projectsRes.rows.map((p) =>
          [
            "project",
            p.id,
            p.name,
            p.name,
            p.status,
            p.health,
            p.progress,
            "",
            "",
            "",
            p.start_date,
            p.due_date,
            p.created_at ? new Date(p.created_at).toISOString() : "",
          ]
            .map(escapeCsvCell)
            .join(","),
        ),
        ...tasksRes.rows.map((t) =>
          [
            "task",
            t.id,
            t.project_name,
            t.title,
            t.status,
            t.priority,
            t.progress,
            t.estimated_hours ?? "",
            t.actual_hours ?? "",
            t.assignee_name,
            t.start_date,
            t.due_date,
            t.created_at ? new Date(t.created_at).toISOString() : "",
          ]
            .map(escapeCsvCell)
            .join(","),
        ),
      ];
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="kriri-${safeSlug}-${dateStamp}.csv"`,
      );
      return res.send(rows.join("\n"));
    }

    const payload = {
      exported_at: new Date().toISOString(),
      workspace: {
        id: req.workspace.id,
        name: req.workspace.name,
        slug: req.workspace.slug,
      },
      projects: projectsRes.rows,
      tasks: tasksRes.rows,
    };
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="kriri-${safeSlug}-${dateStamp}.json"`,
    );
    return res.send(JSON.stringify(payload, null, 2));
  } catch (error) {
    console.error("exportWorkspaceData error:", error);
    res.status(500).json({ error: "Failed to export workspace data" });
  }
};

