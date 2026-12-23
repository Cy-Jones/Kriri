const db = require("../config/database");
const { handleError } = require("../utils/errorHandler");
const { safeGetIO } = require("../socket");
const { canAccessTaskForRequest } = require("../utils/permissions");
const { sendMentionEmail } = require("../services/email.service");

const TOKEN_MARKUP_RE = /\[@((?:\\[\s\S]|[^\\\]])*)\]\(([\w-]+):((?:\\[\s\S]|[^\\()])*)\)/g;
const unescapeTokenValue = (val) => String(val || "").replace(/\\([\s\S])/g, "$1");

function formatCommentSnippet(content) {
  return String(content || "")
    .replace(TOKEN_MARKUP_RE, (_, rawLabel, type, rawValue) => {
      const label = unescapeTokenValue(rawLabel);
      const value = unescapeTokenValue(rawValue);
      if (type === "member") return label.startsWith("@") ? label : `@${label}`;
      if (type === "task") return `#${value} (${label})`;
      return label;
    })
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 140);
}

function extractMentionedUserIds(content) {
  const ids = [];
  const seen = new Set();
  for (const match of String(content || "").matchAll(TOKEN_MARKUP_RE)) {
    if (match[2] !== "member") continue;
    const parsed = parseInt(unescapeTokenValue(match[3]), 10);
    if (Number.isInteger(parsed) && parsed > 0 && !seen.has(parsed)) {
      seen.add(parsed);
      ids.push(parsed);
    }
  }
  return ids;
}

/**
 * Notifies all relevant task thread participants (assignee, reporter, assigner, prior commenters)
 * except the author of the new comment.
 */
