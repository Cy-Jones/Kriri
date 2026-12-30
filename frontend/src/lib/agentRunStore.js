/**
 * Per-conversation store for in-flight Kriri Agent chat requests.
 * Each `(scopeKey, convId | "new")` slot is isolated so:
 * - Switching to another chat or starting a new chat never shows another chat's thinking state or reply.
 * - Navigating away from `/agent` and returning keeps the real `startedAt` timer running and surfaces
 *   the finished reply seamlessly when ready.
 */

const activeRuns = new Map();
const listeners = new Set();

function makeRunKey(scopeKey, convId) {
  const cid =
    convId !== null && convId !== undefined && convId !== "" && convId !== "null" && convId !== "undefined"
      ? String(convId)
      : "new";
  return `${scopeKey}::${cid}`;
}

function notify() {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function subscribeAgentRuns(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getActiveAgentRun(scopeKey, convId = null) {
  if (!scopeKey) return null;
  return activeRuns.get(makeRunKey(scopeKey, convId)) || null;
}

export function getPendingAgentRunForScope(scopeKey) {
  if (!scopeKey) return null;
  const prefix = `${scopeKey}::`;
  for (const [key, run] of activeRuns.entries()) {
    if (key.startsWith(prefix) && run?.status === "pending") {
      return run;
    }
  }
  return null;
}

export function startAgentRun({
  scopeKey,
  convId = null,
  pendingUserMsg = null,
  convStorageKey = null,
  msgStorageKey = null,
  runPromise,
}) {
  const initialConvId =
    convId !== null && convId !== undefined && convId !== "" && convId !== "null" && convId !== "undefined"
      ? String(convId)
      : null;
  const runKey = makeRunKey(scopeKey, initialConvId);

  const run = {
    id: `run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    runKey,
    scopeKey,
    convId: initialConvId,
    isNewConv: !initialConvId,
    pendingUserMsg,
    status: "pending",
    startedAt: Date.now(),
    result: null,
    error: null,
  };
  activeRuns.set(runKey, run);
  notify();

  runPromise
    .then((res) => {
      run.status = "completed";
      run.result = res;
      const resolvedConvId = res?.conversation_id ? String(res.conversation_id) : run.convId;
      run.resolvedConvId = resolvedConvId;

      if (typeof window !== "undefined" && resolvedConvId) {
        try {
          const activeStoredConv = convStorageKey ? localStorage.getItem(convStorageKey) : null;
          // Only update cached active conversation/messages when the user hasn't switched to a different chat
          const isTargetActive = run.isNewConv
            ? !activeStoredConv || activeStoredConv === "null" || activeStoredConv === "undefined"
            : String(activeStoredConv) === String(resolvedConvId);

          if (isTargetActive && convStorageKey) {
            localStorage.setItem(convStorageKey, resolvedConvId);
          }

          if (isTargetActive && msgStorageKey) {
            let meta = res?.message?.metadata;
            if (typeof meta === "string") {
              try {
                meta = JSON.parse(meta);
              } catch {}
            }
            const assistantMsg = {
              id: res?.message?.id || `ai-${Date.now()}`,
              role: "assistant",
              content: res?.message?.content || "Action completed successfully.",
              card: meta?.card || null,
              createdProject: meta?.createdProject || null,
              createdTask: meta?.createdTask || null,
              requiresProject: meta?.requiresProject || false,
            };
            const raw = run.isNewConv ? null : localStorage.getItem(msgStorageKey);
            const existing = raw ? JSON.parse(raw) : [];
            const base = Array.isArray(existing) ? existing : [];
            const withUser =
              run.pendingUserMsg &&
              !base.some((m) => String(m?.id) === String(run.pendingUserMsg.id))
                ? [...base, run.pendingUserMsg]
                : [...base];
            if (!withUser.some((m) => String(m?.id) === String(assistantMsg.id))) {
              withUser.push(assistantMsg);
            }
            localStorage.setItem(msgStorageKey, JSON.stringify(withUser));
          }
        } catch {}
      }

      window.dispatchEvent(new CustomEvent("kriri-agent-conversations-changed"));
      notify();
      // Keep completed snapshot long enough for a returning tab/route to consume it
      setTimeout(() => {
        if (activeRuns.get(runKey)?.id === run.id && run.status !== "pending") {
          activeRuns.delete(runKey);
        }
      }, 120000);
    })
    .catch((err) => {
      run.status = "error";
      run.error = err?.message || "Failed to reach AI engine.";
      notify();
      setTimeout(() => {
        if (activeRuns.get(runKey)?.id === run.id && run.status !== "pending") {
          activeRuns.delete(runKey);
        }
      }, 120000);
    });

  return run;
}

export function clearAgentRun(scopeKey, convId = null, runId = null) {
  const runKey = makeRunKey(scopeKey, convId);
  const existing = activeRuns.get(runKey);
  if (!existing) return;
  if (runId && existing.id !== runId) return;
  activeRuns.delete(runKey);
  notify();
}

export function clearAllAgentRuns() {
  if (activeRuns.size === 0) return;
  activeRuns.clear();
  notify();
}
