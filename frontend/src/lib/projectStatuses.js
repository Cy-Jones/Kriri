export const TASK_STATUS_OPTIONS = [
  { value: "Backlog", number: 1 },
  { value: "Todo", number: 2 },
  { value: "In Progress", number: 3 },
  { value: "In Review", number: 4 },
  { value: "Done", number: 5 },
  { value: "Canceled", number: 6 },
];

export const PROJECT_STATUS_OPTIONS = [
  { value: "Backlog", number: 1 },
  { value: "Planned", number: 2 },
  { value: "In Progress", number: 3 },
  { value: "In Review", number: 4 },
  { value: "Paused", number: 5 },
  { value: "Completed", number: 6 },
  { value: "Canceled", number: 7 },
];

export const PROJECT_STATUS_VALUES = PROJECT_STATUS_OPTIONS.map((o) => o.value);

/**
 * Normalize legacy or task-style project statuses into KRIRI's canonical project status labels.
 */
export function normalizeProjectStatus(status) {
  const norm = (status || "").toLowerCase().trim();
  if (!norm) return "Planned";
  if (norm === "backlog") return "Backlog";
  if (norm === "planned" || norm === "planning" || norm === "todo" || norm === "to do") return "Planned";
  if (norm === "in progress" || norm === "in-progress" || norm === "active") return "In Progress";
  if (norm === "in review" || norm === "review") return "In Review";
  if (norm === "paused" || norm === "on hold") return "Paused";
  if (norm === "completed" || norm === "done") return "Completed";
  if (norm === "canceled" || norm === "cancelled") return "Canceled";
  return status;
}
