const { z } = require("zod");

exports.normalizeProjectStatus = (status) => {
  if (!status) return status;
  const norm = String(status).toLowerCase().trim();
  if (norm === "backlog") return "Backlog";
  if (norm === "planned" || norm === "planning" || norm === "todo" || norm === "to do") return "Planned";
  if (norm === "in progress" || norm === "in-progress" || norm === "active") return "In Progress";
  if (norm === "in review" || norm === "review") return "In Review";
  if (norm === "paused" || norm === "on hold") return "Paused";
  if (norm === "completed" || norm === "done") return "Completed";
  if (norm === "canceled" || norm === "cancelled") return "Canceled";
  return status;
};

exports.projectSchema = z.object({
  name: z.string().min(1, "Name is required"),
  identifier: z.string().optional(),
  icon: z.string().max(64).optional().nullable(),
  icon_color: z.string().max(32).optional().nullable(),
  description: z.string().optional().nullable(),
  short_summary: z.string().optional().nullable(),
  status: z
    .enum([
      "Backlog",
      "Planning",
      "Planned",
      "In Progress",
      "In Review",
      "Paused",
      "Done",
      "Completed",
      "Canceled",
      "Archived",
    ])
    .optional(),
  health: z.enum(["On Track", "At Risk", "Off Track"]).optional(),
  priority: z
    .enum(["No priority", "Urgent", "High", "Medium", "Low"])
    .optional(),
  start_date: z.string().optional().nullable(),
  due_date: z.string().optional().nullable(),
  lead: z
    .object({ id: z.number().optional(), assign_current: z.boolean().optional() })
    .optional()
    .nullable(),
  members: z
    .array(z.object({ id: z.number(), role: z.string().optional() }))
    .optional(),
  labels: z.array(z.string()).optional(),
  resources: z
    .array(
      z.object({
        id: z.string().optional(),
        title: z.string().min(1).max(200),
        url: z.string().min(1).max(8_000_000),
        kind: z.enum(["link", "file"]).optional(),
        content_type: z.string().max(120).optional().nullable(),
        size_bytes: z.number().nonnegative().optional().nullable(),
        uploaded_by: z.union([z.number(), z.string()]).optional().nullable(),
        added_at: z.string().optional(),
      }),
    )
    .optional(),
  updates: z
    .array(
      z.object({
        id: z.string(),
        kind: z.enum(["update", "comment"]).default("update"),
        health: z.enum(["On Track", "At Risk", "Off Track"]).optional().nullable(),
        body: z.string().min(1).max(10000),
        author_name: z.string().max(200).optional().nullable(),
        author_avatar: z.string().max(1000).optional().nullable(),
        created_at: z.string(),
      }),
    )
    .optional(),
  progress: z.number().min(0).max(100).optional(),
  milestones: z
    .array(
      z.object({
        id: z.number().optional(),
        name: z.string().optional(),
        title: z.string().optional(),
        desc: z.string().optional().nullable(),
        description: z.string().optional().nullable(),
        date: z.string().optional().nullable(),
        due_date: z.string().optional().nullable(),
        status: z.string().optional(),
      }),
    )
    .optional(),
  dependencies: z.any().optional(),
  position: z.number().optional(),
});

exports.taskSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional().nullable(),
  status: z
    .enum(["Backlog", "Todo", "In Progress", "In Review", "Done", "Canceled"])
    .optional(),
  priority: z
    .enum(["No priority", "Urgent", "High", "Medium", "Low"])
    .optional(),
  assignee_id: z.number().optional().nullable(),
  project_id: z.number().optional().nullable(),
  start_date: z.string().optional().nullable(),
  due_date: z.string().optional().nullable(),
  progress: z.number().min(0).max(100).optional(),
  position: z.number().optional(),
  parent_task_id: z.number().optional().nullable(),
});

exports.taskUpdateSchema = exports.taskSchema.partial();

exports.dependencySchema = z.object({
  depends_on_task_id: z.number({ required_error: "depends_on_task_id is required" }),
  type: z.enum(["blocks", "blocked_by", "relates_to"]).optional(),
});

exports.milestoneSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional().nullable(),
  due_date: z.string().optional().nullable(),
  status: z.string().optional(),
  project_id: z.number().optional().nullable(),
});

exports.commentSchema = z.object({
  content: z.string().min(1, "Content is required"),
  task_id: z.number().optional().nullable(),
  project_id: z.number().optional().nullable(),
});
