/**
 * Pure JavaScript helpers for BoardUI TokenInput serialization, prompt/filter
 * expansion, and entity mention matching across AI prompts, filters, and comments.
 */

const TOKEN_LINK_PATTERN =
  /\[@((?:\\[\s\S]|[^\\\]])*)\]\(([\w-]+):((?:\\[\s\S]|[^\\()])*)\)/y;

const unescapePart = (text) => String(text || "").replace(/\\([\s\S])/g, "$1");

export const AGENT_SLASH_COMMANDS = [
  {
    id: "audit",
    label: "/audit",
    description: "Health & blockers audit",
    keywords: ["health", "risk", "blockers", "audit"],
    requiresWrite: false,
  },
  {
    id: "workload",
    label: "/workload",
    description: "Team capacity & balance",
    keywords: ["team", "capacity", "members", "workload"],
    requiresWrite: false,
  },
  {
    id: "create-project",
    label: "/create-project",
    description: "Guided project blueprint",
    keywords: ["new", "project", "blueprint", "create"],
    requiresWrite: true,
  },
  {
    id: "plan",
    label: "/plan",
    description: "Break down milestone tasks",
    keywords: ["decompose", "tasks", "subtasks", "plan"],
    requiresWrite: false,
  },
  {
    id: "summarize",
    label: "/summarize",
    description: "Progress & next steps",
    keywords: ["summary", "status", "overview", "recap"],
    requiresWrite: false,
  },
];

const FILTER_COMMANDS_BY_MODE = {
  tasks: [
    {
      id: "assigned to me",
      label: "/assigned-to-me",
      description: "My issues",
      keywords: ["mine", "assigned", "me"],
    },
    {
      id: "overdue",
      label: "/overdue",
      description: "Past due date",
      keywords: ["late", "overdue"],
    },
    {
      id: "high priority",
      label: "/high-priority",
      description: "High priority",
      keywords: ["high", "priority", "important"],
    },
    {
      id: "urgent",
      label: "/urgent",
      description: "Urgent priority",
      keywords: ["urgent", "critical"],
    },
    {
      id: "in progress",
      label: "/in-progress",
      description: "Active work",
      keywords: ["progress", "active", "status"],
    },
    {
      id: "blocked",
      label: "/blocked",
      description: "Has blockers",
      keywords: ["blocked", "dependency"],
    },
    {
      id: "due in the next week",
      label: "/due-this-week",
      description: "Due within 7 days",
      keywords: ["week", "due", "soon"],
    },
  ],
  projects: [
    {
      id: "at risk",
      label: "/at-risk",
      description: "Health: At Risk",
      keywords: ["risk", "health"],
    },
    {
      id: "off track",
      label: "/off-track",
      description: "Health: Off Track",
      keywords: ["off", "track", "behind"],
    },
    {
      id: "in progress",
      label: "/in-progress",
      description: "Active projects",
      keywords: ["progress", "active"],
    },
    {
      id: "high priority",
      label: "/high-priority",
      description: "High priority",
      keywords: ["high", "priority"],
    },
    {
      id: "overdue",
      label: "/overdue",
      description: "Past target date",
      keywords: ["overdue", "late"],
    },
    {
      id: "led by me",
      label: "/my-projects",
      description: "Projects I lead",
      keywords: ["lead", "me", "mine"],
    },
  ],
  inbox: [
    {
      id: "unread notifications",
      label: "/unread",
      description: "Unread only",
      keywords: ["unread", "new", "unseen"],
    },
    {
      id: "assignments",
      label: "/assignments",
      description: "Assigned items",
      keywords: ["assign", "assigned"],
    },
    {
      id: "comments",
      label: "/comments",
      description: "Comments & mentions",
      keywords: ["comments", "mentions", "replies"],
    },
    {
      id: "status changes",
      label: "/status-changes",
      description: "Status updates",
      keywords: ["status", "completed"],
    },
  ],
};

/**
 * Returns slash filter presets available for the given AI filter mode.
 */
export function getFilterSlashCommands(mode = "tasks") {
  return FILTER_COMMANDS_BY_MODE[mode] || FILTER_COMMANDS_BY_MODE.tasks;
}

/**
 * Returns true when an interaction target lies inside a portaled TokenInput suggestion popover.
 */
export function isInsideTokenMenu(target) {
  return Boolean(
    target &&
      typeof target.closest === "function" &&
      target.closest('[data-slot="token-input-menu"]'),
  );
}

/**
 * Parses BoardUI `[@label](type:value)` serialized string into text and token segments.
 */
export function parseSerializedTokens(text) {
  if (!text || typeof text !== "string") return [];
  const segments = [];
  let plain = "";
  let index = 0;

  while (index < text.length) {
    const bracket = text.indexOf("[@", index);
    if (bracket === -1) break;

    let slashes = 0;
    while (bracket - slashes - 1 >= index && text[bracket - slashes - 1] === "\\") {
      slashes++;
    }
    plain +=
      text.slice(index, bracket - slashes) + "\\".repeat(Math.floor(slashes / 2));

    if (slashes % 2) {
      plain += "[@";
      index = bracket + 2;
      continue;
    }

    TOKEN_LINK_PATTERN.lastIndex = bracket;
    const match = TOKEN_LINK_PATTERN.exec(text);
    if (!match) {
      plain += "[@";
      index = bracket + 2;
      continue;
    }

    if (plain) {
      segments.push(plain);
      plain = "";
    }
    segments.push({
      type: match[2],
      value: unescapePart(match[3]),
      label: unescapePart(match[1]),
    });
    index = TOKEN_LINK_PATTERN.lastIndex;
  }

  plain += text.slice(index);
  if (plain) segments.push(plain);
  return segments;
}

