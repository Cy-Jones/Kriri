import { describe, it, beforeEach } from "node:test";
import assert from "node:assert";
import { api, setClerkTokenGetter, clearUserSessionData, clearApiCache } from "../src/lib/api.js";
import {
  getCachedWorkspaceMembers,
  getCachedWorkspaceRole,
  setCachedWorkspaceRole,
  resolveWorkspaceUserRole,
  ROLE_DEFINITIONS,
  WORKSPACE_ROLE_ORDER,
  canUserManageProjects,
  canUserManageIssues,
  canUserComment,
  canUserManageMilestones,
  canUserDeleteProjects,
  canUserViewAnalytics,
  canUserViewTeam,
  canUserUseAIReadOnly,
  canUserUseAIWrite,
  canUserViewWorkspaceSettings,
  canUserManageWorkspaceSettings,
} from "../src/lib/workspacePermissions.js";

const store = new Map();
globalThis.window = {
  location: { pathname: "/" },
  localStorage: {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
    get length() {
      return store.size;
    },
    key: (i) => Array.from(store.keys())[i] || null,
  },
};
globalThis.localStorage = globalThis.window.localStorage;

describe("Workspace Permissions & StrictMode Request Recovery", () => {
  beforeEach(() => {
    store.clear();
    clearUserSessionData();
    clearApiCache();
  });

  it("resolves workspace role case-insensitively with Clerk membership fallback", () => {
    assert.strictEqual(
      resolveWorkspaceUserRole({ organization: null }),
      "Owner",
    );

    const org = { id: "org_123" };
    const members = [
      { id: 1, clerk_user_id: "usr_a", email: "Cyrus@Kriri.app", role: "Owner" },
      { id: 2, clerk_user_id: "usr_b", email: "viewer@kriri.app", role: "Viewer" },
    ];

    assert.strictEqual(
      resolveWorkspaceUserRole({
        members,
        organization: org,
        user: { primaryEmailAddress: { emailAddress: "cyrus@kriri.app" } },
      }),
      "Owner",
    );

    assert.strictEqual(
      resolveWorkspaceUserRole({
        members,
        organization: org,
        user: { id: "usr_b", primaryEmailAddress: { emailAddress: "other@x.com" } },
      }),
      "Viewer",
    );

    assert.strictEqual(
      resolveWorkspaceUserRole({
        members: [],
        organization: org,
        user: { id: "usr_new" },
        membership: { role: "org:admin" },
      }),
      "Owner",
    );
  });

  it("permits project management except for Viewer and Guest roles", () => {
    assert.strictEqual(canUserManageProjects("Owner"), true);
    assert.strictEqual(canUserManageProjects("Admin"), true);
    assert.strictEqual(canUserManageProjects("Project Manager"), true);
    assert.strictEqual(canUserManageProjects("Team Lead"), true);
    assert.strictEqual(canUserManageProjects("Member"), true);
    assert.strictEqual(canUserManageProjects(null), true);
    assert.strictEqual(canUserManageProjects("Viewer"), false);
    assert.strictEqual(canUserManageProjects("viewer"), false);
    assert.strictEqual(canUserManageProjects("Guest"), false);
  });

  it("hydrates cached workspace members synchronously from api cache and localStorage", () => {
    setClerkTokenGetter(() => Promise.resolve("mock-token"), "usr_1:org_sync");
    const sample = [{ id: 10, email: "a@kriri.app", role: "Member" }];

    api.setCached("/workspaces/org_sync/members", sample);
    assert.deepStrictEqual(getCachedWorkspaceMembers("org_sync"), sample);

    clearApiCache();
    store.set("kriri:cache:members:org_ls", JSON.stringify(sample));
    assert.deepStrictEqual(getCachedWorkspaceMembers("org_ls"), sample);
  });

  it("recovers cleanly when StrictMode aborts an in-flight api.get immediately before remount", async () => {
    setClerkTokenGetter(() => Promise.resolve("mock-token"), "usr_1:org_abort");

    let callIndex = 0;
    globalThis.fetch = async (_url, opts) => {
      callIndex++;
      const current = callIndex;
      await new Promise((r) => setTimeout(r, 15));
      if (opts?.signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      return {
        ok: true,
        status: 200,
        json: async () => [{ id: current, email: "cyrus@kriri.app", role: "Owner" }],
      };
    };

    const c1 = new AbortController();
    const p1 = api.get("/workspaces/org_abort/members", { signal: c1.signal });
    // Simulate StrictMode cleanup aborting mount 1 synchronously before remount 2
    c1.abort();

    const c2 = new AbortController();
    const p2 = api.get("/workspaces/org_abort/members", { signal: c2.signal });

    await assert.rejects(p1, { name: "AbortError" });
    const data = await p2;
    assert.ok(Array.isArray(data));
    assert.strictEqual(data[0].role, "Owner");
  });

  it("prioritizes authoritative server workspace role over Clerk org:member fallback", () => {
    const org = { id: "org_rbac_1" };

    // Bug prevention: Clerk membership says org:member while DB says Viewer or Guest
    assert.strictEqual(
      resolveWorkspaceUserRole({
        workspace: { id: 10, clerk_org_id: "org_rbac_1", role: "Viewer" },
        members: [],
        organization: org,
        user: { id: "usr_viewer" },
        membership: { role: "org:member" },
      }),
      "Viewer",
    );

    assert.strictEqual(
      resolveWorkspaceUserRole({
        workspace: { id: 10, clerk_org_id: "org_rbac_1", role: "guest" },
        members: [],
        organization: org,
        user: { id: "usr_guest" },
        membership: { role: "org:member" },
      }),
      "Guest",
    );
  });

  it("enforces complete Viewer vs Guest capability matrix and explicit role definitions", () => {
    for (const roleName of WORKSPACE_ROLE_ORDER) {
      const def = ROLE_DEFINITIONS[roleName];
      assert.ok(def?.label, `Missing label for ${roleName}`);
      assert.ok(def?.shortDescription, `Missing shortDescription for ${roleName}`);
      assert.ok(def?.summary, `Missing summary for ${roleName}`);
      assert.ok(def?.scope, `Missing scope for ${roleName}`);
      assert.ok(Array.isArray(def?.can) && def.can.length > 0, `Missing can list for ${roleName}`);
    }

    assert.ok(ROLE_DEFINITIONS.Viewer.cannot.length >= 4);
    assert.ok(ROLE_DEFINITIONS.Guest.cannot.length >= 4);

    // Viewer: workspace-wide read-only (Analytics + Team + AI Read-Only allowed; mutations blocked)
    assert.strictEqual(canUserManageIssues("Viewer"), false);
    assert.strictEqual(canUserComment("Viewer"), false);
    assert.strictEqual(canUserManageMilestones("Viewer"), false);
    assert.strictEqual(canUserDeleteProjects("Viewer"), false);
    assert.strictEqual(canUserViewAnalytics("Viewer"), true);
    assert.strictEqual(canUserViewTeam("Viewer"), true);
    assert.strictEqual(canUserUseAIReadOnly("Viewer"), true);
    assert.strictEqual(canUserUseAIWrite("Viewer"), false);
    assert.strictEqual(canUserViewWorkspaceSettings("Viewer"), true);
    assert.strictEqual(canUserManageWorkspaceSettings("Viewer"), false);

    // Guest: scoped read-only + blocked from Analytics, Team, AI, and Workspace settings
    assert.strictEqual(canUserManageIssues("Guest"), false);
    assert.strictEqual(canUserComment("Guest"), false);
    assert.strictEqual(canUserManageMilestones("Guest"), false);
    assert.strictEqual(canUserDeleteProjects("Guest"), false);
    assert.strictEqual(canUserViewAnalytics("Guest"), false);
    assert.strictEqual(canUserViewTeam("Guest"), false);
    assert.strictEqual(canUserUseAIReadOnly("Guest"), false);
    assert.strictEqual(canUserUseAIWrite("Guest"), false);
    assert.strictEqual(canUserViewWorkspaceSettings("Guest"), false);
    assert.strictEqual(canUserManageWorkspaceSettings("Guest"), false);

    // Member & PM & Admin comparisons
    assert.strictEqual(canUserManageIssues("Member"), true);
    assert.strictEqual(canUserComment("Member"), true);
    assert.strictEqual(canUserUseAIWrite("Member"), true);
    assert.strictEqual(canUserViewWorkspaceSettings("Member"), true);
    assert.strictEqual(canUserManageMilestones("Member"), false);
    assert.strictEqual(canUserManageMilestones("Project Manager"), true);
    assert.strictEqual(canUserDeleteProjects("Project Manager"), true);
    assert.strictEqual(canUserManageWorkspaceSettings("Project Manager"), false);
    assert.strictEqual(canUserViewWorkspaceSettings("Admin"), true);
    assert.strictEqual(canUserManageWorkspaceSettings("Admin"), true);
  });

  it("caches and reads scoped workspace roles synchronously across reloads", () => {
    setCachedWorkspaceRole("org_cache_role", "usr_1", "Viewer");
    assert.strictEqual(getCachedWorkspaceRole("org_cache_role", "usr_1"), "Viewer");

    api.setCached("/workspaces/current", { clerk_org_id: "org_cache_role", role: "Guest" });
    assert.strictEqual(getCachedWorkspaceRole("org_cache_role", "usr_1"), "Guest");
  });
});
