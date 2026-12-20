/**
 * Socket.IO events emitted across a workspace that affect Analytics aggregates
 * (cycle time, effort, blockers, queue aging, milestones, and velocity).
 */
export const ANALYTICS_SOCKET_EVENTS = Object.freeze([
  "TASK_CREATED",
  "TASK_UPDATED",
  "TASK_DELETED",
  "TASK_DEPENDENCY_ADDED",
  "TASK_DEPENDENCY_REMOVED",
  "PROJECT_CREATED",
  "PROJECT_UPDATED",
  "PROJECT_DELETED",
  "MILESTONE_CREATED",
  "MILESTONE_UPDATED",
  "MILESTONE_DELETED",
]);

/**
 * Coalesces burst real-time mutations into a single silent refresh request.
 * Prevents N sequential SQL aggregation queries when multiple entities update together.
 */
export function createAnalyticsRefreshScheduler({ onRefresh, delayMs = 280 } = {}) {
  let timerId = null;

  const cancel = () => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const runRefresh = () => {
    cancel();
    if (typeof onRefresh === "function") {
      onRefresh();
    }
  };

  const schedule = () => {
    cancel();
    timerId = setTimeout(runRefresh, delayMs);
  };

  return {
    schedule,
    flushNow: runRefresh,
    cancel,
  };
}

/**
 * Attaches Socket.IO listeners (and optional tab-visibility wake-up sync)
 * for Analytics auto-refresh and returns a unified teardown function.
 */
export function subscribeAnalyticsRealtime({
  socket,
  onEvent,
  getLastFetchedAt,
  staleAfterMs = 5000,
  doc = typeof document !== "undefined" ? document : null,
} = {}) {
  const handleSocketChange = () => {
    if (typeof onEvent === "function") {
      onEvent();
    }
  };

  if (socket && typeof socket.on === "function") {
    for (const eventName of ANALYTICS_SOCKET_EVENTS) {
      socket.on(eventName, handleSocketChange);
    }
  }

  const handleVisibilityChange = () => {
    if (!doc || doc.visibilityState !== "visible") return;
    const lastFetched = typeof getLastFetchedAt === "function" ? getLastFetchedAt() : 0;
    if (!lastFetched || Date.now() - lastFetched >= staleAfterMs) {
      handleSocketChange();
    }
  };

  if (doc && typeof doc.addEventListener === "function") {
    doc.addEventListener("visibilitychange", handleVisibilityChange);
  }

  return () => {
    if (socket && typeof socket.off === "function") {
      for (const eventName of ANALYTICS_SOCKET_EVENTS) {
        socket.off(eventName, handleSocketChange);
      }
    }
    if (doc && typeof doc.removeEventListener === "function") {
      doc.removeEventListener("visibilitychange", handleVisibilityChange);
    }
  };
}
