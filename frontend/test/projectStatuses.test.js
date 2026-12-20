import test from "node:test";
import assert from "node:assert/strict";
import {
  TASK_STATUS_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  PROJECT_STATUS_VALUES,
  normalizeProjectStatus,
} from "../src/lib/projectStatuses.js";

test("Project and Task status definitions stay synced and distinct", () => {
  assert.deepStrictEqual(
    TASK_STATUS_OPTIONS.map((o) => o.value),
    ["Backlog", "Todo", "In Progress", "In Review", "Done", "Canceled"],
  );
  assert.deepStrictEqual(PROJECT_STATUS_VALUES, [
    "Backlog",
    "Planned",
    "In Progress",
    "In Review",
    "Paused",
    "Completed",
    "Canceled",
  ]);
  assert.strictEqual(PROJECT_STATUS_OPTIONS.length, 7);
});

test("normalizeProjectStatus maps legacy and task statuses to canonical project statuses", () => {
  assert.strictEqual(normalizeProjectStatus(null), "Planned");
  assert.strictEqual(normalizeProjectStatus("Planning"), "Planned");
  assert.strictEqual(normalizeProjectStatus("Todo"), "Planned");
  assert.strictEqual(normalizeProjectStatus("Done"), "Completed");
  assert.strictEqual(normalizeProjectStatus("Paused"), "Paused");
  assert.strictEqual(normalizeProjectStatus("On Hold"), "Paused");
  assert.strictEqual(normalizeProjectStatus("Cancelled"), "Canceled");
  assert.strictEqual(normalizeProjectStatus("In Progress"), "In Progress");
});
