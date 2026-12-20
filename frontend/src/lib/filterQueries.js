import { normalizeProjectStatus } from "./projectStatuses.js";
import { expandFilterTokens } from "./tokenInputs.js";

let cachedTodayStartMs = 0;
let cachedNextMidnightMs = 0;

/**
 * Cached midnight timestamp so filter predicates inside memos avoid constructing Dates repeatedly.
 */
export function getTodayStartMs() {
  const now = Date.now();
  if (now >= cachedNextMidnightMs) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    cachedTodayStartMs = d.getTime();
    cachedNextMidnightMs = cachedTodayStartMs + 86400000;
  }
  return cachedTodayStartMs;
}

/**
 * Parse an advanced query string like `is:open priority:high status:"in progress" -health:"off track" auth`
 * into structured key/value predicates and bare free-text search terms.
 */
export function parseAdvancedQuery(query) {
  const tokens = [];
  if (!query || typeof query !== "string" || !query.trim()) return tokens;

  const regex = /(-?)(\w+):(?:(["'])(.*?)\3|([^\s]+))|(["'])(.*?)\6|([^\s]+)/g;
  let match;
  while ((match = regex.exec(query)) !== null) {
    if (match[2]) {
      tokens.push({
        type: "kv",
        negated: match[1] === "-",
        key: match[2].toLowerCase(),
        value: (match[4] ?? match[5] ?? "").toLowerCase().trim(),
      });
    } else {
      const textVal = (match[7] ?? match[8] ?? "").toLowerCase().trim();
      if (textVal) {
        tokens.push({ type: "text", negated: false, value: textVal });
      }
    }
  }
  return tokens;
}

const normSlug = (val) => String(val || "").toLowerCase().replace(/[_-]+/g, " ").trim();

const matchUserField = (userObj, needle) => {
  if (!userObj) return false;
  const n = normSlug(needle);
  return [userObj.name, userObj.email, userObj.username, userObj.id != null ? String(userObj.id) : ""]
    .filter(Boolean)
    .some((candidate) => normSlug(candidate).includes(n));
};

/**
 * Evaluate parsed advanced filter tokens against an item using domain accessors.
 *
 * `config` supports:
 *  - isClosed(item): boolean
 *  - isUnread(item): boolean (inbox)
 *  - isOverdue(item): boolean
 *  - getStatus(item): string
 *  - getPriority(item): string
 *  - getHealth(item): string
 *  - getType(item): string (inbox)
 *  - getLead(item): user|string
 *  - getAssignee(item): user|string
 *  - getCreator(item): user|string
 *  - getProject(item): string
 *  - getLabels(item): string[]
 *  - getTextFields(item): string[]
 */
export function matchesAdvancedQuery(query, item, config = {}) {
  const tokens = parseAdvancedQuery(query);
  if (tokens.length === 0) return true;

  for (const token of tokens) {
    let matched = true;

    if (token.type === "text") {
      const haystack = (config.getTextFields ? config.getTextFields(item) : [])
        .filter(Boolean)
        .map((s) => String(s).toLowerCase());
      matched = haystack.some((s) => s.includes(token.value));
    } else {
      const val = normSlug(token.value);
      switch (token.key) {
        case "is": {
          if (val === "open" || val === "active") {
            matched = config.isUnread ? config.isUnread(item) : !(config.isClosed?.(item));
          } else if (val === "closed" || val === "done" || val === "completed") {
            matched = Boolean(config.isClosed?.(item));
          } else if (val === "unread") {
            matched = Boolean(config.isUnread?.(item));
          } else if (val === "read") {
            matched = config.isUnread ? !config.isUnread(item) : false;
          } else if (val === "overdue" || val === "late") {
            matched = Boolean(config.isOverdue?.(item));
          } else {
            matched = false;
          }
          break;
        }
        case "status": {
          const itemStatus = normSlug(config.getStatus ? config.getStatus(item) : item.status);
          if (val === "done" || val === "completed") {
            matched = itemStatus === "done" || itemStatus === "completed";
          } else if (val === "todo" || val === "to do" || val === "planned" || val === "planning") {
            matched = ["todo", "to do", "planned", "planning"].includes(itemStatus);
          } else if (val === "canceled" || val === "cancelled") {
            matched = itemStatus === "canceled" || itemStatus === "cancelled";
          } else {
            matched = itemStatus === val || itemStatus.includes(val);
          }
          break;
        }
        case "priority": {
          const itemPrio = normSlug(config.getPriority ? config.getPriority(item) : item.priority || "No priority");
          if (val === "none" || val === "no priority") {
            matched = itemPrio === "no priority" || itemPrio === "";
          } else {
            matched = itemPrio === val;
          }
          break;
        }
        case "health": {
          const itemHealth = normSlug(config.getHealth ? config.getHealth(item) : item.health);
          matched = itemHealth === val || itemHealth.includes(val);
          break;
        }
        case "type": {
          const itemType = normSlug(config.getType ? config.getType(item) : item.type);
          matched = itemType === val || itemType.includes(val);
          break;
        }
        case "lead": {
          const leadVal = config.getLead ? config.getLead(item) : item.lead;
          matched = typeof leadVal === "string"
            ? normSlug(leadVal).includes(val)
            : matchUserField(leadVal, val);
          break;
        }
        case "assignee": {
          const assigneeVal = config.getAssignee ? config.getAssignee(item) : null;
          matched = typeof assigneeVal === "string"
            ? normSlug(assigneeVal).includes(val)
            : matchUserField(assigneeVal, val);
          break;
        }
        case "creator":
        case "author":
        case "teammate":
        case "from": {
          const creatorVal = config.getCreator ? config.getCreator(item) : null;
          matched = typeof creatorVal === "string"
            ? normSlug(creatorVal).includes(val)
            : matchUserField(creatorVal, val);
          break;
        }
        case "project": {
          const projVal = normSlug(config.getProject ? config.getProject(item) : item.project_name || item.name);
          matched = projVal.includes(val);
          break;
        }
        case "label":
        case "tag": {
          const labels = (config.getLabels ? config.getLabels(item) : item.labels) || [];
          matched = labels.some((l) => normSlug(l).includes(val));
          break;
        }
        default:
          matched = false;
      }
    }

    if (token.negated) matched = !matched;
    if (!matched) return false;
  }

  return true;
}

export const FILTER_PRESETS = {
  tasks: {
    aiPlaceholder: "Ask AI to filter...",
    aiSuggestions: [
      { label: "assigned to me", query: "assigned to me" },
      { label: "completed in the last month", query: "completed in the last month" },
      { label: "due in the next 2 weeks", query: "due in the next 2 weeks" },
      { label: "high priority tasks", query: "high priority" },
      { label: "overdue tasks", query: "overdue" },
    ],
    advancedPlaceholder: "e.g. is:open priority:high status:todo",
    advancedExamples: ["is:open", "priority:high", "status:todo", "is:overdue"],
  },
  projects: {
    aiPlaceholder: "Ask AI to filter projects...",
    aiSuggestions: [
      { label: "high priority projects", query: "high priority" },
      { label: "at risk or off track", query: "at risk or off track" },
      { label: "in progress projects", query: "in progress" },
      { label: "completed projects", query: "completed" },
      { label: "overdue projects", query: "overdue" },
    ],
    advancedPlaceholder: "e.g. is:open priority:high health:\"at risk\"",
    advancedExamples: ["is:open", "priority:high", "health:\"at risk\"", "status:planned"],
  },
  inbox: {
    aiPlaceholder: "Ask AI to filter inbox...",
    aiSuggestions: [
      { label: "unread notifications", query: "unread notifications" },
      { label: "assigned to me", query: "assignments" },
      { label: "comments and mentions", query: "comments" },
      { label: "status changes", query: "status changes" },
    ],
    advancedPlaceholder: "e.g. is:unread type:comments",
    advancedExamples: ["is:unread", "type:comments", "type:assignments"],
  },
};

/**
 * Natural-language query parser for AI Filter across tasks, projects, and inbox.
 */
export function parseAiFilterQuery(query, mode = "tasks") {
  const expanded = expandFilterTokens(query || "");
  const effectiveText = expanded.queryText || "";
  const lower = effectiveText.toLowerCase().trim();
  const memberIds = expanded.members.map((m) => String(m.id));
  const memberNames = expanded.members.map((m) => m.name);
  const projectIds = expanded.projects.map((p) => String(p.id));
  const projectNames = expanded.projects.map((p) => p.name);

  if (!lower && memberIds.length === 0 && projectIds.length === 0) return null;

  if (mode === "inbox") {
    const types = [];
    if (lower.includes("assign")) types.push("Assignments");
    if (lower.includes("comment") || lower.includes("mention") || lower.includes("repl")) types.push("Comments");
    if (lower.includes("status") || lower.includes("completed") || lower.includes("progress")) types.push("Status changes");

    const unreadOnly = /\bunread\b|\bunseen\b|\bnew\b/.test(lower);
    const allInbox = /\ball\b/.test(lower) && !unreadOnly;

    const leftover = lower
      .replace(/\b(unread|unseen|new|all|notifications?|notif|assigned to me|assignments?|comments?|mentions?|replies|status changes?|show|only|me)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const hasStructured =
      types.length > 0 ||
      unreadOnly ||
      allInbox ||
      memberNames.length > 0 ||
      projectNames.length > 0;

    return {
      unreadOnly,
      allInbox,
      types,
      teammates: memberNames,
      projects: projectNames,
      advanced: !hasStructured ? effectiveText.trim() : leftover,
    };
  }

  if (mode === "projects") {
    const scope = lower.includes("led by me") || lower.includes("my projects") || lower.includes("assigned to me")
      ? "lead_me"
      : lower.includes("created by me")
        ? "creator_me"
        : null;

    const priorities = [];
    if (lower.includes("urgent")) priorities.push("Urgent");
    if (lower.includes("high") || lower.includes("important") || lower.includes("critical")) priorities.push("High");
    if (lower.includes("medium")) priorities.push("Medium");
    if (lower.includes("low")) priorities.push("Low");
    if (lower.includes("no priority")) priorities.push("No priority");

    const statuses = [];
    if (lower.includes("backlog")) statuses.push("Backlog");
    if (lower.includes("planned") || lower.includes("planning") || lower.includes("todo")) statuses.push("Planned");
    if (lower.includes("in progress") || lower.includes("progress") || lower.includes("running")) statuses.push("In Progress");
    if (lower.includes("in review") || lower.includes("review")) statuses.push("In Review");
    if (lower.includes("paused") || lower.includes("on hold")) statuses.push("Paused");
    if (lower.includes("completed") || lower.includes("done") || lower.includes("finished") || lower.includes("shipped")) statuses.push("Completed");
    if (lower.includes("canceled") || lower.includes("cancelled")) statuses.push("Canceled");

    const health = [];
    if (lower.includes("on track")) health.push("On Track");
    if (lower.includes("at risk") || /\brisk\b/.test(lower)) health.push("At Risk");
    if (lower.includes("off track") || lower.includes("behind")) health.push("Off Track");

    const dates = [];
    if (lower.includes("2026")) dates.push("2026");
    if (lower.includes("2027")) dates.push("2027");

    const advancedClauses = [];
    if (lower.includes("overdue") || lower.includes("late")) {
      advancedClauses.push("is:overdue");
    } else if (/\bopen\b|\bactive\b/.test(lower) && statuses.length === 0) {
      advancedClauses.push("is:open");
    }
    for (const pName of projectNames) {
      advancedClauses.push(`project:"${pName.replace(/"/g, "")}"`);
    }
    const advanced = advancedClauses.join(" ");

    const hasStructured =
      Boolean(scope) ||
      priorities.length > 0 ||
      statuses.length > 0 ||
      health.length > 0 ||
      dates.length > 0 ||
      memberIds.length > 0 ||
      projectNames.length > 0 ||
      Boolean(advanced);

    return {
      scope,
      priorities,
      statuses: statuses.map(normalizeProjectStatus),
      health,
      dates,
      memberIds,
      memberNames,
      projectIds,
      projectNames,
      advanced,
      searchQuery: hasStructured ? "" : effectiveText.trim(),
    };
  }

  // Default: "tasks"
  const scope =
    lower.includes("assigned to me") || lower.includes("my tasks") || lower.includes("my issues") || lower === "mine"
      ? "assigned"
      : lower.includes("created by me") || lower.includes("reported by me")
        ? "created"
        : null;

  const priorities = [];
  if (lower.includes("urgent")) priorities.push("Urgent");
  if (lower.includes("high") || lower.includes("important")) priorities.push("High");
  if (lower.includes("medium")) priorities.push("Medium");
  if (lower.includes("low")) priorities.push("Low");
  if (lower.includes("no priority")) priorities.push("No priority");

  const statuses = [];
  if (lower.includes("backlog")) statuses.push("Backlog");
  if (lower.includes("todo") || lower.includes("to do") || lower.includes("to-do")) statuses.push("Todo");
  if (lower.includes("in progress") || lower.includes("progress")) statuses.push("In Progress");
  if (lower.includes("in review") || lower.includes("review")) statuses.push("In Review");
  if (lower.includes("done") || lower.includes("completed") || lower.includes("finished")) statuses.push("Done");
  if (lower.includes("canceled") || lower.includes("cancelled")) statuses.push("Canceled");

  const dates = [];
  if (lower.includes("overdue") || lower.includes("late")) dates.push("overdue");
  if (lower.includes("today")) dates.push("due_today");
  if (lower.includes("2 weeks") || lower.includes("next 2 weeks") || lower.includes("week") || lower.includes("this week")) dates.push("due_week");
  if (lower.includes("month") || lower.includes("last month") || lower.includes("this month")) dates.push("due_month");

  const relations = [];
  if (lower.includes("blocked")) relations.push("blocked");
  if (lower.includes("subtask") || lower.includes("sub-task")) relations.push("has_subtasks");

  const hasStructured =
    Boolean(scope) ||
    priorities.length > 0 ||
    statuses.length > 0 ||
    dates.length > 0 ||
    relations.length > 0 ||
    memberIds.length > 0 ||
    projectIds.length > 0;

  return {
    scope,
    priorities,
    statuses,
    dates,
    relations,
    assigneeIds: memberIds,
    projectIds,
    searchQuery: hasStructured ? "" : effectiveText.trim(),
  };
}
