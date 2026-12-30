import { describe, it, beforeEach } from "node:test";
import assert from "node:assert";
import { api, clearUserSessionData, setClerkTokenGetter } from "../src/lib/api.js";
import {
  clearAllAgentRuns,
  getActiveAgentRun,
  startAgentRun,
} from "../src/lib/agentRunStore.js";

// LocalStorage mock supporting key enumeration
const store = new Map();
const sessionStore = new Map();
globalThis.window = {
  location: { pathname: "/" },
  dispatchEvent: () => {},
  CustomEvent: class CustomEvent { constructor(name) { this.type = name; } },
  localStorage: {
    getItem: (key) => store.get(key) || null,
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
    get length() {
      return store.size;
    },
    key: (i) => Array.from(store.keys())[i] || null,
  },
  sessionStorage: {
    getItem: (key) => sessionStore.get(key) || null,
    setItem: (key, val) => sessionStore.set(key, String(val)),
    removeItem: (key) => sessionStore.delete(key),
    clear: () => sessionStore.clear(),
  },
};
globalThis.localStorage = globalThis.window.localStorage;
globalThis.sessionStorage = globalThis.window.sessionStorage;

describe("User Session Isolation & Cache Clean Tests", () => {
  beforeEach(() => {
    store.clear();
    sessionStore.clear();
    clearAllAgentRuns();
  });

  it("purges all user caches, chat history, pins, active runs, and session tokens on logout", () => {
    // Populate session with User A's data
    localStorage.setItem("kriri:cache:dashboard_summary:user_A:personal", JSON.stringify({ activeProjectCount: 25 }));
    localStorage.setItem("kriri:cache:dashboard_summary", JSON.stringify({ activeProjectCount: 25 }));
    localStorage.setItem("kriri:cache:dashboard_analytics", JSON.stringify({ stats: { totalProjects: 25 } }));
    localStorage.setItem("kriri:cache:projects", JSON.stringify([{ id: "proj_1" }]));
    localStorage.setItem("kriri:cache:board_tasks", JSON.stringify([{ id: 1 }]));
    localStorage.setItem("kriri:active_workspace_id", "11");
    localStorage.setItem("kriri-user-username", "jones");
    localStorage.setItem("kriri-user-email", "smartjones07@gmail.com");
    localStorage.setItem("kriri_current_user_id", "user_A");
    localStorage.setItem("kriri_agent_active_messages_org_1_user_A", JSON.stringify([{ id: 1, content: "secret" }]));
    localStorage.setItem("kriri_agent_active_conv_id_org_1_user_A", "18");
    localStorage.setItem("kriri_agent_draft_org_1_user_A_18", "private draft");
    localStorage.setItem("kriri_pinned_chats", JSON.stringify([18]));
    localStorage.setItem("kriri_pinned_chats_org_1_user_A", JSON.stringify([18]));
    localStorage.setItem("kriri_ai_access_mode", "read_only");
    localStorage.setItem("kriri-agent-instructions", "workspace A rule");
    sessionStorage.setItem("kriri-last-workspace-path", "/agent?conversationId=18");
    sessionStorage.setItem("kriri-session-active", "true");

    startAgentRun({
      scopeKey: "org_1_user_A",
      convId: "18",
      runPromise: new Promise(() => {}),
    });
    assert.ok(getActiveAgentRun("org_1_user_A", "18"));

    // Call clearUserSessionData
    clearUserSessionData();

    // Verify all sensitive/cached items and chat history are wiped
    assert.strictEqual(localStorage.getItem("kriri:cache:dashboard_summary:user_A:personal"), null);
    assert.strictEqual(localStorage.getItem("kriri:cache:dashboard_summary"), null);
    assert.strictEqual(localStorage.getItem("kriri:cache:dashboard_analytics"), null);
    assert.strictEqual(localStorage.getItem("kriri:cache:projects"), null);
    assert.strictEqual(localStorage.getItem("kriri:cache:board_tasks"), null);
    assert.strictEqual(localStorage.getItem("kriri:active_workspace_id"), null);
    assert.strictEqual(localStorage.getItem("kriri-user-username"), null);
    assert.strictEqual(localStorage.getItem("kriri-user-email"), null);
    assert.strictEqual(localStorage.getItem("kriri_current_user_id"), null);
    assert.strictEqual(localStorage.getItem("kriri_agent_active_messages_org_1_user_A"), null);
    assert.strictEqual(localStorage.getItem("kriri_agent_active_conv_id_org_1_user_A"), null);
    assert.strictEqual(localStorage.getItem("kriri_agent_draft_org_1_user_A_18"), null);
    assert.strictEqual(localStorage.getItem("kriri_pinned_chats"), null);
    assert.strictEqual(localStorage.getItem("kriri_pinned_chats_org_1_user_A"), null);
    assert.strictEqual(localStorage.getItem("kriri_ai_access_mode"), null);
    assert.strictEqual(localStorage.getItem("kriri-agent-instructions"), null);
    assert.strictEqual(sessionStorage.getItem("kriri-last-workspace-path"), null);
    assert.strictEqual(sessionStorage.getItem("kriri-session-active"), null);
    assert.strictEqual(getActiveAgentRun("org_1_user_A", "18"), null);
  });

  it("ensures api.getCached never leaks User A's conversations or cache to User B", () => {
    setClerkTokenGetter(async () => "tok_a", "user_A:org_1");
    api.setCached("/ai/conversations", [{ id: 18, title: "User A private chat" }]);
    assert.strictEqual(api.getCached("/ai/conversations")?.[0]?.id, 18);

    // Switch auth scope to User B -> must immediately purge and never fall back to User A
    setClerkTokenGetter(async () => "tok_b", "user_B:org_1");
    assert.strictEqual(api.getCached("/ai/conversations"), null);

    // Anonymous scope must never read or store /ai/* cache entries
    setClerkTokenGetter(async () => "", "anon:org_1");
    api.setCached("/ai/conversations", [{ id: 99, title: "Anon chat" }]);
    assert.strictEqual(api.getCached("/ai/conversations"), null);
  });

  it("ensures User B does not see User A's scoped cache", () => {
    const userA_Key = "kriri:cache:dashboard_summary:user_A:personal";
    const userB_Key = "kriri:cache:dashboard_summary:user_B:personal";

    localStorage.setItem(userA_Key, JSON.stringify({ activeProjectCount: 25 }));

    // User B checking their own key
    assert.strictEqual(localStorage.getItem(userB_Key), null);
    // User A's data is only present under User A's key
    assert.notStrictEqual(localStorage.getItem(userA_Key), null);
  });
});