/**
 * Returns true if the serialized value contains non-whitespace plain text or any token.
 */
export function hasNonEmptyTokenContent(text) {
  if (!text || typeof text !== "string") return false;
  return parseSerializedTokens(text).some((seg) =>
    typeof seg === "object" ? true : seg.trim().length > 0,
  );
}

/**
 * Converts serialized `[@label](type:value)` tokens into clean human-readable text.
 */
export function stripTokenMarkup(text) {
  if (!text || typeof text !== "string") return "";
  return parseSerializedTokens(text)
    .map((seg) => {
      if (typeof seg === "string") return seg;
      if (seg.type === "member") {
        return seg.label.startsWith("@") ? seg.label : `@${seg.label}`;
      }
      if (seg.type === "task") {
        return `#${seg.value} (${seg.label})`;
      }
      return seg.label;
    })
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts referenced workspace member IDs from serialized `[@label](member:id)` tokens.
 */
export function extractMentionedMemberIds(text) {
  const ids = new Set();
  for (const seg of parseSerializedTokens(text)) {
    if (typeof seg === "object" && seg.type === "member" && seg.value) {
      ids.add(String(seg.value));
    }
  }
  return Array.from(ids);
}

/**
 * Extracts structured command and entity token metadata from an Agent prompt
 * without rewriting or expanding `/` commands into substitute text.
 */
export function parseAgentSubmission(rawText) {
  const raw = typeof rawText === "string" ? rawText.trim() : "";
  const segments = parseSerializedTokens(raw);
  if (segments.length === 0) {
    return {
      rawMessage: "",
      command: null,
      projectId: null,
      mentions: { projects: [], tasks: [], members: [] },
      plainText: "",
      isProjectCreate: false,
    };
  }

  let command = null;
  const projects = [];
  const tasks = [];
  const members = [];

  for (const seg of segments) {
    if (typeof seg !== "object") continue;
    if (seg.type === "command" && !command) {
      command = seg.value || seg.label.replace(/^\//, "");
    } else if (seg.type === "project") {
      projects.push({ id: seg.value, label: seg.label });
    } else if (seg.type === "task") {
      tasks.push({ id: seg.value, label: seg.label });
    } else if (seg.type === "member") {
      members.push({ id: seg.value, label: seg.label });
    }
  }

  const plainText = stripTokenMarkup(raw);
  const lowerPlain = plainText.toLowerCase();
  const isProjectCreate =
    command === "create-project" ||
    (!command &&
      (lowerPlain.includes("create a project") ||
        lowerPlain.includes("create project") ||
        lowerPlain.includes("create a new project") ||
        lowerPlain.includes("new project")));

  return {
    rawMessage: raw,
    command,
    projectId: projects[0]?.id || null,
    mentions: { projects, tasks, members },
    plainText,
    isProjectCreate,
  };
}

/**
 * Expands serialized `@member`, `@project`, and `/command` filter tokens from
 * `AiFilterPopover` into structured predicates and query text.
 */
export function expandFilterTokens(rawText) {
  const segments = parseSerializedTokens(rawText);
  const members = [];
  const projects = [];
  const tasks = [];
  const filterClauses = [];
  const textParts = [];

  for (const seg of segments) {
    if (typeof seg === "string") {
      if (seg.trim()) textParts.push(seg.trim());
      continue;
    }
    if (seg.type === "filter") {
      filterClauses.push(seg.value || seg.label);
    } else if (seg.type === "member") {
      members.push({ id: seg.value, name: seg.label });
    } else if (seg.type === "project") {
      projects.push({ id: seg.value, name: seg.label });
    } else if (seg.type === "task") {
      tasks.push({ id: seg.value, title: seg.label });
    } else {
      textParts.push(seg.label);
    }
  }

  const combinedQuery = [...filterClauses, ...textParts]
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    queryText: combinedQuery,
    members,
    projects,
    tasks,
  };
}

/**
 * Builds normalized entity suggestion objects for `@` triggers across projects,
 * tasks/issues, and workspace members.
 */
export function buildMentionSuggestions({
  members = [],
  projects = [],
  tasks = [],
  includeMembers = true,
  includeProjects = true,
  includeTasks = true,
} = {}) {
  const items = [];
  const seen = new Set();

  if (includeProjects && Array.isArray(projects)) {
    for (const p of projects) {
      if (!p?.id || !p?.name) continue;
      const key = `project:${p.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: key,
        entityType: "project",
        entityId: String(p.id),
        label: p.name,
        description: p.identifier ? `${p.identifier} · Project` : "Project",
        keywords: [p.name, p.identifier || "", p.slug || "", p.status || "", "project"].filter(Boolean),
      });
    }
  }

  if (includeTasks && Array.isArray(tasks)) {
    for (const t of tasks) {
      if (!t?.id || !t?.title) continue;
      const key = `task:${t.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const refId = `#${t.id}`;
      items.push({
        id: key,
        entityType: "task",
        entityId: String(t.id),
        label: t.title,
        description: t.status ? `${refId} · ${t.status}` : `${refId} · Issue`,
        keywords: [t.title, refId, String(t.id), t.project_name || "", t.status || "", "issue", "task"].filter(Boolean),
      });
    }
  }

  if (includeMembers && Array.isArray(members)) {
    for (const m of members) {
      const mId = m?.id || m?.user_id || m?.email;
      const mName = m?.name || m?.fullName || m?.email;
      if (!mId || !mName) continue;
      const key = `member:${mId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: key,
        entityType: "member",
        entityId: String(mId),
        label: mName,
        description: m.role || "Member",
        keywords: [mName, m.email || "", m.username || "", m.role || "", "member", "person"].filter(Boolean),
      });
    }
  }

  return items;
}
