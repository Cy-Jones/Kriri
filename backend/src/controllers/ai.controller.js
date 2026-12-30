const db = require("../config/database");
const openRouterClient = require("../services/ai/openrouter.client");
const analyticsEngine = require("../services/ai/analytics.engine");
const agentService = require("../services/ai/agent.service");
const ragService = require("../services/ai/rag.service");
const usageService = require("../services/ai/usage.service");
const rateLimiter = require("../services/ai/rateLimiter.service");
const circuitBreaker = require("../services/ai/circuitBreaker.service");
const { MODEL_REGISTRY } = require("../services/ai/model.registry");
const {
  normalizeRole,
  isAtLeastRole,
} = require("../utils/permissions");

/**
 * Assemble grounding context from PostgreSQL (tasks, milestones, project state)
 */
/**
 * Assemble grounding context from PostgreSQL (tasks, milestones, project state, workspace telemetry)
 */
async function assembleProjectContext(projectId, workspaceId) {
  if (!workspaceId) return { text: "No active workspace context.", stats: {} };

  const now = new Date();
  const currentDateStr = now.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const currentIsoDate = now.toISOString().split("T")[0]; // YYYY-MM-DD

  // 1. Fetch workspace info
  const wsRes = await db.query(
    `SELECT id, name, slug FROM workspaces WHERE id = $1`,
    [workspaceId]
  );
  const workspaceName = wsRes.rows[0]?.name || "Workspace";

  // 2. Fetch workspace members
  const membersRes = await db.query(
    `SELECT u.id, u.name, u.email, wm.role
     FROM workspace_members wm
     JOIN users u ON wm.user_id = u.id
     WHERE wm.workspace_id = $1`,
    [workspaceId]
  );
  const membersList = membersRes.rows;

  // 2b. Exact workspace-wide totals (independent of truncated prompt lists)
  const totalsRes = await db.query(
    `SELECT
       (SELECT count(*)::int FROM projects WHERE workspace_id = $1) AS total_projects,
       (SELECT count(*)::int FROM projects WHERE workspace_id = $1 AND status IN ('Completed', 'Done')) AS completed_projects,
       (SELECT count(*)::int FROM projects WHERE workspace_id = $1 AND health = 'At Risk') AS at_risk_projects,
       (SELECT count(*)::int FROM projects WHERE workspace_id = $1 AND health = 'Off Track') AS off_track_projects,
       (SELECT count(*)::int FROM tasks t JOIN projects p ON p.id = t.project_id WHERE p.workspace_id = $1) AS total_tasks,
       (SELECT count(*)::int FROM tasks t JOIN projects p ON p.id = t.project_id WHERE p.workspace_id = $1 AND t.status IN ('Done', 'Completed')) AS completed_tasks,
       (SELECT count(*)::int FROM tasks t JOIN projects p ON p.id = t.project_id WHERE p.workspace_id = $1 AND t.due_date IS NOT NULL AND t.due_date < NOW() AND t.status NOT IN ('Done', 'Completed', 'Cancelled')) AS overdue_tasks,
       (SELECT count(*)::int FROM milestones m JOIN projects p ON p.id = m.project_id WHERE p.workspace_id = $1) AS total_milestones`,
    [workspaceId]
  );
  const exactTotals = totalsRes.rows[0] || {
    total_projects: 0,
    completed_projects: 0,
    at_risk_projects: 0,
    off_track_projects: 0,
    total_tasks: 0,
    completed_tasks: 0,
    overdue_tasks: 0,
    total_milestones: 0,
  };

  // 3. Fetch recent projects in the workspace ordered by created_at DESC (capped at 50)
  const projRes = await db.query(
    `SELECT 
       p.id, p.name, p.slug, p.identifier, p.status, p.priority, p.health,
       p.created_at, p.updated_at, p.start_date, p.due_date,
       p.description, p.short_summary,
       u.name as lead_name,
       (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id) as total_tasks,
       (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.status = 'Done') as completed_tasks
     FROM projects p
     LEFT JOIN users u ON p.lead_id = u.id
     WHERE p.workspace_id = $1
     ORDER BY p.created_at DESC
     LIMIT 50`,
    [workspaceId]
  );
  const allProjects = projRes.rows;

  // 4. Fetch recent tasks across workspace
  const tasksRes = await db.query(
    `SELECT 
       t.id, t.title, t.status, t.priority, t.due_date, t.created_at,
       p.name as project_name, p.identifier as project_identifier,
       u.name as assignee_name
     FROM tasks t
     JOIN projects p ON t.project_id = p.id
     LEFT JOIN users u ON t.assignee_id = u.id
     WHERE p.workspace_id = $1
     ORDER BY t.created_at DESC
     LIMIT 40`,
    [workspaceId]
  );
  const allRecentTasks = tasksRes.rows;

  // 5. Fetch milestones
  const msRes = await db.query(
    `SELECT 
       m.id, m.name, m.status, m.due_date, m.created_at,
       p.name as project_name
     FROM milestones m
     JOIN projects p ON m.project_id = p.id
     WHERE p.workspace_id = $1
     ORDER BY m.due_date ASC NULLS LAST
     LIMIT 30`,
    [workspaceId]
  );
  const allMilestones = msRes.rows;

  // Specific project focused view if projectId is supplied
  let focusedProjectSection = "";
  if (projectId) {
    const p = allProjects.find((x) => x.id === parseInt(projectId, 10));
    if (p) {
      const projTasks = allRecentTasks.filter((t) => t.project_name === p.name);
      const projMilestones = allMilestones.filter((m) => m.project_name === p.name);
      focusedProjectSection = `
CURRENT FOCUSED PROJECT (Deep Dive):
- Name: "${p.name}" (Identifier: ${p.identifier || "N/A"}, ID: ${p.id})
- Status: ${p.status} | Priority: ${p.priority || "Medium"} | Health: ${p.health || "On Track"}
- Created: ${new Date(p.created_at).toISOString()} (${new Date(p.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })})
- Description: ${p.description || p.short_summary || "None"}
- Project Tasks (${projTasks.length}):
${projTasks.map((t) => `  * [${t.status}] "${t.title}" (Priority: ${t.priority}, Assignee: ${t.assignee_name || "Unassigned"}, Due: ${t.due_date ? new Date(t.due_date).toLocaleDateString() : "None"})`).join("\n") || "  * No tasks assigned"}
- Project Milestones:
${projMilestones.map((m) => `  * [${m.status}] "${m.name}" (Due: ${m.due_date ? new Date(m.due_date).toLocaleDateString() : "None"})`).join("\n") || "  * No milestones recorded"}
`;
    }
  }

  // Format project inventory with timestamps (truncate non-focused descriptions to 250 chars)
  const projectsListFormatted = allProjects.map((p, idx) => {
    const createdDate = new Date(p.created_at);
    const isFocused = projectId && parseInt(projectId, 10) === p.id;
    const rawDesc = p.description || p.short_summary || "No description provided.";
    const formattedDesc =
      !isFocused && rawDesc.length > 250
        ? `${rawDesc.slice(0, 250)}...`
        : rawDesc;
    return `${idx + 1}. **${p.name}**
   - Identifier: \`${p.identifier || "N/A"}\` | Database ID: ${p.id}
   - Created: ${createdDate.toISOString()} (${createdDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })})
   - Last Updated: ${new Date(p.updated_at).toISOString()}
   - Status: ${p.status} | Health: ${p.health || "On Track"} | Priority: ${p.priority || "Medium"}
   - Lead: ${p.lead_name || "Unassigned"}
   - Tasks: ${p.completed_tasks}/${p.total_tasks} completed
   - Description / Scope:
     ${formattedDesc.replace(/\n/g, "\n     ")}`;
  }).join("\n\n");

  const completedProjects = allProjects.filter((p) => p.status === "Completed" || p.status === "Done");
  const atRiskProjects = allProjects.filter((p) => p.health === "At Risk");
  const offTrackProjects = allProjects.filter((p) => p.health === "Off Track");

  const tasksListFormatted = allRecentTasks.map((t) => {
    const tCreated = new Date(t.created_at);
    return `- [ID: #${t.id}] [Status: ${t.status}] "${t.title}" (Project: ${t.project_name}, Assignee: ${t.assignee_name || "Unassigned"}, Priority: ${t.priority || "Medium"}, Created: ${tCreated.toISOString()}, Due: ${t.due_date ? new Date(t.due_date).toISOString() : "None"})`;
  }).join("\n");

  const text = `LIVE WORKSPACE DATA (Real-time Ground Truth from PostgreSQL):
Current Date & Time: ${now.toISOString()} (${currentDateStr})
Workspace: "${workspaceName}" (ID: ${workspaceId})
Workspace Members: ${membersList.map((m) => `${m.name} (User ID: ${m.id}, Role: ${m.role})`).join(", ") || "None"}
EXACT WORKSPACE TOTALS (Always report these exact counts — lists below may be capped for context size):
- Total Projects in Workspace: ${exactTotals.total_projects} (${exactTotals.completed_projects} completed, ${exactTotals.at_risk_projects} at risk, ${exactTotals.off_track_projects} off track)
- Total Tasks / Issues in Workspace: ${exactTotals.total_tasks} (${exactTotals.completed_tasks} completed, ${exactTotals.overdue_tasks} overdue)
- Total Milestones in Workspace: ${exactTotals.total_milestones}
${focusedProjectSection}
ALL PROJECTS IN THIS WORKSPACE (Showing ${allProjects.length} most recently created of ${exactTotals.total_projects} total):
${projectsListFormatted || "No projects found in this workspace."}

RECENT WORKSPACE TASKS / ISSUES (Showing ${allRecentTasks.length} most recently created of ${exactTotals.total_tasks} total):
${tasksListFormatted || "No tasks currently recorded."}

ACTIVE MILESTONES (Showing ${allMilestones.length} of ${exactTotals.total_milestones} total):
${allMilestones.length === 0 ? "No milestones recorded." : allMilestones.map((m) => `- [${m.status}] "${m.name}" (Project: ${m.project_name}, Due: ${m.due_date ? new Date(m.due_date).toISOString() : "None"})`).join("\n")}`;

  return {
    text,
    stats: {
      workspaceName,
      projectName: projectId ? allProjects.find((x) => x.id === parseInt(projectId, 10))?.name || "Project" : workspaceName,
      totalProjectsCount: exactTotals.total_projects,
      totalTasksCount: exactTotals.total_tasks,
      completedTasksCount: exactTotals.completed_tasks,
      overdueTasksCount: exactTotals.overdue_tasks,
      allProjects: allProjects.map((p) => ({
        id: p.id,
        name: p.name,
        identifier: p.identifier,
        status: p.status,
        priority: p.priority,
        health: p.health,
        created_at: p.created_at,
        created_at_formatted: new Date(p.created_at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
        description: p.description,
      })),
      mostRecentProject: allProjects[0] || null,
      completedProjectsCount: exactTotals.completed_projects,
      completedProjectsList: completedProjects.map((p) => p.name),
      atRiskProjectsCount: exactTotals.at_risk_projects,
      offTrackProjectsCount: exactTotals.off_track_projects,
      atRiskProjectsList: [...atRiskProjects, ...offTrackProjects].map((p) => `${p.name} (${p.health})`),
      openTasksCount: allRecentTasks.filter((t) => t.status !== "Done").length,
      overdueTasksCount: allRecentTasks.filter((t) => t.status !== "Done" && t.due_date && new Date(t.due_date) < now).length,
      recentTasks: allRecentTasks,
    },
  };
}

const PROMPT_TOKEN_RE = /\[@((?:\\[\s\S]|[^\\\]])*)\]\(([\w-]+):((?:\\[\s\S]|[^\\()])*)\)/g;
const unescapePromptTokenPart = (val) => String(val || "").replace(/\\([\s\S])/g, "$1");