const notifyTaskCommentParticipants = async ({
  workspaceId,
  taskId,
  commenter,
  commenterClerkId,
  content,
}) => {
  const [taskDetailsRes, priorCommentersRes, assignersRes] = await Promise.all([
    db.query(
      `SELECT
         t.title,
         t.status as task_status,
         t.priority as task_priority,
         t.due_date as task_due_date,
         t.project_id,
         p.name as project_name,
         p.slug as project_slug,
         p.identifier as project_identifier,
         a.clerk_user_id as assignee_clerk_id,
         r.clerk_user_id as reporter_clerk_id
       FROM tasks t
       JOIN projects p ON t.project_id = p.id
       LEFT JOIN users a ON t.assignee_id = a.id
       LEFT JOIN users r ON t.reporter_id = r.id
       WHERE t.id = $1 AND p.workspace_id = $2`,
      [taskId, workspaceId],
    ),
    db.query(
      `SELECT DISTINCT u.clerk_user_id
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.task_id = $1 AND u.clerk_user_id IS NOT NULL`,
      [taskId],
    ),
    db.query(
      `SELECT DISTINCT n.actor_id as clerk_user_id
       FROM notifications n
       JOIN users u ON n.actor_id = u.clerk_user_id
       WHERE n.workspace_id = $1
         AND n.entity_type = 'task'
         AND n.entity_id = $2
         AND n.type IN ('task_assigned', 'assignment')
         AND n.actor_id IS NOT NULL`,
      [workspaceId, taskId],
    ),
  ]);

  if (taskDetailsRes.rows.length === 0) return [];
  const taskInfo = taskDetailsRes.rows[0];

  let mentionedClerkIds = [];
  const mentionedUserIds = extractMentionedUserIds(content);
  if (mentionedUserIds.length > 0) {
    const mentionedRes = await db.query(
      `SELECT DISTINCT u.clerk_user_id, u.email, u.id
       FROM workspace_members wm
       JOIN users u ON wm.user_id = u.id
       LEFT JOIN project_members pm ON pm.project_id = $3 AND pm.user_id = u.id
       LEFT JOIN tasks t ON t.id = $4
       WHERE wm.workspace_id = $1
         AND u.id = ANY($2::int[])
         AND u.clerk_user_id IS NOT NULL
         AND (LOWER(wm.role) != 'guest' OR t.assignee_id = u.id OR t.reporter_id = u.id OR pm.user_id IS NOT NULL)`,
      [workspaceId, mentionedUserIds, taskInfo.project_id, taskId],
    );
    mentionedClerkIds = mentionedRes.rows.map((r) => r.clerk_user_id);
    for (const r of mentionedRes.rows) {
      if (r.email && r.id !== commenter?.id) {
        sendMentionEmail({ email: r.email, actorName: commenter?.name || "A teammate", taskTitle: taskInfo.title, taskId, excerpt: formatCommentSnippet(content) });
      }
    }
  }

  let resolvedCommenterClerkId = commenterClerkId || commenter?.clerk_user_id || null;
  if (!resolvedCommenterClerkId && commenter?.id) {
    const actorRes = await db.query(
      "SELECT clerk_user_id FROM users WHERE id = $1",
      [commenter.id],
    );
    resolvedCommenterClerkId = actorRes.rows[0]?.clerk_user_id || null;
  }

  const recipientIds = new Set();
  for (const cid of [
    taskInfo.assignee_clerk_id,
    taskInfo.reporter_clerk_id,
    ...priorCommentersRes.rows.map((r) => r.clerk_user_id),
    ...assignersRes.rows.map((r) => r.clerk_user_id),
    ...mentionedClerkIds,
  ]) {
    if (cid && cid !== resolvedCommenterClerkId) {
      recipientIds.add(cid);
    }
  }

  if (recipientIds.size === 0) return [];

  const actorName = commenter?.name || commenter?.email || "A teammate";
  const snippet = formatCommentSnippet(content);
  const message = snippet
    ? `${actorName} commented on "${taskInfo.title}": "${snippet}"`
    : `${actorName} commented on issue "${taskInfo.title}".`;

  const io = safeGetIO();
  const created = [];

  for (const recipientClerkId of recipientIds) {
    const notifRes = await db.query(
      `INSERT INTO notifications
       (workspace_id, user_id, actor_id, type, title, message, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        workspaceId,
        recipientClerkId,
        resolvedCommenterClerkId,
        "task_comment",
        "New Comment",
        message,
        "task",
        taskId,
      ],
    );

    const notifRow = notifRes.rows[0];
    if (notifRow) {
      created.push(notifRow);
      io?.to(`workspace_${workspaceId}`).emit("NOTIFICATION_CREATED", {
        ...notifRow,
        actor_name: actorName,
        actor_avatar: commenter?.avatar_url || null,
        project_name: taskInfo.project_name,
        project_identifier: taskInfo.project_slug || taskInfo.project_identifier,
        project_id: taskInfo.project_id,
        task_title: taskInfo.title,
        task_status: taskInfo.task_status,
        task_priority: taskInfo.task_priority,
        task_due_date: taskInfo.task_due_date,
      });
    }
  }

  return created;
};

exports.getTaskComments = async (req, res) => {
  const { taskId } = req.params;
  try {
    const access = await canAccessTaskForRequest(req, taskId);
    if (!access.exists) {
      return res.status(404).json({ error: "Task not found in active workspace" });
    }
    if (!access.allowed) {
      return res.status(403).json({
        error: "Forbidden: Guests can only view comments on assigned or shared-project tasks",
      });
    }

    const { rows } = await db.query(
      `
      SELECT c.*, u.name as user_name, u.avatar_url 
      FROM comments c
      JOIN users u ON c.user_id = u.id
      JOIN tasks t ON c.task_id = t.id
      JOIN projects p ON t.project_id = p.id
      WHERE c.task_id = $1 AND p.workspace_id = $2
      ORDER BY c.created_at ASC
    `,
      [taskId, req.workspace.id],
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.addComment = async (req, res) => {
  try {
    const { commentSchema } = require("../validators");
    const rawTaskId = req.params?.taskId ? parseInt(req.params.taskId, 10) : req.body?.task_id;
    const validatedData = commentSchema.parse({
      ...req.body,
      task_id: rawTaskId,
    });
    const { task_id, content } = validatedData;
    const user_id = req.user.id;

    // Verify task belongs to active workspace
    const taskRes = await db.query(
      `
      SELECT t.id FROM tasks t
      JOIN projects p ON t.project_id = p.id
      WHERE t.id = $1 AND p.workspace_id = $2
    `,
      [task_id, req.workspace.id],
    );

    if (taskRes.rows.length === 0) {
      return res
        .status(403)
        .json({ error: "Task not found in active workspace" });
    }

    const { rows } = await db.query(
      "INSERT INTO comments (task_id, user_id, content) VALUES ($1, $2, $3) RETURNING *",
      [task_id, user_id, content],
    );

    // Notification Logic (Notify assignee, reporter, assigner, and thread participants)
    try {
      await notifyTaskCommentParticipants({
        workspaceId: req.workspace.id,
        taskId: task_id,
        commenter: req.user,
        commenterClerkId: req.auth?.userId || req.user?.clerk_user_id,
        content,
      });
    } catch (notifErr) {
      console.error("Error creating notification for comment:", notifErr);
    }

    const comment = {
      ...rows[0],
      user_name: req.user?.name || "User",
      avatar_url: req.user?.avatar_url || null,
    };

    safeGetIO()
      ?.to(`workspace_${req.workspace.id}`)
      .emit("COMMENT_CREATED", comment);

    res.status(201).json(comment);
  } catch (error) {
    return handleError(res, error);
  }
};
