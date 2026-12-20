import { describe, it } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import {
  ANALYTICS_SOCKET_EVENTS,
  createAnalyticsRefreshScheduler,
  subscribeAnalyticsRealtime,
} from "../src/lib/analyticsRealtime.js";
import { api, invalidateApiCacheEntries, setClerkTokenGetter, clearApiCache } from "../src/lib/api.js";
import { dataStore } from "../src/lib/dataStore.js";

function createFakeSocket() {
  const listeners = new Map();
  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
    },
    off(event, fn) {
      listeners.get(event)?.delete(fn);
    },
    emitServer(event, payload) {
      for (const fn of listeners.get(event) || []) {
        fn(payload);
      }
    },
    listenerCount(event) {
      return listeners.get(event)?.size || 0;
    },
  };
}

describe("Analytics Real-Time Socket.IO Auto-Refresh", () => {
  it("coalesces burst socket updates into a single refresh and cancels cleanly", async () => {
    let refreshCount = 0;
    const scheduler = createAnalyticsRefreshScheduler({
      onRefresh: () => {
        refreshCount++;
      },
      delayMs: 25,
    });

    const socket = createFakeSocket();
    const cleanup = subscribeAnalyticsRealtime({
      socket,
      onEvent: scheduler.schedule,
      doc: null,
    });

    for (const eventName of ANALYTICS_SOCKET_EVENTS) {
      assert.strictEqual(socket.listenerCount(eventName), 1, `Expected listener for ${eventName}`);
      socket.emitServer(eventName, { id: 1 });
    }

    // Immediate count must still be 0 before debounce elapses
    assert.strictEqual(refreshCount, 0);
    await new Promise((r) => setTimeout(r, 45));
    assert.strictEqual(refreshCount, 1, "11 burst events should coalesce into 1 refresh");

    // Scheduling then cancelling should not trigger another refresh
    socket.emitServer("TASK_UPDATED", { id: 2 });
    cleanup();
    scheduler.cancel();
    await new Promise((r) => setTimeout(r, 45));
    assert.strictEqual(refreshCount, 1);

    for (const eventName of ANALYTICS_SOCKET_EVENTS) {
      assert.strictEqual(socket.listenerCount(eventName), 0, `Listener leaked for ${eventName}`);
    }
  });

  it("refreshes when browser tab returns visible after stale threshold", () => {
    let triggers = 0;
    const listeners = new Map();
    const fakeDoc = {
      visibilityState: "hidden",
      addEventListener(name, fn) {
        listeners.set(name, fn);
      },
      removeEventListener(name, fn) {
        if (listeners.get(name) === fn) listeners.delete(name);
      },
    };

    const cleanup = subscribeAnalyticsRealtime({
      socket: createFakeSocket(),
      onEvent: () => {
        triggers++;
      },
      getLastFetchedAt: () => Date.now() - 10_000,
      staleAfterMs: 5000,
      doc: fakeDoc,
    });

    // Still hidden -> no trigger
    listeners.get("visibilitychange")?.();
    assert.strictEqual(triggers, 0);

    // Becomes visible while stale -> triggers
    fakeDoc.visibilityState = "visible";
    listeners.get("visibilitychange")?.();
    assert.strictEqual(triggers, 1);

    cleanup();
    assert.strictEqual(listeners.size, 0);
  });

  it("evicts cached analytics on real-time DataStore socket mutations without aborting", () => {
    setClerkTokenGetter(() => Promise.resolve("mock-token"), "u1:w1");
    clearApiCache();
    api.setCached("/workspaces/current/analytics", { stats: { totalIssues: 5 } });
    assert.ok(api.getCached("/workspaces/current/analytics"));

    dataStore.handleTaskUpdated({ id: 42, status: "Done" });
    assert.strictEqual(
      api.getCached("/workspaces/current/analytics"),
      null,
      "Socket task update must invalidate cached /workspaces/current/analytics",
    );

    invalidateApiCacheEntries("/workspaces/current/summary");
  });

  it("Analytics.jsx wires useSocket and subscribeAnalyticsRealtime", () => {
    const file = fs.readFileSync(path.resolve("src/pages/Analytics.jsx"), "utf8");
    assert.ok(file.includes("useSocket"), "Analytics.jsx must consume SocketContext via useSocket");
    assert.ok(
      file.includes("subscribeAnalyticsRealtime"),
      "Analytics.jsx must subscribe to real-time workspace socket events",
    );
  });
});
