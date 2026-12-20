import test from "node:test";
import assert from "node:assert/strict";
import {
  parseAdvancedQuery,
  matchesAdvancedQuery,
  parseAiFilterQuery,
} from "../src/lib/filterQueries.js";

test("parseAdvancedQuery parses key:value, quoted values, negations, and bare search words", () => {
  const tokens = parseAdvancedQuery('is:open priority:high status:"in progress" -health:"off track" cli');
  assert.deepStrictEqual(tokens, [
    { type: "kv", negated: false, key: "is", value: "open" },
    { type: "kv", negated: false, key: "priority", value: "high" },
    { type: "kv", negated: false, key: "status", value: "in progress" },
    { type: "kv", negated: true, key: "health", value: "off track" },
    { type: "text", negated: false, value: "cli" },
  ]);
});

test("matchesAdvancedQuery evaluates project tokens and negations accurately", () => {
  const proj = {
    name: "Internal Developer CLI Tool",
    description: "Golang terminal interface",
    status: "Planning",
    priority: "Low",
    health: "On Track",
    lead: { name: "David Kim", email: "david@kriri.app" },
    labels: ["cli", "dx"],
  };

  const cfg = {
    isClosed: (p) => p.status === "Completed" || p.status === "Canceled",
    getStatus: (p) => p.status,
    getPriority: (p) => p.priority,
    getHealth: (p) => p.health,
    getLead: (p) => p.lead,
    getProject: (p) => p.name,
    getLabels: (p) => p.labels,
    getTextFields: (p) => [p.name, p.description],
  };

  assert.strictEqual(matchesAdvancedQuery('is:open status:planned priority:low lead:david golang', proj, cfg), true);
  assert.strictEqual(matchesAdvancedQuery('is:closed', proj, cfg), false);
  assert.strictEqual(matchesAdvancedQuery('-priority:urgent health:"on track"', proj, cfg), true);
});

test("parseAiFilterQuery parses tasks, projects, and inbox natural language prompts", () => {
  const taskParsed = parseAiFilterQuery("high priority overdue blocked tasks", "tasks");
  assert.deepStrictEqual(taskParsed.priorities, ["High"]);
  assert.deepStrictEqual(taskParsed.dates, ["overdue"]);
  assert.deepStrictEqual(taskParsed.relations, ["blocked"]);

  const projParsed = parseAiFilterQuery("at risk urgent completed projects", "projects");
  assert.deepStrictEqual(projParsed.priorities, ["Urgent"]);
  assert.deepStrictEqual(projParsed.health, ["At Risk"]);
  assert.deepStrictEqual(projParsed.statuses, ["Completed"]);

  const inboxParsed = parseAiFilterQuery("unread comments", "inbox");
  assert.strictEqual(inboxParsed.unreadOnly, true);
  assert.deepStrictEqual(inboxParsed.types, ["Comments"]);
});
