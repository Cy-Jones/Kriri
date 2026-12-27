const db = require("../config/database");
const { handleError } = require("../utils/errorHandler");
const { getIO, safeGetIO } = require("../socket");
const {
  generateProjectSlug,
  generateProjectIdentifier,
} = require("../utils/slug");
const {
  isGuestRequest,
  getGuestProjectPredicate,
  canAccessProjectForRequest,
} = require("../utils/permissions");
const {
  isStorageConfigured,
  uploadBuffer,
  checkUserStorageQuota,
  buildQuotaExceededPayload,
} = require("../services/storage.service");

const ALLOWED_RESOURCE_TYPES = Object.freeze({
  ".pdf": { mime: "application/pdf", isImage: false },
  ".md": { mime: "text/markdown; charset=utf-8", isImage: false },
  ".markdown": { mime: "text/markdown; charset=utf-8", isImage: false },
  ".txt": { mime: "text/plain; charset=utf-8", isImage: false },
  ".csv": { mime: "text/csv; charset=utf-8", isImage: false },
  ".json": { mime: "application/json; charset=utf-8", isImage: false },
  ".png": { mime: "image/png", isImage: true },
  ".jpg": { mime: "image/jpeg", isImage: true },
  ".jpeg": { mime: "image/jpeg", isImage: true },
  ".webp": { mime: "image/webp", isImage: true },
  ".doc": { mime: "application/msword", isImage: false },
  ".docx": {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    isImage: false,
  },
  ".xls": { mime: "application/vnd.ms-excel", isImage: false },
  ".xlsx": {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    isImage: false,
  },
});