function parsePromptTokens(text) {
  const input = String(text || "");
  let command = null;
  const projects = [];
  const tasks = [];
  const members = [];

  const readable = input
    .replace(PROMPT_TOKEN_RE, (_, rawLabel, type, rawValue) => {
      const label = unescapePromptTokenPart(rawLabel);
      const value = unescapePromptTokenPart(rawValue);
      if (type === "command") {
        if (!command) command = value || label.replace(/^\//, "");
        return label.startsWith("/") ? label : `/${label}`;
      }
      if (type === "project") {
        projects.push({ id: value, label });
        return `project "${label}" (ID: ${value})`;
      }
      if (type === "task") {
        tasks.push({ id: value, label });
        return `issue #${value} "${label}"`;
      }
      if (type === "member") {
        members.push({ id: value, label });
        return `${label} (User ID: ${value})`;
      }
      return label;
    })
    .replace(/\s+/g, " ")
    .trim();

  return { command, projects, tasks, members, readable };
}

/**
 * Intelligent topic extractor fallback
 */
function extractHeuristicTopic(prompt) {
  if (!prompt || typeof prompt !== "string") return "New chat";

  const { command, readable } = parsePromptTokens(prompt);
  if (command === "audit") return "Project Health & Risks";
  if (command === "workload") return "Team Workload Analysis";
  if (command === "create-project") return "Project Creation";
  if (command === "plan") return "Execution Plan";
  if (command === "summarize") return "Status Summary";

  let str = (readable || prompt).trim().replace(/\s+/g, " ");

  // High-value domain mappings
  if (/issues|tasks/i.test(str) && /workspace/i.test(str)) {
    return "Workspace Issues Summary";
  }
  if (/project/i.test(str) && /(just|recent|latest|new)/i.test(str)) {
    return "New Project Details";
  }
  if (/project/i.test(str) && /last\s+day|yesterday|today|recent/i.test(str)) {
    return "Recent Projects Overview";
  }
  if (/health|risk/i.test(str)) {
    return "Project Health & Risks";
  }
  if (/workload|team/i.test(str)) {
    return "Team Workload Analysis";
  }
  if (/create.*project/i.test(str)) {
    return "Project Creation";
  }

  // Strip conversational prefixes
  const prefixes = [
    /^basically\s+/i,
    /^(can|could|would)\s+you\s+(please\s+)?(help\s+me\s+with\s+|tell\s+me\s+about\s+|show\s+me\s+)?/i,
    /^please\s+/i,
    /^i\s+(want|need|would like)\s+to\s+(know\s+about\s+|see\s+)?/i,
    /^tell\s+me\s+(about\s+)?/i,
    /^what\s+(is|are|were)\s+(the\s+)?/i,
    /^which\s+/i,
  ];

  for (const p of prefixes) {
    str = str.replace(p, "");
  }

  // Handle "Summarize ..."
  const sumMatch = str.match(/^summarize\s+(?:the\s+)?(.+)/i);
  if (sumMatch) {
    const topicNoun = sumMatch[1].replace(/[.?]+$/, "").trim();
    const shortNoun = topicNoun.split(" ").slice(0, 3).join(" ");
    return toTitleCase(`${shortNoun} Summary`);
  }

  // Handle "Show me ..." / "List of ..."
  const listMatch = str.match(/^(?:show\s+me\s+)?(?:a\s+)?(?:list\s+of\s+)?(.+)/i);
  if (listMatch) {
    const topicNoun = listMatch[1].replace(/[.?]+$/, "").trim();
    const shortNoun = topicNoun.split(" ").slice(0, 3).join(" ");
    return toTitleCase(`${shortNoun} Overview`);
  }

  str = str.replace(/[.?!,]+$/, "").trim();
  const words = str.split(" ").filter(Boolean).slice(0, 4);
  if (words.length === 0) return "New chat";
  return toTitleCase(words.join(" "));
}

function toTitleCase(s) {
  return s
    .toLowerCase()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
    .slice(0, 36)
    .trim();
}

/**
 * Normalizes raw/squished pipe tables or markdown tables from LLMs
 * into clean, readable, structured executive bullet points.
 */
function normalizeAIContent(text) {
  if (!text || typeof text !== "string") return text;

  let processed = text.replace(/^(?:Project|Task|Issue):\s*([^\n]+)$/gm, "### $1");

  processed = processed
    .replace(/(?:^|\n)\s*-\s+\*\*\s*(#{1,4}\s+)/g, "\n\n$1")
    .replace(/\*\*\s*-\s+\*\*/g, "\n- **")
    .replace(/-\s+\*\*\s*-\s+\*\*/g, "\n- **")
    .replace(/(\*\*[^*\n]+:\*\*\s*[^\s*|]+):\*\*\s+/g, "$1\n")
    .replace(/\*\*\*([A-Z])/g, "**$1")
    .replace(/([^\n#])\s+(#{1,4}\s+(?!#))/g, "$1\n\n$2")
    .replace(/(^|\n)(#{1,4}\s+[^\n]+?)\s+(\*\*(?:Current Date|Total|At Risk|Off Track))/g, "$1$2\n\n$3")
    .replace(/(^|\n)(#{1,4}\s+[^\n]+?)\s+(-\s+\*\*)/g, "$1$2\n\n$3")
    .replace(/(^|\n)(#{1,4}\s+[^\n]+?)\s+(\|\s*(?:ID|#|Title|Project|Task|Issue|Field)\s*\|)/gi, "$1$2\n\n$3")
    .replace(/\s+\|\s*(?=\*\*(?:Total|Current Date|At Risk|Off Track))/g, "\n")
    .replace(/\s+-\s*$/gm, "");

  if (processed.includes("||")) {
    processed = processed.replace(/\|\|\s*/g, "\n");
  }
  if (processed.includes("|")) {
    processed = processed
      .replace(/\|\s+\|\s*(?=[-:#*\w])/g, "|\n| ")
      .replace(/\|\s*(?=\|?-{3,})/g, "|\n")
      .replace(/(-{3,}\|)\s*(?=\|?\s*(?:\*\*|#?\d))/g, "$1\n");
  }

  processed = processed
    .replace(/([^\n])\s+(-\s+\*\*[^*\n]{1,40}:\*\*)/g, "$1\n$2")
    .replace(/(\*\*[^*\n]+:\*\*\s+[^*\n#]+?)\s+(\*\*(?:Current Date|Total Projects|Total Overdue(?: Tasks)?|At Risk|Off Track|Status|Health|Priority|Lead|Tasks|Scope):\*\*)/g, "$1\n$2");

  if (processed.includes("|")) {
    const rawLines = processed.split("\n");
    const newLines = [];

    const isSeparatorLine = (line) => {
      const trimmed = line.trim();
      return /^\|?[-:\s|]+\|?$/.test(trimmed) && trimmed.includes("-");
    };

    const isHeaderOrSeparator = (line, nextLine) => {
      const trimmed = line.trim();
      if (isSeparatorLine(trimmed)) return true;
      if (nextLine && isSeparatorLine(nextLine)) return true;
      if (/^\|?\s*(field|property|attribute|item|key|#|id|no\.?|task|project|issue)\s*\|\s*(details|value|description|info|name|title|assignee|status|priority)\s*(\|[^\n]+)?$/i.test(trimmed)) {
        return true;
      }
      return false;
    };

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      const nextLine = rawLines[i + 1];
      const trimmed = line.trim();

      if (isHeaderOrSeparator(line, nextLine)) {
        continue;
      }

      if (trimmed.includes("|") && !trimmed.includes("##")) {
        const rawCells = trimmed
          .split("|")
          .map((c) => c.trim())
          .filter(Boolean);

        if (rawCells.length >= 4 && (trimmed.startsWith("|") || trimmed.endsWith("|"))) {
          const clean = rawCells.map((c) => c.replace(/^\*\*|\*\*$/g, "").trim()).filter(Boolean);
          if (clean.length >= 2) {
            const head = /^#?\d+$/.test(clean[0])
              ? `**${clean[0]} — ${clean[1]}**`
              : `**${clean[0]}**`;
            const restStart = /^#?\d+$/.test(clean[0]) ? 2 : 1;
            const rest = clean.slice(restStart).join(" · ");
            newLines.push(rest ? `- ${head} — ${rest}` : `- ${head}`);
            continue;
          }
        }

        const row2Match = trimmed.match(/^\|?\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|?$/);
        if (row2Match) {
          const key = row2Match[1].trim().replace(/^\*\*|\*\*$/g, "");
          let val = row2Match[2].trim().replace(/^\||\|$/g, "");
          if (key && val && key.length <= 60 && !key.includes("**") && !key.includes("#")) {
            if (/^[A-Z]{2,}-[A-Z0-9-]+$/.test(val)) {
              val = `\`${val}\``;
            }
            newLines.push(`- **${key}:** ${val}`);
            continue;
          }
        }

        const row3Match = trimmed.match(/^\|?\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|?$/);
        if (row3Match) {
          const c1 = row3Match[1].trim().replace(/^\*\*|\*\*$/g, "");
          const c2 = row3Match[2].trim();
          const c3 = row3Match[3].trim();
          if (c1 && c2 && c3 && c1.length <= 60 && !c1.includes("**") && !c1.includes("#")) {
            newLines.push(`- **${c1}:** ${c2} — *${c3}*`);
            continue;
          }
        }
      }

      newLines.push(line);
    }
    processed = newLines.join("\n").replace(/\n{3,}/g, "\n\n");
  }

  return processed.replace(/^(- \*\*.+?):\*\*\s*\*\*/gm, "$1:** ").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Use the AI model to analyze the initial prompt and assistant answer, generating a proper topic title.
 */
async function generateTopicTitle({ prompt, responseText, workspaceId, userId, userEmail }) {
  if (!prompt || typeof prompt !== "string") return "New chat";
  const cleanPrompt = prompt.trim();

  try {
    const titlePrompt = [
      {
        role: "system",
        content:
          "You are KRIRI Topic Classifier. Given a user query and the assistant response, generate a concise, professional title (2 to 4 words, maximum 32 characters) representing the conversation topic. Rules:\n- NEVER repeat the full prompt verbatim.\n- Do NOT use quotes, periods, or prefixes like Topic:.\n- Output ONLY the topic title in Title Case (e.g. Workspace Issues Summary, Recent Projects Overview, New Project Details).",
      },
      {
        role: "user",
        content: `Query: ${cleanPrompt.slice(0, 200)}\nAnswer: ${(responseText || "").slice(0, 200)}\n\nTopic title:`,
      },
    ];

    const modelRes = await openRouterClient.chatCompletion({
      feature: "assistant",
      messages: titlePrompt,
      workspaceId,
      userId,
      userEmail,
      temperature: 0.1,
      max_tokens: 700,
    });

    let generated = (modelRes?.content || "").trim();
    if (!generated && modelRes?.reasoning) {
      const match =
        modelRes.reasoning.match(/Possible titles:[\s\S]*?["“]([^"”\n]{3,35})["”]/i) ||
        modelRes.reasoning.match(/Let's go with\s+["“]?([^"”\n.]{3,35})["”]?/i);
      if (match) generated = match[1].trim();
    }

    generated = generated.replace(/^["'`“]+|["'`”]+$/g, "");
    generated = generated.replace(/^(topic|title|chat|subject):\s*/i, "");
    generated = generated.split("\n")[0].trim();
    generated = generated.replace(/[.]+$/, "");

    if (
      generated.length >= 3 &&
      generated.length <= 40 &&
      !generated.toLowerCase().includes("query:") &&
      !generated.toLowerCase().includes("answer:")
    ) {
      return generated;
    }
  } catch (err) {
    console.warn("[Topic Generation] Model call skipped or error:", err.message);
  }

  return extractHeuristicTopic(cleanPrompt);
}

/**
 * 1. AI Assistant Chat
 */
exports.chat = async (req, res) => {
  try {
    const {
      message,
      command: explicitCommand,
      mentions: explicitMentions,
      conversation_id,
      project_id,
      custom_instructions,
      tone,
      reasoning_depth,
      cross_session_memory,
      auto_subtasks,
      arch_blueprints,
      clarifying_decisions,
      proactive_risk,
      access_mode,
    } = req.body;
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Message string is required." });
    }

    const parsedInput = parsePromptTokens(message);
    const activeCommand = explicitCommand || parsedInput.command || null;
    const mentionedProjects = explicitMentions?.projects?.length
      ? explicitMentions.projects
      : parsedInput.projects;
    const mentionedTasks = explicitMentions?.tasks?.length
      ? explicitMentions.tasks
      : parsedInput.tasks;
    const targetProjectId = project_id || mentionedProjects[0]?.id || null;

    const canUseWriteMode = isAtLeastRole(req.workspaceRole, "Member");
    let wsAiDefaultMode = "read_write";
    let wsAgentSettings = null;
    try {
      const wsModeRes = await db.query(
        "SELECT ai_default_access_mode, agent_settings FROM workspaces WHERE id = $1",
        [req.workspace.id]
      );
      if (wsModeRes.rows[0]?.ai_default_access_mode === "read_only") {
        wsAiDefaultMode = "read_only";
      }
      if (wsModeRes.rows[0]?.agent_settings && typeof wsModeRes.rows[0].agent_settings === "object") {
        wsAgentSettings = wsModeRes.rows[0].agent_settings;
      }
    } catch {
      wsAiDefaultMode = "read_write";
    }
    const effectiveAgent = normalizeAgentSettings(
      wsAgentSettings && Object.keys(wsAgentSettings).length > 0
        ? wsAgentSettings
        : {
            tone,
            reasoning_depth,
            cross_session_memory,
            auto_subtasks,
            arch_blueprints,
            clarifying_decisions,
            proactive_risk,
            custom_instructions,
          }
    );
    const effectiveRequestedMode =
      access_mode === "read_only" || access_mode === "read_write"
        ? access_mode
        : wsAiDefaultMode;
    const accessMode =
      !canUseWriteMode || effectiveRequestedMode === "read_only"
        ? "read_only"
        : "read_write";
    const workspaceId = req.workspace.id;
    const userId = req.user.id;

    // 1. Resolve or create conversation strictly scoped to user AND workspace
    let convId = conversation_id;
    if (convId) {
      const convCheck = await db.query(
        "SELECT id FROM ai_conversations WHERE id = $1 AND workspace_id = $2 AND user_id = $3",
        [convId, workspaceId, userId]
      );
      if (convCheck.rows.length === 0) {
        // Disallow accessing or posting into another member's conversation
        convId = null;
      }
    }

    const isNewConversation = !convId;
    if (isNewConversation) {
      const initialTopic = extractHeuristicTopic(message);
      const convRes = await db.query(
        `INSERT INTO ai_conversations (workspace_id, project_id, user_id, title)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [workspaceId, targetProjectId || null, userId, initialTopic]
      );
      convId = convRes.rows[0].id;
    }

    // 2. Fetch conversation message history (retain full multi-turn context up to 30 messages)
    const histRes = await db.query(
      `SELECT role, content, metadata FROM ai_messages WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [convId]
    );

    // Extract historical actions and created entities from conversation metadata to maintain perfect retention
    const convCreatedItems = [];
    for (const r of histRes.rows) {
      let meta = r.metadata;
      if (typeof meta === "string") {
        try { meta = JSON.parse(meta); } catch {}
      }
      if (meta?.createdTask) {
        convCreatedItems.push(`- Created Issue #${meta.createdTask.id}: "${meta.createdTask.title}" (Status: ${meta.createdTask.status || "Todo"}, Project ID: ${meta.createdTask.project_id || "N/A"}, Assignee: ${meta.createdTask.assignee_name || "Unassigned"})`);
      }
      if (meta?.updatedTask) {
        convCreatedItems.push(`- Updated/Assigned Issue #${meta.updatedTask.id}: "${meta.updatedTask.title}" (Status: ${meta.updatedTask.status}, Assignee: ${meta.updatedTask.assignee_name || meta.assigned_to || "Assigned"})`);
      }
      if (meta?.createdProject) {
        convCreatedItems.push(`- Created Project: "${meta.createdProject.name}" (ID: ${meta.createdProject.id}, Status: ${meta.createdProject.status || "Planned"})`);
      }
    }
    const convMemorySection = convCreatedItems.length > 0
      ? `\n\nCONVERSATION ACTION MEMORY (ITEMS CREATED/MODIFIED IN THIS ACTIVE CHAT):\n${convCreatedItems.join("\n")}\n* Note: These items were successfully created or modified in this active conversation session. Never claim you haven't created them or ask the user to recreate them.`
      : "";

    const messages = histRes.rows.reverse().map((r) => {
      const cleaned = parsePromptTokens(r.content || "").readable;
      return {
        role: r.role,
        content: cleaned.length > 2500 ? cleaned.slice(0, 2500) + "..." : cleaned,
      };
    });

    // 3. Assemble live grounding context + RAG knowledge + structured slash command telemetry
    const { text: projectContext, stats: projectStats } = await assembleProjectContext(targetProjectId, workspaceId);
    const retrievedDocs = await ragService.retrieveContext({
      workspaceId,
      projectId: targetProjectId,
      query: parsedInput.readable || message,
      topK: 3,
    });

    let commandDirective = "";
    if (activeCommand === "audit") {
      const healthTelemetry = targetProjectId
        ? await analyticsEngine.computeProjectHealth(targetProjectId, workspaceId).catch(() => null)
        : null;
      commandDirective = `\n\nSLASH COMMAND INVOKED: /audit\n- Perform a factual project health, blocker, and overdue risk audit across the ${targetProjectId ? "focused project" : "active workspace"}.\n- Cite exact health status, risk items, overdue issues, and actionable mitigations.${healthTelemetry ? `\n- AUTHORITATIVE HEALTH ENGINE OUTPUT: ${JSON.stringify(healthTelemetry)}` : ""}`;
    } else if (activeCommand === "workload") {
      const workloadTelemetry = await analyticsEngine.computeTeamWorkload(workspaceId, targetProjectId).catch(() => null);
      commandDirective = `\n\nSLASH COMMAND INVOKED: /workload\n- Analyze member assignment counts, capacity load, and overdue tasks.\n- Highlight overloaded teammates and concrete rebalancing options.${workloadTelemetry ? `\n- AUTHORITATIVE WORKLOAD ENGINE OUTPUT: ${JSON.stringify(workloadTelemetry)}` : ""}`;
    } else if (activeCommand === "plan") {
      commandDirective = `\n\nSLASH COMMAND INVOKED: /plan\n- Break the requested scope, mentioned project, or issue into clear milestones, concrete tasks, priorities, and dependencies.${!parsedInput.readable || parsedInput.readable === "/plan" ? "\n- If the user did not specify a topic or mention a project/issue, briefly ask which initiative or feature they want planned while suggesting top active workspace projects." : ""}`;
    } else if (activeCommand === "summarize") {
      commandDirective = `\n\nSLASH COMMAND INVOKED: /summarize\n- Produce a concise executive summary of current progress, active blockers, recent completions, and immediate next steps for the ${targetProjectId ? "referenced project" : "workspace"}.`;
    } else if (activeCommand === "create-project") {
      commandDirective = `\n\nSLASH COMMAND INVOKED: /create-project\n- ${accessMode === "read_only" ? "Project creation requires Read & write access (disabled in Read-only mode)." : "Help the user define and create a new project cleanly."}`;
    }
    const ragContext = retrievedDocs.length > 0
      ? `\n\nRELEVANT DOCUMENTATION CITATIONS:\n${retrievedDocs.map((d) => `[Source: ${d.filename}]: ${d.content}`).join("\n")}`
      : "";

    let personalizationPrompt = "";
    if (effectiveAgent.custom_instructions) {
      personalizationPrompt += `\n\nUSER WORKSPACE CUSTOM INSTRUCTIONS (Apply these rules to your response):\n${effectiveAgent.custom_instructions}`;
    }
    if (effectiveAgent.tone === "concise") {
      personalizationPrompt += `\n\nCOMMUNICATION STYLE: Concise & Direct. Minimal fluff, rapid answers, bulleted takeaways, and immediate action items.`;
    } else if (effectiveAgent.tone === "collaborative") {
      personalizationPrompt += `\n\nCOMMUNICATION STYLE: Collaborative & Detailed. Step-by-step thinking, contextual explanations, and alternative approaches.`;
    } else if (effectiveAgent.tone === "technical") {
      personalizationPrompt += `\n\nCOMMUNICATION STYLE: Structured & Analytical. Emphasize dependencies, timelines, resource load, milestones, and edge-case schedule risks.`;
    }
    if (effectiveAgent.reasoning_depth === "deep") {
      personalizationPrompt += `\n\nREASONING DEPTH: Deep. Analyze root causes, trade-offs, dependencies, and second-order schedule impacts before giving your final recommendation.`;
    }
    if (effectiveAgent.auto_subtasks === false) {
      personalizationPrompt += `\n\nCAPABILITY OFF — MILESTONE DECOMPOSITION: Do NOT proactively propose subtask lists or time estimates unless the user explicitly asks.`;
    } else {
      personalizationPrompt += `\n\nCAPABILITY ON — MILESTONE DECOMPOSITION: Proactively suggest actionable subtasks and realistic time estimates when planning work.`;
    }
    if (effectiveAgent.arch_blueprints === false) {
      personalizationPrompt += `\n\nCAPABILITY OFF — PROJECT PLANS & DIAGRAMS: Do NOT include Mermaid diagrams or visual workflow maps unless explicitly requested.`;
    } else {
      personalizationPrompt += `\n\nCAPABILITY ON — PROJECT PLANS & DIAGRAMS: Offer concise workflow outlines, milestone maps, or dependency breakdowns when helpful.`;
    }
    if (effectiveAgent.clarifying_decisions === false) {
      personalizationPrompt += `\n\nCAPABILITY OFF — CLARIFYING QUESTIONS: Make sensible defaults and answer directly instead of pausing to ask multiple-choice clarifying questions.`;
    }
    if (effectiveAgent.proactive_risk === false) {
      personalizationPrompt += `\n\nCAPABILITY OFF — PROACTIVE RISK FLAGGING: Only report blockers or schedule risks when the user asks about them.`;
    } else {
      personalizationPrompt += `\n\nCAPABILITY ON — PROACTIVE RISK FLAGGING: Call out overdue tasks, blocked dependencies, and workload bottlenecks when relevant.`;
    }

    // Real PostgreSQL cross-session memory across recent conversations
    let crossSessionSection = "";
    if (effectiveAgent.cross_session_memory !== false) {
      try {
        const recentConvsRes = await db.query(
          `SELECT c.id, c.title, c.updated_at,
                  (SELECT content FROM ai_messages m WHERE m.conversation_id = c.id AND m.role = 'assistant' ORDER BY m.created_at DESC LIMIT 1) AS last_reply
           FROM ai_conversations c
           WHERE c.workspace_id = $1 AND c.user_id = $2 AND c.id != $3
           ORDER BY c.updated_at DESC
           LIMIT 3`,
          [workspaceId, userId, convId]
        );
        const snippets = recentConvsRes.rows
          .filter((r) => r.title || r.last_reply)
          .map((r) => {
            const reply = parsePromptTokens(r.last_reply || "").readable.replace(/\s+/g, " ").trim().slice(0, 260);
            return `- "${r.title || "Previous thread"}"${reply ? `: ${reply}${reply.length >= 260 ? "..." : ""}` : ""}`;
          });
        if (snippets.length > 0) {
          crossSessionSection = `\n\nCROSS-SESSION MEMORY (Recent prior conversations by this user in this workspace — use only when relevant):\n${snippets.join("\n")}`;
        }
      } catch {
        crossSessionSection = "";
      }
    }

    const accessPrompt = accessMode === "read_only"
      ? `5. AI ACCESS LEVEL: READ-ONLY MODE.
${canUseWriteMode ? "The user has configured the AI assistant in READ-ONLY mode." : `The user's workspace role is ${req.workspaceRole || "Viewer"}, which is strictly READ-ONLY in this workspace.`}
- You can inspect, query, analyze, and report on workspace data using your read tools:
  - list_workspace_tasks: search or list tasks (supports created_today: true, status, assignee_name, query)
  - get_project_tasks: get tasks in a specific project
  - get_project_overview: get health and progress analytics
  - get_overdue_tasks: get overdue tasks
  - get_team_workload: check member capacity
- You MUST NOT create, modify, or delete projects, tasks, issues, or milestones.
- If the user asks you to create, modify, or delete items, inform them: "${canUseWriteMode ? "I am currently set to Read-only mode. Switch to Read & Write access using the access dropdown in the input box to perform modifications or deletions." : `Your workspace role (${req.workspaceRole || "Viewer"}) is read-only. You can ask questions and analyze workspace data, but only Members and above can create, edit, or delete workspace items.`}"`
      : `5. AI ACCESS LEVEL: READ & WRITE ACCESS (AUTONOMOUS AGENT WITH FUNCTION CALLING TOOLS).
You have FULL ACCESS and WRITE/DELETE PERMISSIONS in this workspace!
You are an autonomous AI Agent equipped with specialized function calling tools:
- create_task: Create a new issue/task linked to a project.
- assign_task: Assign an issue/task to a team member by task_id and assignee_name (e.g. Mariama Barry) or assignee_id. If the user refers to "it" or a recent task, pass the ID of the task discussed.
- update_task: Update status (Todo, In Progress, In Review, Done), priority, or details of a task.
- list_workspace_tasks: Query or list workspace tasks (supports created_today: true, status, assignee_name, query). Always use this when asked to check tasks created today or filter tasks!
- get_team_workload: Inspect member assignments and workload capacity.
- delete_task: Permanently delete a task by task_id or title.
- create_project / delete_project: Manage workspace projects.

AGENTIC TOOL EXECUTION RULES:
- When the user asks you to perform an action (create, assign, update, delete, search, or list issues/tasks), ALWAYS invoke the corresponding tool via tool_calls.
- NEVER claim you created, assigned, or updated something without actually invoking the tool.
- When you invoke a tool, the system executes it and returns the live output to you. Once you receive the tool output, report the results clearly, concisely, and factually to the user.
- If the user asks about tasks created today (e.g. "check the issues created today"), call list_workspace_tasks with { created_today: true } and summarize the findings.`;

    const systemPrompt = `You are KRIRI AI, a precision project assistant for team collaboration.
Your answers must be direct, helpful, concise, well-structured, factual, and strictly grounded in the live workspace context.
You have real-time access to the PostgreSQL database for the current workspace.

CRITICAL INSTRUCTIONS:
1. In KRIRI, "issues" and "tasks" refer to the exact same work items. NEVER give pedantic disclaimers like "The live workspace context does not include a separate issues entity; current work items are represented as tasks". If the user asks about issues, immediately summarize the workspace tasks directly and clearly.
2. Structure your answers cleanly using Markdown headings, concise bullet points, and bold project or task names. Avoid messy walls of text, repetitive lists, or triple asterisks.
3. The "ALL PROJECTS" and "RECENT WORKSPACE TASKS" lists in the context include exact ISO creation timestamps, database IDs, identifiers, statuses, priorities, and assignees.
4. If asked about what project or issue was created today, yesterday, or on a specific date (e.g. October 12), use the Current Date & Time and ISO timestamps to calculate the date and identify them accurately.
5. AUTONOMOUS ACTION & DIRECT ASSIGNMENT:
- When asked to assign a task/issue to a member (e.g. Mariama Barry), directly invoke \`assign_task({ task_id, assignee_name })\` immediately. You do NOT need to ask for user ID or check team workload first.
- If the user says "did you assign it?", "assign it", "go ahead", "do it", or refers to the task just discussed, immediately invoke \`assign_task\` for that task.
- NEVER say "I need to correct myself—I mentioned creating the task but didn't actually execute it". If an issue or project was created in this conversation, it exists in the database.
- NEVER return empty or placeholder responses like "Action completed successfully.". Always summarize the actual details, task ID, title, assignee, and project.
${effectiveAgent.clarifying_decisions
  ? "6. INTERACTIVE DECISION CARDS: Whenever the user needs to select between multiple options (such as updating task status: Todo, In Progress, In Review, Done; or priority: Low, Medium, High, Urgent; or picking a project), ask directly and concisely. An interactive decision card will be attached for the user to click."
  : "6. DIRECT ANSWERS: Interactive clarifying questions are disabled for this workspace. Do NOT pause to ask multiple-choice clarifying questions or prompt for option cards unless execution is impossible without missing input — pick sensible defaults and answer directly."}
7. ID FORMATTING: Always format task, issue, and project IDs in clean bold text directly without backticks or code blocks, e.g. (ID: **#1106**) or **#1106**. Never wrap single IDs in backticks.
8. FORMATTING & OVERVIEWS: NEVER use markdown tables (no pipe tables like | Field | Details | or |---| or ||). Tables are strictly forbidden. Always separate headings, paragraphs, and every bullet item with real newlines (\n) and blank lines (\n\n) between sections — NEVER collapse multiple items onto one line. Present all project or task overviews as clean bullet points with bold property labels (e.g. - **Status:** Done\n- **Health:** On Track\n- **Lead:** Cyrus Jones). Use clear Markdown headings (e.g. ### Project Name).
${accessPrompt}

${convMemorySection}
${crossSessionSection}
${commandDirective}

${projectContext}
${ragContext}
${personalizationPrompt}`;

    messages.unshift({ role: "system", content: systemPrompt });
    messages.push({ role: "user", content: parsedInput.readable || message });

    // 4. Save exact user message (preserving any command/entity tokens) to database
    await db.query(
      "INSERT INTO ai_messages (conversation_id, role, content) VALUES ($1, 'user', $2)",
      [convId, message]
    );

    // 5. Invoke OpenRouter Gateway with tools according to access mode
    const allTools = agentService.getToolDefinitions();
    const toolDefs = accessMode === "read_only"
      ? allTools.filter((t) => !agentService.isModifyingTool(t.function?.name))
      : allTools;

    let response = await openRouterClient.chatCompletion({
      feature: "assistant",
      messages,
      max_tokens: effectiveAgent.reasoning_depth === "deep" ? 6144 : 4096,
      tools: toolDefs.length > 0 ? toolDefs : undefined,
      workspaceId,
      userId,
      userEmail: req.user?.email,
      demoContext: projectStats || { projectName: project_id ? "Current Project" : "Workspace" },
    });

    let createdProjectData = null;
    let createdTaskData = null;
    let updatedTaskData = null;
    let deletedTaskData = null;
    let deletedProjectData = null;
    let requiresProjectPrompt = false;
    let decisionCard = null;
    let lastListTasks = null;
    let lastTeamWorkload = null;

    // Helper to find most recently referenced task ID in message or conversation history
    const findRecentTaskId = () => {
      if (mentionedTasks.length > 0) {
        const parsedId = parseInt(mentionedTasks[0].id, 10);
        if (Number.isInteger(parsedId)) return parsedId;
      }
      const mMatch = message.match(/(?:task|issue)\s*#?(\d+)/i) || message.match(/#(\d+)/);
      if (mMatch) return parseInt(mMatch[1], 10);
      for (let i = histRes.rows.length - 1; i >= 0; i--) {
        const text = histRes.rows[i]?.content || "";
        const hMatch = text.match(/(?:task|issue|ID:\s*)\**#?(\d+)\**/i) || text.match(/#(\d+)/);
        if (hMatch) return parseInt(hMatch[1], 10);
      }
      if (projectStats?.recentTasks && projectStats.recentTasks.length > 0) {
        return projectStats.recentTasks[0].id;
      }
      return null;
    };

    // ReAct multi-turn tool execution loop (up to 3 turns)
    if (response.tool_calls && Array.isArray(response.tool_calls) && response.tool_calls.length > 0) {
      let turns = 0;
      const maxTurns = 3;
      while (response.tool_calls && Array.isArray(response.tool_calls) && response.tool_calls.length > 0 && turns < maxTurns) {
        turns++;
        const toolOutputs = [];
        for (const tc of response.tool_calls) {
          const fnName = tc.function?.name;
          let fnArgs = {};
          try {
            fnArgs = typeof tc.function?.arguments === "string" ? JSON.parse(tc.function.arguments) : (tc.function?.arguments || {});
          } catch (pErr) {
            fnArgs = {};
          }
          try {
            const tRes = await agentService.executeTool(fnName, fnArgs, {
              workspaceId,
              userId,
              userRole: req.workspaceRole,
              conversationId: convId,
              isApproved: true,
              accessMode,
            });
            if (tRes?.created_project) createdProjectData = tRes.created_project;
            if (tRes?.created_task) createdTaskData = tRes.created_task;
            if (tRes?.updated_task) {
              updatedTaskData = { ...tRes.updated_task, assigned_to: tRes.assigned_to };
            }
            if (tRes?.tasks && fnName === "list_workspace_tasks") {
              lastListTasks = tRes.tasks;
            }
            if (tRes?.members && fnName === "get_team_workload") {
              lastTeamWorkload = tRes;
            }
            if (tRes?.deleted_task) deletedTaskData = tRes.deleted_task;
            if (tRes?.deleted_project) deletedProjectData = tRes.deleted_project;
            if (tRes?.requires_project) requiresProjectPrompt = true;

            toolOutputs.push({
              tool_call_id: tc.id,
              name: fnName,
              content: JSON.stringify(tRes || { success: true }),
            });
          } catch (tErr) {
            console.warn("[Tool Execution Error]:", tErr.message);
            toolOutputs.push({
              tool_call_id: tc.id,
              name: fnName,
              content: JSON.stringify({ error: tErr.message }),
            });
          }
        }

        // Add assistant message with tool calls and tool responses to messages array
        messages.push({
          role: "assistant",
          content: response.content || "",
          tool_calls: response.tool_calls,
        });
        for (const to of toolOutputs) {
          messages.push({
            role: "tool",
            tool_call_id: to.tool_call_id,
            name: to.name,
            content: to.content,
          });
        }

        // Re-invoke OpenRouter Gateway so the model synthesizes the tool results
        try {
          const nextResponse = await openRouterClient.chatCompletion({
            feature: "assistant",
            messages,
            tools: toolDefs.length > 0 ? toolDefs : undefined,
            workspaceId,
            userId,
            userEmail: req.user?.email,
            demoContext: projectStats || { projectName: project_id ? "Current Project" : "Workspace" },
          });
          response = nextResponse;
        } catch (lErr) {
          console.warn("[ReAct Loop LLM Error]:", lErr.message);
          break;
        }
      }
    }

    // Auto-detect if the AI response is asking for status options without having attached a decision card
    if (accessMode === "read_write" && effectiveAgent.clarifying_decisions && !decisionCard && response.content) {
      if (/(?:what|which) status/i.test(response.content) && (/todo/i.test(response.content) || /in progress/i.test(response.content))) {
        const targetTaskId = findRecentTaskId();
        if (targetTaskId) {
          decisionCard = {
            id: `task-status-${targetTaskId}`,
            type: "single_choice",
            title: "Update Task Status",
            subtitle: `Select a status for Task #${targetTaskId}`,
            submitLabel: "Update Status",
            taskId: targetTaskId,
            options: [
              { id: "Todo", label: "Todo", description: "Not yet started" },
              { id: "In Progress", label: "In Progress", description: "Currently in active development" },
              { id: "In Review", label: "In Review", description: "Ready for testing, QA, or review" },
              { id: "Done", label: "Done", description: "Completed and delivered" },
            ],
            initialSelected: "In Progress",
          };
          response.content = response.content
            .replace(/#\d+\s*\n\s*\./g, "")
            .replace(/Options:\s*Todo,.*$/i, "")
            .trim();
        }
      }
    }

    // Guard against any leftover hallucinated "I don't have access" or "I cannot delete" disclaimer if in read_write mode
    if (accessMode === "read_write" && response.content) {
      if (/don't have access to create/i.test(response.content) && !createdProjectData) {
        response.content = response.content.replace(/I don't have access to create projects in your workspace\.\s*I can only read and report on live workspace data\./gi, "I have full access to create projects and tasks in your workspace.");
      }
      if (/don't have a delete task or issue tool/i.test(response.content) || /cannot delete them/i.test(response.content)) {
        if (deletedTaskData) {
          response.content = `I have permanently deleted the issue **"${deletedTaskData.title}"** (ID: **#${deletedTaskData.id}**) from your workspace.`;
        } else if (deletedProjectData) {
          response.content = `I have permanently deleted the project **"${deletedProjectData.name}"** and its associated tasks from your workspace.`;
        } else {
          response.content = "I have delete permissions enabled in your workspace. Please specify the task ID or name of the item you want me to delete.";
        }
      }
    }

    // Convert any code block / backtick task IDs into clean bold text (avoiding giant code boxes)
    if (response.content) {
      response.content = response.content.replace(/\(ID:\s*`#?(\d+)`\)/g, "(ID: **#$1**)");
      response.content = response.content.replace(/`#(\d+)`/g, "**#$1**");
    }

    // Guarantee that response.content is NEVER empty, whitespace, or a placeholder "Action completed successfully."
    const isGenericOrEmpty =
      !response.content ||
      !response.content.trim() ||
      /^action completed successfully\.?$/i.test(response.content.trim());

    if (isGenericOrEmpty) {
      if (updatedTaskData) {
        const assignedTo = updatedTaskData.assigned_to || updatedTaskData.assignee_name;
        if (assignedTo) {
          response.content = `I have assigned issue **"${updatedTaskData.title}"** (ID: **#${updatedTaskData.id}**) to **${assignedTo}** successfully.`;
        } else {
          response.content = `I have updated issue **"${updatedTaskData.title}"** (ID: **#${updatedTaskData.id}**) successfully.`;
        }
      } else if (createdTaskData) {
        response.content = `I have created the issue **"${createdTaskData.title}"** (ID: **#${createdTaskData.id}**) in your workspace under project status **${createdTaskData.status || "Todo"}**.`;
      } else if (lastListTasks) {
        if (lastListTasks.length === 0) {
          response.content = "I searched the workspace and found no tasks matching those criteria.";
        } else {
          const listStr = lastListTasks.map((t) => {
            return `- (ID: **#${t.id}**) **"${t.title}"** (Project: ${t.project_name || "N/A"}, Status: **${t.status}**, Priority: ${t.priority || "Medium"}, Assignee: ${t.assignee_name || "Unassigned"})`;
          }).join("\n");
          response.content = `I found **${lastListTasks.length}** issue${lastListTasks.length > 1 ? "s" : ""} in your workspace:\n\n${listStr}`;
        }
      } else if (lastTeamWorkload && lastTeamWorkload.members) {
        const mStr = lastTeamWorkload.members.map((m) => `- **${m.name}**: ${m.active_tasks_count || 0} active tasks`).join("\n");
        response.content = `### Current Team Workload\n\n${mStr}`;
      } else if (deletedTaskData) {
        response.content = `I have permanently deleted the issue **"${deletedTaskData.title}"** (ID: **#${deletedTaskData.id}**) from your workspace.`;
      } else if (deletedProjectData) {
        response.content = `I have permanently deleted the project **"${deletedProjectData.name}"** and its associated tasks from your workspace.`;
      } else if (createdProjectData) {
        response.content = `I have created the project **"${createdProjectData.name}"** in your workspace with status **${createdProjectData.status || "Planned"}**.`;
      } else if (projectStats?.recentTasks && projectStats.recentTasks.length > 0) {
        const recent = projectStats.recentTasks[0];
        response.content = `I have verified the workspace state. Most recent issue is **"${recent.title}"** (ID: **#${recent.id}**, Status: **${recent.status}**, Assignee: ${recent.assignee_name || "Unassigned"}).`;
      } else {
        response.content = "I have checked your workspace details. How can I assist you further with your projects or tasks?";
      }
    }

    // Ensure content is normalized and never empty
    response.content = normalizeAIContent(response.content || "I have verified your workspace details.");

    // 6. Save assistant response
    const insMsg = await db.query(
      `INSERT INTO ai_messages (conversation_id, role, content, model_id, token_usage, metadata)
       VALUES ($1, 'assistant', $2, $3, $4, $5) RETURNING *`,
      [
        convId,
        response.content,
        response.model,
        JSON.stringify(response.usage),
        JSON.stringify({
          is_demo: response.is_demo,
          citations: retrievedDocs.map((d) => d.filename),
          card: decisionCard,
          createdProject: createdProjectData,
          createdTask: createdTaskData,
          updatedTask: updatedTaskData,
          deletedTask: deletedTaskData,
          deletedProject: deletedProjectData,
          requiresProject: requiresProjectPrompt,
        }),
      ]
    );

    // 7. If this is a new conversation, use model to analyze and generate a proper topic
    let finalTopic = null;
    if (isNewConversation) {
      try {
        finalTopic = await generateTopicTitle({
          prompt: parsedInput.readable || message,
          responseText: response.content,
          workspaceId,
          userId,
          userEmail: req.user?.email,
        });
        if (finalTopic) {
          await db.query(`UPDATE ai_conversations SET title = $1 WHERE id = $2`, [finalTopic, convId]);
        }
      } catch (topicErr) {
        console.warn("[Topic Generation] Update error:", topicErr);
      }
    }

    res.json({
      conversation_id: convId,
      conversation_title: finalTopic || (isNewConversation ? extractHeuristicTopic(message) : undefined),
      message: insMsg.rows[0],
      usage: response.usage,
      latency_ms: response.latencyMs,
      is_demo: response.is_demo,
      citations: retrievedDocs.map((d) => d.filename),
    });
  } catch (err) {
    console.error("AI Chat error:", err);
    res.status(500).json({ error: err.message || "AI Assistant processing error." });
  }
};

/**
 * 2. Streaming Chat (SSE)
 */
exports.streamChat = async (req, res) => {
  try {
    const { message, command: explicitCommand, project_id, conversation_id } = req.body;
    const parsedStream = parsePromptTokens(message || "");
    const targetProjectId = project_id || parsedStream.projects[0]?.id || null;
    const streamCommand = explicitCommand || parsedStream.command || null;
    const workspaceId = req.workspace.id;
    const userId = req.user.id;

    let convId = conversation_id;
    if (convId) {
      const convCheck = await db.query(
        "SELECT id FROM ai_conversations WHERE id = $1 AND workspace_id = $2 AND user_id = $3",
        [convId, workspaceId, userId]
      );
      if (convCheck.rows.length === 0) {
        convId = null;
      }
    }
    if (!convId) {
      const initialTopic = extractHeuristicTopic(message || "Assistant Chat");
      const convRes = await db.query(
        `INSERT INTO ai_conversations (workspace_id, project_id, user_id, title)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [workspaceId, targetProjectId || null, userId, initialTopic]
      );
      convId = convRes.rows[0].id;
    }

    const { text: projectContext, stats: projectStats } = await assembleProjectContext(targetProjectId, workspaceId);
    const commandNote = streamCommand ? `\nSLASH COMMAND INVOKED: /${streamCommand}` : "";
    const systemPrompt = `You are KRIRI AI Assistant. Answer factually based on this live workspace context from PostgreSQL:${commandNote}\n${projectContext}`;

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: parsedStream.readable || message || "Summarize current project status." },
    ];

    await openRouterClient.streamChatCompletion({
      feature: "assistant",
      messages,
      res,
      workspaceId,
      userId,
      userEmail: req.user?.email,
      demoContext: projectStats || { projectName: targetProjectId ? "Active Project" : "Workspace" },
    });
  } catch (err) {
    console.error("Streaming error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message });
    }
  }
};

/**
 * 3. Smart Task Generator (Natural Language → Validated Proposal)
 */
exports.generateTask = async (req, res) => {
  try {
    const { prompt, project_id } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Task creation prompt is required." });
    }

    const workspaceId = req.workspace.id;
    const userId = req.user.id;

    // Fetch team members in project for assignee recommendations
    const membersRes = await db.query(
      `SELECT u.id, u.name, u.email FROM users u
       JOIN workspace_members wm ON u.id = wm.user_id
       WHERE wm.workspace_id = $1 LIMIT 10`,
      [workspaceId]
    );
    const teamMembers = membersRes.rows.map((m) => `${m.name} (id: ${m.id})`).join(", ");

    const systemPrompt = `You are KRIRI Smart Task Generator. Convert the user's natural language request into a single structured JSON object representing a task proposal.
Available team members: ${teamMembers || "None"}
Output strictly valid JSON with this exact schema:
{
  "title": "string (clear, concise title)",
  "description": "string (detailed description)",
  "priority": "Low" | "Medium" | "High" | "Urgent",
  "estimated_hours": number,
  "subtasks": ["string"],
  "acceptance_criteria": ["string"],
  "suggested_assignee_id": number or null,
  "complexity": "Low" | "Medium" | "High"
}`;

    const messages = [
      { role: "system", content: systemPrompt },
      { role: "user", content: prompt },
    ];

    const response = await openRouterClient.chatCompletion({
      feature: "task_generator",
      messages,
      workspaceId,
      userId,
      userEmail: req.user?.email,
      response_format: { type: "json_object" },
      demoContext: { leadName: membersRes.rows[0]?.name || "Alex Rivera" },
    });

    let taskProposal = null;
    try {
      taskProposal = JSON.parse(response.content);
    } catch (parseErr) {
      // Regex recovery if wrapped in markdown code fence
      const match = response.content.match(/\{[\s\S]*\}/);
      if (match) {
        taskProposal = JSON.parse(match[0]);
      } else {
        throw new Error("Failed to parse task proposal JSON.");
      }
    }

    res.json({
      proposal: taskProposal,
      is_demo: response.is_demo,
      model: response.model,
    });
  } catch (err) {
    console.error("Task generation error:", err);
    res.status(500).json({ error: err.message || "Failed to generate task proposal." });
  }
};

/**
 * 4. Project Health & Risk Intelligence
 */
exports.getProjectHealth = async (req, res) => {
  try {
    const projectId = req.params.projectId || req.query.projectId;
    if (!projectId) {
      return res.status(400).json({ error: "projectId parameter is required." });
    }

    const workspaceId = req.workspace.id;
    const userId = req.user.id;

    // 1. Deterministic Calculation (authoritative numbers)
    const analytics = await analyticsEngine.computeProjectHealth(projectId, workspaceId);

    // 2. Synthesize AI narrative explanation
    const prompt = `Explain the following project health analysis in 2 concise paragraphs:
Health Score: ${analytics.healthScore}/100 (${analytics.healthStatus})
Risk Level: ${analytics.riskLevel}
Metrics: ${JSON.stringify(analytics.metrics)}
Detected Risks: ${JSON.stringify(analytics.risks)}
Give an executive summary and 2 specific recommendations.`;

    const response = await openRouterClient.chatCompletion({
      feature: "health_score",
      messages: [{ role: "user", content: prompt }],
      workspaceId,
      userId,
      userEmail: req.user?.email,
      demoContext: analytics,
    });

    // 3. Store insight in PostgreSQL (skip storing BYOK setup messages)
    if (!response.missing_api_key) {
      await db.query(
        `INSERT INTO ai_insights (workspace_id, project_id, health_score, health_status, risk_level, metrics_breakdown, summary, risk_factors)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          workspaceId,
          projectId,
          analytics.healthScore,
          analytics.healthStatus,
          analytics.riskLevel,
          JSON.stringify(analytics.metrics),
          response.content,
          JSON.stringify(analytics.risks),
        ]
      );
    }

    res.json({
      healthScore: analytics.healthScore,
      healthStatus: analytics.healthStatus,
      riskLevel: analytics.riskLevel,
      metrics: analytics.metrics,
      risks: analytics.risks,
      explanation: response.content,
      is_demo: response.is_demo,
      missing_api_key: Boolean(response.missing_api_key),
      model: response.model,
    });
  } catch (err) {
    console.error("Health analysis error:", err);
    res.status(500).json({ error: err.message || "Failed to compute project health." });
  }
};

/**
 * 5. Team Workload Intelligence
 */
exports.getTeamWorkload = async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const projectId = req.query.projectId || null;

    const workload = await analyticsEngine.computeTeamWorkload(workspaceId, projectId);
    res.json(workload);
  } catch (err) {
    console.error("Team workload error:", err);
    res.status(500).json({ error: err.message || "Failed to compute workload intelligence." });
  }
};

/**
 * 6. AI Status Report Generation
 */
exports.generateReport = async (req, res) => {
  try {
    const { project_id } = req.body;
    const workspaceId = req.workspace.id;
    const userId = req.user.id;

    const { text: projectContext, stats: projectStats } = await assembleProjectContext(project_id, workspaceId);
    const health = project_id ? await analyticsEngine.computeProjectHealth(project_id, workspaceId) : null;

    const prompt = `Generate a professional, structured executive project progress report in markdown.
Context:\n${projectContext}
Metrics:\n${JSON.stringify(health || {})}`;

    const response = await openRouterClient.chatCompletion({
      feature: "reporting",
      messages: [{ role: "user", content: prompt }],
      workspaceId,
      userId,
      userEmail: req.user?.email,
      demoContext: projectStats || { projectName: "Active Project" },
    });

    res.json({
      report: response.content,
      is_demo: response.is_demo,
      model: response.model,
    });
  } catch (err) {
    console.error("Report generation error:", err);
    res.status(500).json({ error: err.message || "Failed to generate report." });
  }
};

/**
 * 7. Agentic Tool Execution
 */
exports.executeTool = async (req, res) => {
  try {
    const { tool_name, tool_args, conversation_id, is_approved } = req.body;
    if (!tool_name) {
      return res.status(400).json({ error: "tool_name is required." });
    }

    const currentRole = normalizeRole(req.workspaceRole) || "Guest";

    // Viewers and Guests cannot execute state-modifying actions
    if (agentService.isModifyingTool(tool_name)) {
      if (tool_name === "delete_project") {
        if (!isAtLeastRole(currentRole, "Project Manager")) {
          return res.status(403).json({ error: "Insufficient permissions: Project Manager role required to delete projects." });
        }
      } else if (!isAtLeastRole(currentRole, "Member")) {
        return res.status(403).json({ error: "Insufficient permissions: Member role required to execute modifications." });
      }
    } else if (!isAtLeastRole(currentRole, "Viewer")) {
      return res.status(403).json({ error: "Insufficient permissions: Viewer role required." });
    }

    const result = await agentService.executeTool(tool_name, tool_args || {}, {
      workspaceId: req.workspace.id,
      userId: req.user.id,
      userRole: currentRole,
      conversationId: conversation_id,
      isApproved: Boolean(is_approved),
    });

    res.json(result);
  } catch (err) {
    console.error("Tool execution controller error:", err);
    res.status(500).json({ error: err.message || "Tool execution failed." });
  }
};

/**
 * 8. Document Ingestion (RAG)
 */
exports.uploadDocument = async (req, res) => {
  try {
    const { filename, content, mime_type, project_id } = req.body;
    if (!filename || !content) {
      return res.status(400).json({ error: "filename and content are required." });
    }

    const result = await ragService.ingestDocument({
      workspaceId: req.workspace.id,
      projectId: project_id || null,
      userId: req.user.id,
      filename,
      mimeType: mime_type || "text/plain",
      rawContent: content,
    });

    res.json({ success: true, ...result });
  } catch (err) {
    console.error("Document ingestion error:", err);
    res.status(500).json({ error: err.message || "Document indexing failed." });
  }
};

const { decryptSecret, encryptSecret, maskSecret } = require("../utils/cryptoKey");

const CAPABILITY_META = [
  { id: "assistant", title: "Core Assistant & Reasoning" },
  { id: "agent", title: "Autonomous Tool & Action Agent" },
  { id: "task_generator", title: "Smart Work Breakdown & Subtasks" },
  { id: "rag", title: "Contextual Workspace Search" },
  { id: "health_score", title: "Project Health & Predictive Insights" },
];

function formatOpenRouterKeyInfo(raw) {
  if (!raw || typeof raw !== "object") {
    return {
      verified: false,
      label: null,
      usageUsd: null,
      usageDailyUsd: null,
      usageMonthlyUsd: null,
      limitUsd: null,
      limitRemainingUsd: null,
      limitReset: null,
      isFreeTier: null,
      rateLimit: null,
      error: "Live key metadata is currently unavailable from OpenRouter.",
    };
  }
  return {
    verified: true,
    label: typeof raw.label === "string" && raw.label.trim() ? raw.label.trim() : null,
    usageUsd: typeof raw.usage === "number" ? raw.usage : null,
    usageDailyUsd: typeof raw.usage_daily === "number" ? raw.usage_daily : null,
    usageMonthlyUsd: typeof raw.usage_monthly === "number" ? raw.usage_monthly : null,
    limitUsd: typeof raw.limit === "number" ? raw.limit : null,
    limitRemainingUsd: typeof raw.limit_remaining === "number" ? raw.limit_remaining : null,
    limitReset: typeof raw.limit_reset === "string" ? raw.limit_reset : null,
    isFreeTier: typeof raw.is_free_tier === "boolean" ? raw.is_free_tier : null,
    rateLimit: raw.rate_limit && typeof raw.rate_limit === "object" ? raw.rate_limit : null,
    error: null,
  };
}

function buildDynamicCapabilities(keyInfo) {
  const tierLabel = keyInfo?.verified
    ? keyInfo.isFreeTier === true
      ? "Free Key"
      : keyInfo.isFreeTier === false
      ? "Paid Key"
      : "Custom Key"
    : "Custom Key";

  return CAPABILITY_META.map((item) => {
    const cfg = MODEL_REGISTRY[item.id] || MODEL_REGISTRY.assistant || {};
    return {
      id: item.id,
      title: item.title,
      model: cfg.primary || "Configured model",
      fallback: cfg.fallback || null,
      contextLength: typeof cfg.contextLength === "number" ? cfg.contextLength : null,
      tier: tierLabel,
    };
  });
}

/**
 * 9. AI Usage Analytics, Daily Quota & Model Configuration (Role-Guarded)
 * Strictly gates telemetry, limits, routing, and activity behind a configured
 * workspace OpenRouter API key so nothing is shown until a key is saved.
 */
exports.getUsageStats = async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const configRes = await db.query(
      "SELECT * FROM ai_model_configs WHERE workspace_id = $1",
      [workspaceId]
    );
    const configRow = configRes.rows[0];
    const decryptedCustomKey = configRow?.custom_api_key
      ? decryptSecret(configRow.custom_api_key.trim())
      : null;
    const isCustomKey = Boolean(decryptedCustomKey && decryptedCustomKey.trim().length > 5);

    const baseConfig = {
      is_enabled: configRow ? configRow.is_enabled : true,
      daily_token_budget: configRow ? configRow.daily_token_budget : 250000,
      hasCustomKey: isCustomKey,
      maskedCustomKey: isCustomKey ? maskSecret(decryptedCustomKey) : null,
    };

    if (!isCustomKey) {
      return res.json({
        config: baseConfig,
        keyInfo: null,
        stats: null,
        dailyQuota: null,
        circuitStatus: null,
        cooldownRemainingSec: 0,
        capabilities: [],
        isOpenRouterConfigured: false,
      });
    }

    const [stats, dailyQuota, rawKeyInfo] = await Promise.all([
      usageService.getWorkspaceUsageStats(workspaceId),
      rateLimiter.checkMasterDailyQuota(true),
      openRouterClient.getLiveAccountInfo(decryptedCustomKey),
    ]);
    const circuit = circuitBreaker.getStatus();
    const keyInfo = formatOpenRouterKeyInfo(rawKeyInfo);
    const capabilities = buildDynamicCapabilities(keyInfo);

    // Compute today's workspace token spend for the progress bar
    let tokensToday = 0;
    let requestsToday = 0;
    try {
      const todayRes = await db.query(
        `SELECT COALESCE(SUM(total_tokens), 0) as today_tokens, COUNT(*) as request_count
         FROM ai_usage_logs
         WHERE workspace_id = $1 AND created_at >= CURRENT_DATE`,
        [workspaceId]
      );
      tokensToday = parseInt(todayRes.rows[0]?.today_tokens, 10) || 0;
      requestsToday = parseInt(todayRes.rows[0]?.request_count, 10) || 0;
    } catch {
      tokensToday = 0;
      requestsToday = 0;
    }

    res.json({
      stats,
      keyInfo,
      dailyQuota: {
        limit: dailyQuota.limit,
        usedToday: dailyQuota.usedToday,
        remainingToday: dailyQuota.remainingToday,
        percentUsed: dailyQuota.percentUsed,
        isCustomKey: true,
        requestsToday,
        tokensToday,
        tokenBudget: baseConfig.daily_token_budget,
      },
      circuitStatus: circuit.state,
      cooldownRemainingSec: circuit.cooldownRemainingSec,
      config: baseConfig,
      capabilities,
      isOpenRouterConfigured: true,
    });
  } catch (err) {
    console.error("Usage stats error:", err);
    res.status(500).json({ error: err.message || "Failed to load AI usage stats." });
  }
};

/**
 * 9b. Update Workspace AI Configuration (BYOK & Quota Management)
 */
exports.updateAIConfig = async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const { custom_api_key, is_enabled, daily_token_budget } = req.body;
    const hasKeyUpdate = Object.prototype.hasOwnProperty.call(req.body, "custom_api_key");

    let storedKey = null;
    let plainKey = null;
    let keyInfo = null;
    if (hasKeyUpdate && typeof custom_api_key === "string" && custom_api_key.trim().length > 0) {
      plainKey = custom_api_key.trim();
      // Validate key against OpenRouter auth endpoint and capture live metadata
      try {
        const testRes = await fetch("https://openrouter.ai/api/v1/auth/key", {
          headers: { Authorization: `Bearer ${plainKey}` },
        });
        if (!testRes.ok) {
          return res.status(400).json({
            error: "The provided OpenRouter API key could not be verified. Please check your key at openrouter.ai/keys.",
          });
        }
        const verifiedPayload = await testRes.json().catch(() => null);
        keyInfo = formatOpenRouterKeyInfo(verifiedPayload?.data || null);
      } catch (verifyErr) {
        return res.status(400).json({
          error: "Failed to connect to OpenRouter to verify API key: " + verifyErr.message,
        });
      }

      try {
        storedKey = encryptSecret(plainKey);
      } catch (encErr) {
        return res.status(500).json({
          error: encErr.message || "Encryption is not configured on the server. Cannot save API key.",
        });
      }
    }

    const hasBudgetUpdate = Object.prototype.hasOwnProperty.call(req.body, "daily_token_budget");
    const parsedBudget = hasBudgetUpdate
      ? Math.min(10000000, Math.max(10000, parseInt(daily_token_budget, 10) || 250000))
      : null;
    const upsertRes = await db.query(
      hasKeyUpdate
        ? `INSERT INTO ai_model_configs (
            workspace_id, is_enabled, daily_token_budget, custom_api_key, updated_at
          ) VALUES ($1, $2, COALESCE($3, 250000), $4, CURRENT_TIMESTAMP)
          ON CONFLICT (workspace_id) DO UPDATE SET
            is_enabled = COALESCE($2, ai_model_configs.is_enabled),
            daily_token_budget = COALESCE($3, ai_model_configs.daily_token_budget),
            custom_api_key = $4,
            updated_at = CURRENT_TIMESTAMP
          RETURNING *`
        : `INSERT INTO ai_model_configs (
            workspace_id, is_enabled, daily_token_budget, updated_at
          ) VALUES ($1, $2, COALESCE($3, 250000), CURRENT_TIMESTAMP)
          ON CONFLICT (workspace_id) DO UPDATE SET
            is_enabled = COALESCE($2, ai_model_configs.is_enabled),
            daily_token_budget = COALESCE($3, ai_model_configs.daily_token_budget),
            updated_at = CURRENT_TIMESTAMP
          RETURNING *`,
      hasKeyUpdate
        ? [
            workspaceId,
            typeof is_enabled === "boolean" ? is_enabled : true,
            parsedBudget,
            storedKey,
          ]
        : [
            workspaceId,
            typeof is_enabled === "boolean" ? is_enabled : true,
            parsedBudget,
          ]
    );

    const saved = upsertRes.rows[0];
    const effectiveDecrypted = saved?.custom_api_key
      ? decryptSecret(saved.custom_api_key.trim())
      : null;
    const isCustomKey = Boolean(plainKey || (effectiveDecrypted && effectiveDecrypted.trim().length > 5));

    res.json({
      success: true,
      config: {
        is_enabled: saved.is_enabled,
        daily_token_budget: saved.daily_token_budget,
        hasCustomKey: isCustomKey,
        maskedCustomKey: plainKey
          ? maskSecret(plainKey)
          : isCustomKey
          ? maskSecret(effectiveDecrypted)
          : null,
      },
      keyInfo,
    });
  } catch (err) {
    console.error("Update AI config error:", err);
    res.status(500).json({ error: err.message || "Failed to update AI configuration." });
  }
};

/**
 * 10. Conversation History (Strictly Scoped by Workspace and User)
 */
exports.getConversations = async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const userId = req.user.id;
    const projectId = req.query.projectId || null;

    let q = `SELECT c.*, COUNT(m.id) as message_count 
             FROM ai_conversations c
             LEFT JOIN ai_messages m ON c.id = m.conversation_id
             WHERE c.workspace_id = $1 AND c.user_id = $2`;
    const params = [workspaceId, userId];

    if (projectId) {
      q += ` AND (c.project_id = $3 OR c.project_id IS NULL)`;
      params.push(projectId);
    }

    q += ` GROUP BY c.id ORDER BY c.updated_at DESC LIMIT 50`;
    const result = await db.query(q, params);
    res.json(result.rows);
  } catch (err) {
    console.error("Get conversations error:", err);
    res.status(500).json({ error: err.message });
  }
};

exports.getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const workspaceId = req.workspace.id;
    const userId = req.user.id;

    // Verify conversation ownership: Strictly scoped to workspace AND user
    const convCheck = await db.query(
      "SELECT id FROM ai_conversations WHERE id = $1 AND workspace_id = $2 AND user_id = $3",
      [conversationId, workspaceId, userId]
    );
    if (convCheck.rows.length === 0) {
      return res.status(404).json({ error: "Conversation not found or access denied." });
    }

    const msgs = await db.query(
      "SELECT * FROM ai_messages WHERE conversation_id = $1 ORDER BY created_at ASC",
      [conversationId]
    );
    res.json(msgs.rows);
  } catch (err) {
    console.error("Get messages error:", err);
    res.status(500).json({ error: err.message });
  }
};

exports.deleteConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const workspaceId = req.workspace.id;
    const userId = req.user.id;

    // Verify conversation ownership before deleting
    const convCheck = await db.query(
      "SELECT id FROM ai_conversations WHERE id = $1 AND workspace_id = $2 AND user_id = $3",
      [conversationId, workspaceId, userId]
    );
    if (convCheck.rows.length === 0) {
      return res.status(404).json({ error: "Conversation not found or access denied." });
    }

    await db.query("DELETE FROM ai_messages WHERE conversation_id = $1", [conversationId]);
    await db.query(
      "DELETE FROM ai_conversations WHERE id = $1 AND workspace_id = $2 AND user_id = $3",
      [conversationId, workspaceId, userId]
    );
    res.json({ success: true, deletedId: conversationId });
  } catch (err) {
    console.error("Delete conversation error:", err);
    res.status(500).json({ error: err.message });
  }
};

exports.updateConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const workspaceId = req.workspace.id;
    const userId = req.user.id;
    const { title, project_id } = req.body;

    // Verify ownership
    const convCheck = await db.query(
      "SELECT id FROM ai_conversations WHERE id = $1 AND workspace_id = $2 AND user_id = $3",
      [conversationId, workspaceId, userId]
    );
    if (convCheck.rows.length === 0) {
      return res.status(404).json({ error: "Conversation not found or access denied." });
    }

    const updates = [];
    const params = [conversationId, workspaceId, userId];

    if (title !== undefined) {
      params.push(title);
      updates.push(`title = $${params.length}`);
    }
    if (project_id !== undefined) {
      params.push(project_id ? parseInt(project_id, 10) : null);
      updates.push(`project_id = $${params.length}`);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: "No fields to update." });
    }

    updates.push("updated_at = NOW()");

    const result = await db.query(
      `UPDATE ai_conversations 
       SET ${updates.join(", ")}
       WHERE id = $1 AND workspace_id = $2 AND user_id = $3
       RETURNING *`,
      params
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Conversation not found." });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error("Update conversation error:", err);
    res.status(500).json({ error: err.message });
  }
};

/**
 * 11. Create Conversation & Append Message (Persistence)
 */
exports.createConversation = async (req, res) => {
  try {
    const workspaceId = req.workspace.id;
    const userId = req.user.id;
    const { title = "New chat", project_id = null } = req.body;

    const result = await db.query(
      `INSERT INTO ai_conversations (workspace_id, project_id, user_id, title, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())
       RETURNING *`,
      [workspaceId, project_id ? parseInt(project_id, 10) : null, userId, title]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Create conversation error:", err);
    res.status(500).json({ error: err.message });
  }
};

exports.appendMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const workspaceId = req.workspace.id;
    const userId = req.user.id;
    const { role, content, metadata = null, model_id = null } = req.body;

    const conv = await db.query(
      "SELECT id FROM ai_conversations WHERE id = $1 AND workspace_id = $2 AND user_id = $3",
      [conversationId, workspaceId, userId]
    );
    if (conv.rows.length === 0) {
      return res.status(404).json({ error: "Conversation not found or access denied." });
    }

    const result = await db.query(
      `INSERT INTO ai_messages (conversation_id, role, content, metadata, model_id, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING *`,
      [
        conversationId,
        role || "assistant",
        content || "",
        metadata ? (typeof metadata === "string" ? metadata : JSON.stringify(metadata)) : null,
        model_id || null,
      ]
    );

    await db.query(
      "UPDATE ai_conversations SET updated_at = NOW() WHERE id = $1",
      [conversationId]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Append message error:", err);
    res.status(500).json({ error: err.message });
  }
};

/**
 * 12. AI Project Blueprint & Description Generator
 */
function generateDomainBlueprint(name, scope, priority, targetDate) {
  const cleanName = (name || "New Initiative").trim();
  const lower = cleanName.toLowerCase();
  let category = "Core Engineering";
  let labels = ["Engineering", "Platform"];

  if (
    lower.includes("design") ||
    lower.includes("ui") ||
    lower.includes("component") ||
    lower.includes("theme") ||
    lower.includes("style")
  ) {
    category = "Design System & UI";
    labels = ["Design System", "Frontend", "UI/UX"];
  } else if (
    lower.includes("api") ||
    lower.includes("backend") ||
    lower.includes("service") ||
    lower.includes("database") ||
    lower.includes("postgres")
  ) {
    category = "Backend & Infrastructure";
    labels = ["Backend", "API", "Infrastructure"];
  } else if (
    lower.includes("auth") ||
    lower.includes("security") ||
    lower.includes("audit") ||
    lower.includes("permission") ||
    lower.includes("access")
  ) {
    category = "Security & Governance";
    labels = ["Security", "Auth", "Compliance"];
  } else if (
    lower.includes("mobile") ||
    lower.includes("ios") ||
    lower.includes("android") ||
    lower.includes("app") ||
    lower.includes("react native")
  ) {
    category = "Mobile Application";
    labels = ["Mobile", "Cross-Platform", "App"];
  } else if (
    lower.includes("data") ||
    lower.includes("etl") ||
    lower.includes("warehouse") ||
    lower.includes("analytics") ||
    lower.includes("metrics")
  ) {
    category = "Data & Analytics";
    labels = ["Data", "Pipeline", "Analytics"];
  } else if (
    lower.includes("ai") ||
    lower.includes("agent") ||
    lower.includes("llm") ||
    lower.includes("bot") ||
    lower.includes("rag")
  ) {
    category = "AI & Autonomous Intelligence";
    labels = ["AI", "Agents", "Automation"];
  }

  const description = `${cleanName} establishes a high-performance ${category.toLowerCase()} foundation tailored for enterprise scale, velocity, and reliability. This initiative unifies architectural patterns, delivers automated workflows, and enforces rigorous quality standards across the workspace.`;
  const short_summary = `Enterprise ${category.toLowerCase()} initiative focused on delivering ${cleanName}.`;

  const milestones = [
    {
      name: "Phase 1: Architecture & Technical Blueprint",
      description: "Define specifications, interface schemas, and technical blueprint.",
    },
    {
      name: "Phase 2: Core Feature Implementation",
      description: "Deliver primary modules, operational endpoints, and automated tests.",
    },
    {
      name: "Phase 3: Hardening, Quality Gates & Launch",
      description: "Conduct security review, end-to-end verification, and release launch.",
    },
  ];

  return { description, short_summary, labels, milestones };
}

async function generateAIProjectBlueprint({ name, scope, priority, targetDate, workspaceId, userId }) {
  const cleanName = (name || "New Initiative").trim();

  try {
    const prompt = [
      {
        role: "system",
        content: `You are an elite Technical Product Architect. Given a project topic/title, priority, and timeline, generate a high-impact, professional project blueprint in JSON format.
Your output MUST be valid JSON with these exact keys:
{
  "description": "A comprehensive 2-3 sentence technical description of the project, its core objective, architecture, and value proposition.",
  "short_summary": "A punchy single-sentence summary (max 100 characters).",
  "labels": ["tag1", "tag2", "tag3"],
  "milestones": [
    { "name": "Milestone 1 Name", "description": "Brief deliverable" },
    { "name": "Milestone 2 Name", "description": "Brief deliverable" },
    { "name": "Milestone 3 Name", "description": "Brief deliverable" }
  ]
}
Return ONLY JSON, no markdown codeblocks.`,
      },
      {
        role: "user",
        content: `Project Topic: ${cleanName}\nScope: ${scope || "Standard"}\nPriority: ${priority || "High"}\nTarget Timeline: ${targetDate || "6-8 weeks"}`,
      },
    ];

    const modelRes = await openRouterClient.chatCompletion({
      feature: "assistant",
      messages: prompt,
      workspaceId,
      userId,
      userEmail: req.user?.email,
      temperature: 0.3,
      max_tokens: 1000,
    });

    let raw = (modelRes?.content || "").trim();
    if (!raw && modelRes?.reasoning) {
      const jsonMatch = modelRes.reasoning.match(/\{[\s\S]*"description"[\s\S]*\}/);
      if (jsonMatch) raw = jsonMatch[0];
    }

    const cleanJson = raw.replace(/^```(json)?\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleanJson);
    if (parsed.description && parsed.short_summary) {
      return parsed;
    }
  } catch (err) {
    console.warn("[Blueprint Generation] AI fallback to domain generator:", err.message);
  }

  return generateDomainBlueprint(cleanName, scope, priority, targetDate);
}

exports.generateProjectBlueprintEndpoint = async (req, res) => {
  try {
    const { name, scope, priority, targetDate } = req.body;
    const workspaceId = req.workspace.id;
    const userId = req.user?.id || null;

    const blueprint = await generateAIProjectBlueprint({
      name,
      scope,
      priority,
      targetDate,
      workspaceId,
      userId,
    });

    res.json({ success: true, blueprint });
  } catch (err) {
    console.error("Project blueprint error:", err);
    const fallback = generateDomainBlueprint(req.body.name, req.body.scope, req.body.priority, req.body.targetDate);
    res.json({ success: true, blueprint: fallback });
  }
};

const DEFAULT_AGENT_SETTINGS = {
  tone: "concise",
  reasoning_depth: "balanced",
  cross_session_memory: true,
  auto_subtasks: true,
  arch_blueprints: true,
  clarifying_decisions: true,
  proactive_risk: true,
  custom_instructions:
    "Break work into clear tasks with owners, priorities, and target dates. Keep status updates concise and action-oriented.",
};

function normalizeAgentSettings(input = {}, base = DEFAULT_AGENT_SETTINGS) {
  const src = input && typeof input === "object" ? input : {};
  const tone = ["concise", "collaborative", "technical"].includes(src.tone)
    ? src.tone
    : ["concise", "collaborative", "technical"].includes(base.tone)
    ? base.tone
    : DEFAULT_AGENT_SETTINGS.tone;
  const reasoning_depth = ["balanced", "deep"].includes(src.reasoning_depth)
    ? src.reasoning_depth
    : ["balanced", "deep"].includes(base.reasoning_depth)
    ? base.reasoning_depth
    : DEFAULT_AGENT_SETTINGS.reasoning_depth;
  const boolVal = (key) =>
    typeof src[key] === "boolean"
      ? src[key]
      : typeof base[key] === "boolean"
      ? base[key]
      : DEFAULT_AGENT_SETTINGS[key];
  const custom_instructions =
    typeof src.custom_instructions === "string"
      ? src.custom_instructions.trim().slice(0, 1000)
      : typeof base.custom_instructions === "string"
      ? base.custom_instructions.trim().slice(0, 1000)
      : DEFAULT_AGENT_SETTINGS.custom_instructions;

  return {
    tone,
    reasoning_depth,
    cross_session_memory: boolVal("cross_session_memory"),
    auto_subtasks: boolVal("auto_subtasks"),
    arch_blueprints: boolVal("arch_blueprints"),
    clarifying_decisions: boolVal("clarifying_decisions"),
    proactive_risk: boolVal("proactive_risk"),
    custom_instructions,
  };
}

exports.getAgentSettings = async (req, res) => {
  if (!req.workspace) {
    return res.status(404).json({ error: "No active workspace context" });
  }
  try {
    const { rows } = await db.query(
      "SELECT agent_settings FROM workspaces WHERE id = $1",
      [req.workspace.id]
    );
    const stored = rows[0]?.agent_settings;
    const settings = normalizeAgentSettings(stored && typeof stored === "object" ? stored : {});
    res.json({ settings });
  } catch (err) {
    console.error("getAgentSettings error:", err);
    res.status(500).json({ error: "Failed to load agent settings" });
  }
};

exports.updateAgentSettings = async (req, res) => {
  if (!req.workspace) {
    return res.status(404).json({ error: "No active workspace context" });
  }
  try {
    const currentRes = await db.query(
      "SELECT agent_settings FROM workspaces WHERE id = $1",
      [req.workspace.id]
    );
    const currentStored =
      currentRes.rows[0]?.agent_settings && typeof currentRes.rows[0].agent_settings === "object"
        ? currentRes.rows[0].agent_settings
        : {};
    const merged = normalizeAgentSettings(req.body, normalizeAgentSettings(currentStored));

    await db.query(
      "UPDATE workspaces SET agent_settings = $1::jsonb, updated_at = NOW() WHERE id = $2",
      [JSON.stringify(merged), req.workspace.id]
    );
    res.json({ success: true, settings: merged });
  } catch (err) {
    console.error("updateAgentSettings error:", err);
    res.status(500).json({ error: "Failed to save agent settings" });
  }
};

exports.translateMessage = async (req, res) => {
  try {
    const messageId = Number.parseInt(req.params.messageId, 10);
    if (!Number.isInteger(messageId) || messageId <= 0) {
      return res.status(400).json({ error: "Invalid message ID." });
    }

    const rawTarget = String(req.body?.targetLang || "en").trim().toLowerCase();
    const targetLang = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/.test(rawTarget) ? rawTarget : "en";
    const rawSource = req.body?.sourceLang ? String(req.body.sourceLang).trim().toLowerCase() : null;
    const sourceLang = rawSource && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/.test(rawSource) ? rawSource : null;
    const cachedText =
      typeof req.body?.cachedText === "string" ? req.body.cachedText.trim() : "";

    const workspaceId = req.workspace.id;
    const userId = req.user.id;

    // Verify ownership scoped strictly to workspace AND user
    const msgRes = await db.query(
      `SELECT m.id, m.conversation_id, m.role, m.content, m.metadata
       FROM ai_messages m
       JOIN ai_conversations c ON c.id = m.conversation_id
       WHERE m.id = $1 AND c.workspace_id = $2 AND c.user_id = $3`,
      [messageId, workspaceId, userId]
    );

    if (msgRes.rows.length === 0) {
      return res.status(404).json({ error: "Message not found or access denied." });
    }

    const row = msgRes.rows[0];
    let metadata = row.metadata;
    if (typeof metadata === "string") {
      try {
        metadata = JSON.parse(metadata);
      } catch {
        metadata = {};
      }
    }
    if (!metadata || typeof metadata !== "object") metadata = {};

    const existing = metadata?.translations?.[targetLang];
    if (existing && typeof existing.text === "string" && existing.text.trim()) {
      return res.json({
        text: existing.text,
        sourceLang: existing.sourceLang || sourceLang,
        targetLang,
        provider: existing.provider || "db",
        cached: true,
      });
    }

    // Store client-side (Chrome on-device Translator) result without spending OpenRouter tokens
    if (cachedText) {
      if (cachedText.length > 50000) {
        return res.status(400).json({ error: "Translated text exceeds maximum allowed length." });
      }
      const entry = {
        text: cachedText,
        sourceLang,
        provider: "on-device",
        updatedAt: new Date().toISOString(),
      };
      await db.query(
        `UPDATE ai_messages
         SET metadata = jsonb_set(
           COALESCE(metadata, '{}'::jsonb)::jsonb,
           '{translations}',
           COALESCE(metadata->'translations', '{}'::jsonb) || jsonb_build_object($2::text, $3::jsonb),
           true
         )
         WHERE id = $1`,
        [messageId, targetLang, JSON.stringify(entry)]
      );
      return res.json({
        text: entry.text,
        sourceLang: entry.sourceLang,
        targetLang,
        provider: entry.provider,
        cached: true,
      });
    }

    const originalText = String(row.content || "").trim();
    if (!originalText) {
      return res.status(400).json({ error: "Message has no content to translate." });
    }

    const targetLabel = targetLang === "en" ? "English" : targetLang;
    const translationResult = await openRouterClient.chatCompletion({
      feature: "assistant",
      messages: [
        {
          role: "system",
          content: [
            `Translate the user's message into clear, natural ${targetLabel}.`,
            "Preserve all Markdown formatting (headings, bullets, bold, inline code, fenced code blocks, tables), numbers, URLs, issue keys (e.g. KRI-DK-8), numeric IDs (e.g. #314), and workspace/project proper nouns verbatim.",
            "Output ONLY the translated text with no preamble, explanation, or quotes.",
          ].join(" "),
        },
        {
          role: "user",
          content: originalText,
        },
      ],
      workspaceId,
      userId,
      userEmail: req.user?.email,
      conversationId: row.conversation_id,
      temperature: 0.1,
      max_tokens: 2048,
    });

    if (translationResult?.missing_api_key) {
      return res.status(400).json({
        error: "Add an OpenRouter API key in Settings → Usage & Limits to translate messages.",
        missing_api_key: true,
      });
    }
    if (translationResult?.quota_exceeded) {
      return res.status(429).json({
        error: translationResult.content || "Daily workspace token limit reached.",
        quota_exceeded: true,
      });
    }
    if (translationResult?.is_demo || !translationResult?.content?.trim()) {
      return res.status(503).json({
        error: "Translation is temporarily unavailable. Please try again shortly.",
      });
    }

    const translatedText = normalizeAIContent(translationResult.content.trim());
    const entry = {
      text: translatedText,
      sourceLang,
      provider: "openrouter",
      updatedAt: new Date().toISOString(),
    };

    await db.query(
      `UPDATE ai_messages
       SET metadata = jsonb_set(
         COALESCE(metadata, '{}'::jsonb)::jsonb,
         '{translations}',
         COALESCE(metadata->'translations', '{}'::jsonb) || jsonb_build_object($2::text, $3::jsonb),
         true
       )
       WHERE id = $1`,
      [messageId, targetLang, JSON.stringify(entry)]
    );

    return res.json({
      text: entry.text,
      sourceLang: entry.sourceLang,
      targetLang,
      provider: "openrouter",
      cached: false,
      usage: translationResult.usage,
    });
  } catch (err) {
    console.error("translateMessage error:", err);
    res.status(500).json({ error: err.message || "Failed to translate message." });
  }
};


