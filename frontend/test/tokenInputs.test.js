import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  parseSerializedTokens,
  hasNonEmptyTokenContent,
  stripTokenMarkup,
  extractMentionedMemberIds,
  parseAgentSubmission,
  expandFilterTokens,
  buildMentionSuggestions,
} from "../src/lib/tokenInputs.js";
import { parseAiFilterQuery } from "../src/lib/filterQueries.js";

test("TokenInputs serialization, stripping, and mention extraction work reliably", () => {
  const raw =
    "Check [@Kubernetes Migration](project:12) with [@Cyrus Jones](member:7) for [@Fix auth bug](task:44)";

  const segments = parseSerializedTokens(raw);
  assert.strictEqual(segments.length, 6);
  assert.deepStrictEqual(segments[1], {
    type: "project",
    value: "12",
    label: "Kubernetes Migration",
  });
  assert.deepStrictEqual(segments[3], {
    type: "member",
    value: "7",
    label: "Cyrus Jones",
  });

  assert.strictEqual(hasNonEmptyTokenContent("[@/audit](command:audit)"), true);
  assert.strictEqual(hasNonEmptyTokenContent("   \n  "), false);
  assert.strictEqual(
    stripTokenMarkup(raw),
    "Check Kubernetes Migration with @Cyrus Jones for #44 (Fix auth bug)",
  );
  assert.deepStrictEqual(extractMentionedMemberIds(raw), ["7"]);
});

test("parseAgentSubmission extracts structured commands and mentions without text expansion", () => {
  const auditPrompt = parseAgentSubmission(
    "[@/audit](command:audit) [@Kubernetes Migration](project:12)",
  );
  assert.strictEqual(auditPrompt.isProjectCreate, false);
  assert.strictEqual(auditPrompt.command, "audit");
  assert.strictEqual(auditPrompt.projectId, "12");
  assert.strictEqual(
    auditPrompt.rawMessage,
    "[@/audit](command:audit) [@Kubernetes Migration](project:12)",
  );
  assert.strictEqual(auditPrompt.mentions.projects.length, 1);

  const createPrompt = parseAgentSubmission("[@/create-project](command:create-project)");
  assert.strictEqual(createPrompt.isProjectCreate, true);
  assert.strictEqual(createPrompt.command, "create-project");
  assert.strictEqual(
    createPrompt.rawMessage,
    "[@/create-project](command:create-project)",
  );
});

test("parseAiFilterQuery expands tokenized members, projects, and filter presets across views", () => {
  const taskTokenQuery =
    "[@/overdue](filter:overdue) [@Cyrus Jones](member:9) [@Core Gateway](project:3)";
  const expanded = expandFilterTokens(taskTokenQuery);
  assert.strictEqual(expanded.queryText, "overdue");
  assert.strictEqual(expanded.members.length, 1);
  assert.strictEqual(expanded.projects.length, 1);

  const parsedTask = parseAiFilterQuery(taskTokenQuery, "tasks");
  assert.deepStrictEqual(parsedTask.dates, ["overdue"]);
  assert.deepStrictEqual(parsedTask.assigneeIds, ["9"]);
  assert.deepStrictEqual(parsedTask.projectIds, ["3"]);
  assert.strictEqual(parsedTask.searchQuery, "");

  const parsedProject = parseAiFilterQuery(
    "[@/at-risk](filter:at risk) [@Core Gateway](project:3)",
    "projects",
  );
  assert.deepStrictEqual(parsedProject.health, ["At Risk"]);
  assert.match(parsedProject.advanced, /project:"Core Gateway"/);

  const parsedInbox = parseAiFilterQuery(
    "[@/unread](filter:unread notifications) [@Cyrus Jones](member:9)",
    "inbox",
  );
  assert.strictEqual(parsedInbox.unreadOnly, true);
  assert.deepStrictEqual(parsedInbox.teammates, ["Cyrus Jones"]);
});

test("buildMentionSuggestions deduplicates entities across sources", () => {
  const items = buildMentionSuggestions({
    projects: [
      { id: 1, name: "Alpha", identifier: "ALP" },
      { id: 1, name: "Alpha", identifier: "ALP" },
    ],
    tasks: [{ id: 10, title: "Fix login", status: "In Progress" }],
    members: [{ id: 5, name: "Jane Doe", role: "Admin" }],
  });
  assert.strictEqual(items.length, 3);
  assert.strictEqual(items[0].entityType, "project");
  assert.strictEqual(items[1].entityType, "task");
  assert.strictEqual(items[2].entityType, "member");
});

test("KririPromptInput, AiFilterPopover, and Comment composes integrate BoardUI TokenInput", () => {
  const root = path.resolve(import.meta.dirname, "..", "src");
  const promptInput = fs.readFileSync(
    path.join(root, "components", "ai", "KririPromptInput.jsx"),
    "utf8",
  );
  const filterControls = fs.readFileSync(
    path.join(root, "components", "FilterSmartControls.jsx"),
    "utf8",
  );
  const commentComposer = fs.readFileSync(
    path.join(root, "components", "ui", "CommentTokenComposer.jsx"),
    "utf8",
  );
  const taskDetails = fs.readFileSync(path.join(root, "pages", "TaskDetails.jsx"), "utf8");
  const taskModal = fs.readFileSync(
    path.join(root, "components", "TaskDetailsModal.jsx"),
    "utf8",
  );
  const inbox = fs.readFileSync(path.join(root, "pages", "Inbox.jsx"), "utf8");

  assert.match(promptInput, /TokenField/);
  assert.match(filterControls, /TokenField/);
  assert.match(commentComposer, /TokenField/);
  assert.match(taskDetails, /CommentTokenComposer/);
  assert.match(taskModal, /CommentTokenComposer/);
  assert.match(inbox, /CommentTokenComposer/);
  assert.match(inbox, /isInsideTokenMenu/);
});