exports.getAllProjects = async (req, res) => {
  try {
    const guestFilter = isGuestRequest(req)
      ? `AND ${getGuestProjectPredicate("p", "$2")}`
      : "";
    const params = isGuestRequest(req)
      ? [req.workspace.id, req.user.id]
      : [req.workspace.id];

    const { rows } = await db.query(
      `
      WITH ws_projects AS (
        SELECT p.*
        FROM projects p
        WHERE p.workspace_id = $1
        ${guestFilter}
      ),
      task_counts AS (
        SELECT t.project_id, COUNT(*)::int as issue_count
        FROM tasks t
        JOIN ws_projects wp ON t.project_id = wp.id
        GROUP BY t.project_id
      ),
      dependency_counts AS (
        SELECT t.project_id, COUNT(DISTINCT td.task_id)::int as dependencies_count
        FROM tasks t
        JOIN task_dependencies td ON t.id = td.task_id
        JOIN ws_projects wp ON t.project_id = wp.id
        GROUP BY t.project_id
      ),
      member_stats AS (
        SELECT 
          pm.project_id, 
          json_agg(json_build_object('id', u.id, 'name', u.name, 'email', u.email, 'avatar_url', u.avatar_url, 'role', pm.role)) as members
        FROM project_members pm
        JOIN ws_projects wp ON pm.project_id = wp.id
        JOIN users u ON pm.user_id = u.id
        GROUP BY pm.project_id
      ),
      milestone_stats AS (
        SELECT 
          m.project_id, 
          json_agg(m) as milestones
        FROM milestones m
        JOIN ws_projects wp ON m.project_id = wp.id
        GROUP BY m.project_id
      )
      SELECT 
        wp.*,
        row_to_json(u) as lead,
        row_to_json(cu) as creator,
        COALESCE(ms.members, '[]'::json) as members,
        COALESCE(mls.milestones, '[]'::json) as milestones,
        COALESCE(tc.issue_count, 0) as issue_count,
        COALESCE(dc.dependencies_count, 0) as dependencies_count,
        COALESCE(dc.dependencies_count, 0) as blocked_tasks_count
      FROM ws_projects wp
      LEFT JOIN users u ON wp.lead_id = u.id
      LEFT JOIN users cu ON wp.owner_id = cu.id
      LEFT JOIN task_counts tc ON wp.id = tc.project_id
      LEFT JOIN dependency_counts dc ON wp.id = dc.project_id
      LEFT JOIN member_stats ms ON wp.id = ms.project_id
      LEFT JOIN milestone_stats mls ON wp.id = mls.project_id
      ORDER BY wp.created_at DESC
    `,
      params,
    );

    // Process JSON returns if null
    const processedRows = rows.map((row) => ({
      ...row,
      members: row.members || [],
      milestones: row.milestones || [],
      labels: row.labels || [],
      issue_count: parseInt(row.issue_count || 0, 10),
      dependencies_count: parseInt(row.dependencies_count || 0, 10),
      blocked_tasks_count: parseInt(row.blocked_tasks_count || row.dependencies_count || 0, 10),
    }));

    res.json(processedRows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getProjectById = async (req, res) => {
  try {
    const { id } = req.params;
    const access = await canAccessProjectForRequest(req, id);
    if (!access.exists) {
      return res.status(404).json({ error: "Project not found" });
    }
    if (!access.allowed) {
      return res.status(403).json({
        error: "Forbidden: Guests can only view assigned or shared projects",
      });
    }
    const isNumeric = /^\d+$/.test(id);
    const { rows } = await db.query(
      `
      SELECT 
        p.*,
        row_to_json(u) as lead,
        row_to_json(cu) as creator,
        (
          SELECT json_agg(json_build_object('id', u2.id, 'name', u2.name, 'email', u2.email, 'avatar_url', u2.avatar_url, 'role', pm.role))
          FROM project_members pm
          JOIN users u2 ON pm.user_id = u2.id
          WHERE pm.project_id = p.id
        ) as members,
        (
          SELECT json_agg(m)
          FROM milestones m WHERE m.project_id = p.id
        ) as milestones,
        (
          SELECT COUNT(*)::int
          FROM tasks t WHERE t.project_id = p.id
        ) as issue_count,
        (
          SELECT COUNT(DISTINCT td.task_id)::int
          FROM tasks t
          JOIN task_dependencies td ON t.id = td.task_id
          WHERE t.project_id = p.id
        ) as dependencies_count,
        (
          SELECT COUNT(DISTINCT td.task_id)::int
          FROM tasks t
          JOIN task_dependencies td ON t.id = td.task_id
          WHERE t.project_id = p.id
        ) as blocked_tasks_count
      FROM projects p
      LEFT JOIN users u ON p.lead_id = u.id
      LEFT JOIN users cu ON p.owner_id = cu.id
      WHERE (p.id = $1 OR p.identifier = $2 OR p.slug = $2) AND p.workspace_id = $3
    `,
      [isNumeric ? parseInt(id, 10) : -1, id, req.workspace.id],
    );

    if (rows.length === 0)
      return res.status(404).json({ error: "Project not found" });

    const project = rows[0];
    project.members = project.members || [];
    project.milestones = project.milestones || [];
    project.labels = project.labels || [];
    project.issue_count = parseInt(project.issue_count || 0, 10);
    project.dependencies_count = parseInt(project.dependencies_count || 0, 10);
    project.blocked_tasks_count = parseInt(project.blocked_tasks_count || 0, 10);

    res.json(project);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

const { projectSchema, normalizeProjectStatus } = require("../validators");

/**
 * Inserts and broadcasts a project lead assignment notification when another user is assigned as lead.
 */
const notifyProjectLeadAssignment = async ({
  workspaceId,
  project,
  leadId,
  actor,
  actorClerkId,
  isUpdate = false,
}) => {
  if (!leadId || !project || !actor || Number(leadId) === Number(actor.id)) {
    return null;
  }

  try {
    const leadRes = await db.query(
      "SELECT clerk_user_id FROM users WHERE id = $1",
      [leadId],
    );
    const recipientClerkId = leadRes.rows[0]?.clerk_user_id;
    if (!recipientClerkId) return null;

    const actorName = actor.name || actor.email || "A teammate";
    const title = isUpdate ? "Project Lead Assigned" : "Assigned as Project Lead";
    const message = `${actorName} assigned you as the lead of project "${project.name}".`;

    const { rows } = await db.query(
      `INSERT INTO notifications
       (workspace_id, user_id, actor_id, type, title, message, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        workspaceId,
        recipientClerkId,
        actorClerkId || actor.clerk_user_id || null,
        "project_assigned",
        title,
        message,
        "project",
        project.id,
      ],
    );

    const createdNotif = rows[0] || null;
    if (createdNotif) {
      safeGetIO()
        ?.to(`workspace_${workspaceId}`)
        .emit("NOTIFICATION_CREATED", {
          ...createdNotif,
          actor_name: actorName,
          actor_avatar: actor.avatar_url || null,
          project_name: project.name,
          project_identifier: project.identifier || project.slug,
          project_id: project.id,
          project_status: project.status,
          project_priority: project.priority,
          project_health: project.health,
          project_due_date: project.due_date,
        });
    }
    return createdNotif;
  } catch (notifErr) {
    console.error("Error creating project lead notification:", notifErr);
    return null;
  }
};

exports.createProject = async (req, res) => {
  try {
    const validatedData = projectSchema.parse(req.body);
    const {
      name,
      description,
      short_summary,
      status,
      health,
      priority,
      start_date,
      due_date,
      lead,
      members,
      labels,
      progress,
      milestones,
      dependencies,
      position,
    } = validatedData;

    const client = await db.pool.connect();
    try {
      await client.query("BEGIN");
      const workspace_id = req.workspace.id;
      await client.query("SELECT pg_advisory_xact_lock(hashtext('project_create_' || $1))", [workspace_id]);
      const slug = await generateProjectSlug(name, workspace_id, client);
      const identifier = await generateProjectIdentifier(
        workspace_id,
        req.user?.name,
        client,
      );

      // Extract lead_id from lead object (if provided)
      const lead_id = lead && lead.id ? lead.id : (lead && lead.assign_current ? req.user.id : null);

      const { rows } = await client.query(
        `INSERT INTO projects (
          workspace_id, owner_id, name, slug, identifier, description, short_summary, status, health, priority, start_date, due_date,
          lead_id, labels, progress, position
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING *`,
        [
          workspace_id,
          req.user.id,
          name,
          slug,
          identifier,
          description,
          short_summary,
          normalizeProjectStatus(status) || "Planned",
          health || "On Track",
          priority || "Medium",
          start_date || null,
          due_date || null,
          lead_id,
          labels ? JSON.stringify(labels) : "[]",
          progress || 0,
          position || 1,
        ],
      );
      const newProject = rows[0];

      // Insert project members
      if (members && Array.isArray(members)) {
        for (const member of members) {
          // Assume member object has user id
          if (member.id) {
            await client.query(
              "INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
              [newProject.id, member.id, member.role || "Member"],
            );
          }
        }
      }

      // Insert milestones
      if (milestones && Array.isArray(milestones)) {
        for (const m of milestones) {
          if (m.name || m.title) {
            await client.query(
              "INSERT INTO milestones (project_id, name, description, due_date) VALUES ($1, $2, $3, $4)",
              [
                newProject.id,
                m.name || m.title,
                m.desc || m.description || null,
                m.date || m.due_date || null,
              ],
            );
          }
        }
      }

      if (newProject.owner_id) {
        const { rows: creatorRows } = await client.query(
          "SELECT row_to_json(cu) as creator FROM users cu WHERE cu.id = $1",
          [newProject.owner_id],
        );
        newProject.creator = creatorRows[0]?.creator || null;
      } else {
        newProject.creator = null;
      }

      await client.query("COMMIT");

      if (lead_id) {
        await notifyProjectLeadAssignment({
          workspaceId: workspace_id,
          project: newProject,
          leadId: lead_id,
          actor: req.user,
          actorClerkId: req.auth?.userId || req.user?.clerk_user_id,
          isUpdate: false,
        });
      }

      try {
        getIO()
          .to(`workspace_${workspace_id}`)
          .emit("PROJECT_CREATED", newProject);
      } catch (e) {
        console.error("Socket error emitting PROJECT_CREATED:", e);
      }

      // Return created project (to avoid complex re-querying, we just respond with 201)
      res.status(201).json(newProject);
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch (rbErr) {
        console.error("Rollback error:", rbErr);
      }
      console.error("Error creating project:", error);
      res.status(500).json({ error: "Server error" });
    } finally {
      client.release();
    }
  } catch (error) {
    return handleError(res, error);
  }
};

exports.updateProject = async (req, res) => {
  const { id } = req.params;

  try {
    const validatedData = projectSchema.partial().parse(req.body);
    const {
      name,
      description,
      short_summary,
      status,
      health,
      priority,
      start_date,
      due_date,
      position,
      lead,
      members,
      labels,
      resources,
      updates,
      progress,
      milestones,
      icon,
      icon_color,
    } = validatedData;

    const client = await db.pool.connect();
    try {
      await client.query("BEGIN");

      const existingRes = await client.query(
        "SELECT id, lead_id FROM projects WHERE id = $1 AND workspace_id = $2",
        [id, req.workspace.id],
      );
      if (existingRes.rows.length === 0) {
        try {
          await client.query("ROLLBACK");
        } catch (rbErr) {
          console.error("Rollback error:", rbErr);
        }
        return res.status(404).json({ error: "Project not found" });
      }
      const existingLeadId = existingRes.rows[0].lead_id;

      // Extract lead_id
      let lead_id = undefined;
      if (lead !== undefined) {
        lead_id = lead && lead.id ? lead.id : (lead && lead.assign_current ? req.user.id : null);
      }

      const { rows } = await client.query(
        `UPDATE projects 
         SET name = CASE WHEN $1::boolean THEN $2 ELSE name END,
             description = CASE WHEN $3::boolean THEN $4 ELSE description END,
             short_summary = CASE WHEN $5::boolean THEN $6 ELSE short_summary END,
             status = CASE WHEN $7::boolean THEN $8 ELSE status END,
             health = CASE WHEN $9::boolean THEN $10 ELSE health END,
             priority = CASE WHEN $11::boolean THEN $12 ELSE priority END,
             start_date = CASE WHEN $13::boolean THEN $14 ELSE start_date END,
             due_date = CASE WHEN $15::boolean THEN $16 ELSE due_date END,
             position = CASE WHEN $17::boolean THEN $18 ELSE position END,
             lead_id = CASE WHEN $19::boolean THEN $20 ELSE lead_id END,
             labels = CASE WHEN $21::boolean THEN $22 ELSE labels END,
             progress = CASE WHEN $23::boolean THEN $24 ELSE progress END,
             icon = CASE WHEN $25::boolean THEN $26 ELSE icon END,
             icon_color = CASE WHEN $27::boolean THEN $28 ELSE icon_color END,
             resources = CASE WHEN $29::boolean THEN $30 ELSE resources END,
             updates = CASE WHEN $31::boolean THEN $32 ELSE updates END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $33 AND workspace_id = $34 RETURNING *`,
        [
          name !== undefined,
          name || null,
          description !== undefined,
          description !== undefined ? description : null,
          short_summary !== undefined,
          short_summary !== undefined ? short_summary : null,
          status !== undefined,
          status ? normalizeProjectStatus(status) : null,
          health !== undefined,
          health || null,
          priority !== undefined,
          priority || null,
          start_date !== undefined,
          start_date !== undefined ? start_date : null,
          due_date !== undefined,
          due_date !== undefined ? due_date : null,
          position !== undefined,
          position !== undefined ? position : null,
          lead !== undefined,
          lead_id,
          labels !== undefined,
          labels ? JSON.stringify(labels) : null,
          progress !== undefined,
          progress !== undefined ? progress : null,
          icon !== undefined,
          icon !== undefined ? icon : null,
          icon_color !== undefined,
          icon_color !== undefined ? icon_color : null,
          resources !== undefined,
          resources !== undefined ? JSON.stringify(resources) : null,
          updates !== undefined,
          updates !== undefined ? JSON.stringify(updates) : null,
          id,
          req.workspace.id,
        ],
      );
      if (rows.length === 0) {
        try {
          await client.query("ROLLBACK");
        } catch (rbErr) {
          console.error("Rollback error:", rbErr);
        }
        return res.status(404).json({ error: "Project not found" });
      }

      // Sync members if provided
      if (members && Array.isArray(members)) {
        await client.query(
          "DELETE FROM project_members WHERE project_id = $1",
          [id],
        );
        for (const member of members) {
          if (member.id) {
            await client.query(
              "INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3)",
              [id, member.id, member.role || "Member"],
            );
          }
        }
      }

      // Sync milestones safely: update existing, insert new, delete removed
      if (milestones && Array.isArray(milestones)) {
        const incomingIds = milestones.map((m) => m.id).filter(Boolean);
        if (incomingIds.length > 0) {
          const placeholders = incomingIds.map((_, i) => `$${i + 2}`).join(", ");
          await client.query(
            `DELETE FROM milestones WHERE project_id = $1 AND id NOT IN (${placeholders})`,
            [id, ...incomingIds],
          );
        } else if (milestones.length === 0 && req.body.clear_milestones === true) {
          await client.query("DELETE FROM milestones WHERE project_id = $1", [
            id,
          ]);
        }

        for (const m of milestones) {
          const name = m.name || m.title;
          const desc = m.desc || m.description || null;
          const dueDate = m.date || m.due_date || null;
          if (!name) continue;

          if (m.id) {
            await client.query(
              "UPDATE milestones SET name = $1, description = $2, due_date = $3 WHERE id = $4 AND project_id = $5",
              [name, desc, dueDate, m.id, id],
            );
          } else {
            await client.query(
              "INSERT INTO milestones (project_id, name, description, due_date) VALUES ($1, $2, $3, $4)",
              [id, name, desc, dueDate],
            );
          }
        }
      }

      await client.query("COMMIT");

      const updatedProject = rows[0];
      if (
        lead_id !== undefined &&
        lead_id !== null &&
        Number(lead_id) !== Number(existingLeadId)
      ) {
        await notifyProjectLeadAssignment({
          workspaceId: req.workspace.id,
          project: updatedProject,
          leadId: lead_id,
          actor: req.user,
          actorClerkId: req.auth?.userId || req.user?.clerk_user_id,
          isUpdate: true,
        });
      }

      try {
        getIO()
          .to(`workspace_${req.workspace.id}`)
          .emit("PROJECT_UPDATED", updatedProject);
      } catch (e) {
        console.error("Socket error emitting PROJECT_UPDATED:", e);
      }

      res.json(updatedProject);
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch (rbErr) {
        console.error("Rollback error:", rbErr);
      }
      console.error("Error updating project:", error);
      res.status(500).json({ error: "Server error" });
    } finally {
      client.release();
    }
  } catch (error) {
    return handleError(res, error);
  }
};

exports.uploadProjectResource = async (req, res) => {
  const { id } = req.params;
  if (!req.workspace) {
    return res.status(404).json({ error: "No active workspace context" });
  }

  const { fileName, dataUrl } = req.body || {};
  if (!fileName || typeof fileName !== "string" || !dataUrl || typeof dataUrl !== "string") {
    return res.status(400).json({ error: "fileName and dataUrl are required" });
  }

  const rawName = fileName.trim();
  const dotIdx = rawName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? rawName.slice(dotIdx).toLowerCase() : "";
  const allowedType = ALLOWED_RESOURCE_TYPES[ext];
  if (!allowedType) {
    return res.status(400).json({
      error: "Unsupported file type. Allowed: PDF, MD, TXT, CSV, JSON, PNG, JPG, WebP, DOC/DOCX, XLS/XLSX.",
    });
  }

  const match = dataUrl.match(/^data:([^;,]+);base64,(.+)$/i);
  if (!match) {
    return res.status(400).json({ error: "Invalid base64 file payload" });
  }

  const dataUriMime = match[1].trim().toLowerCase();
  if (dataUriMime.includes("html") || dataUriMime.includes("svg")) {
    return res.status(400).json({ error: "HTML and SVG uploads are not allowed." });
  }

  // Always derive Content-Type from the server-side extension allowlist
  const mime = allowedType.mime;
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, "base64");
  const maxSize = 5 * 1024 * 1024; // 5MB
  if (buffer.length > maxSize) {
    return res.status(400).json({
      error: "File size exceeds 5MB limit. Please choose a smaller file.",
    });
  }

  try {
    const projRes = await db.query(
      "SELECT id, resources FROM projects WHERE id = $1 AND workspace_id = $2",
      [id, req.workspace.id],
    );
    if (projRes.rows.length === 0) {
      return res.status(404).json({ error: "Project not found" });
    }

    const quota = await checkUserStorageQuota(db, {
      userId: req.user?.id ?? req.workspace.owner_id,
      incomingBytes: buffer.length,
    });
    if (!quota.allowed) {
      return res.status(413).json(buildQuotaExceededPayload(quota));
    }

    const safeName = rawName
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || `file${ext}`;

    let resourceUrl = `data:${mime};base64,${base64Data}`;
    if (isStorageConfigured()) {
      const key = `workspaces/${req.workspace.id}/projects/${id}/resources/${Date.now()}-${safeName}`;
      resourceUrl = await uploadBuffer({
        key,
        buffer,
        contentType: mime,
        cacheControl: "public, max-age=31536000, immutable",
        ...(!allowedType.isImage
          ? { contentDisposition: `attachment; filename="${safeName}"` }
          : {}),
      });
    } else {
      console.warn(
        "[Storage] R2 is not configured — storing uploaded project resource data URI in Postgres (local dev only).",
      );
    }

    const newResource = {
      id: `res-${Date.now()}`,
      title: rawName,
      url: resourceUrl,
      kind: "file",
      content_type: mime,
      size_bytes: buffer.length,
      uploaded_by: req.user?.id ?? null,
      added_at: new Date().toISOString(),
    };

    const existing = Array.isArray(projRes.rows[0].resources)
      ? projRes.rows[0].resources
      : [];
    const nextResources = [...existing, newResource];

    await db.query(
      "UPDATE projects SET resources = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND workspace_id = $3",
      [JSON.stringify(nextResources), id, req.workspace.id],
    );

    res.status(201).json({
      success: true,
      resource: newResource,
      resources: nextResources,
      storage: {
        used_bytes: quota.nextBytes,
        quota_bytes: quota.quotaBytes,
        remaining_bytes: Math.max(0, quota.quotaBytes - quota.nextBytes),
      },
    });
  } catch (err) {
    console.error("uploadProjectResource error:", err);
    res.status(500).json({ error: "Failed to upload project resource" });
  }
};

exports.deleteProject = async (req, res) => {
  const { id } = req.params;
  try {
    const { rows } = await db.query(
      "DELETE FROM projects WHERE id = $1 AND workspace_id = $2 RETURNING *",
      [id, req.workspace.id],
    );
    if (rows.length === 0)
      return res.status(404).json({ error: "Project not found" });

    try {
      getIO().to(`workspace_${req.workspace.id}`).emit("PROJECT_DELETED", { id: rows[0].id });
    } catch (e) {
      console.error("Socket error emitting PROJECT_DELETED:", e);
    }

    res.json({ message: "Project deleted successfully", project: rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};
