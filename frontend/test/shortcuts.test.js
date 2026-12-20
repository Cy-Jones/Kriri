import { describe, it, beforeEach } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const store = new Map();
globalThis.window = {
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
  CustomEvent: class CustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  },
};
globalThis.CustomEvent = globalThis.window.CustomEvent;
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, val) => store.set(key, String(val)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear(),
};

const {
  DEFAULT_SHORTCUTS,
  getCustomShortcuts,
  saveCustomShortcut,
  resetCustomShortcuts,
} = await import("../src/lib/shortcutsConfig.js");

describe("Keyboard Shortcuts Config & Regression Suite", () => {
  beforeEach(() => {
    store.clear();
  });

  it("returns default shortcuts when nothing is saved", () => {
    assert.deepStrictEqual(getCustomShortcuts(), DEFAULT_SHORTCUTS);
  });

  it("preserves explicit null cleared shortcuts instead of falling back to defaults", () => {
    saveCustomShortcut("openCommandMenu", null);
    const updated = getCustomShortcuts();
    assert.strictEqual(updated.openCommandMenu, null);
    assert.strictEqual(updated.createIssue, DEFAULT_SHORTCUTS.createIssue);
    assert.strictEqual(updated.toggleSidebar, DEFAULT_SHORTCUTS.toggleSidebar);
  });

  it("saves custom rebindings and resets back to defaults", () => {
    saveCustomShortcut("openCommandMenu", "alt+k");
    assert.strictEqual(getCustomShortcuts().openCommandMenu, "alt+k");
    resetCustomShortcuts();
    assert.deepStrictEqual(getCustomShortcuts(), DEFAULT_SHORTCUTS);
  });

  it("CommandPalette uses BoardUI command-palette with shortcut={false} and no self-canceling Cmd+K listener", () => {
    const src = fs.readFileSync(
      path.join(rootDir, "src/components/CommandPalette.jsx"),
      "utf8",
    );
    assert.ok(src.includes("@/components/base/command-palette/command-palette"), "CommandPalette imports BoardUI command-palette");
    assert.ok(src.includes("shortcut={false}"), "CommandPalette disables duplicate internal shortcut listener");
    assert.ok(src.includes("toggle-command-palette"), "CommandPalette handles toggle-command-palette");
    assert.ok(!src.includes('e.key.toLowerCase() === "k"'), "CommandPalette must not self-toggle Cmd+K alongside useGlobalShortcuts");
  });

  it("ArcCommandPalette does not intercept Cmd+K from document before toggle closes it", () => {
    const src = fs.readFileSync(
      path.join(rootDir, "src/registry/components/command-palette/command-palette.jsx"),
      "utf8",
    );
    assert.ok(!src.includes("focusShortcut"));
  });

  it("useGlobalShortcuts wires mod+/ help shortcut, overlay guard, and skips hijacking page-owned 'f' and 'c'", () => {
    const src = fs.readFileSync(
      path.join(rootDir, "src/hooks/useGlobalShortcuts.js"),
      "utf8",
    );
    assert.ok(src.includes("isBlockingOverlayOpen"));
    assert.ok(src.includes('e.code === "Slash"'));
    assert.ok(src.includes("/^\\/(inbox|tasks|issues|projects)\\/?$/"));
    assert.ok(src.includes("/^\\/projects\\/?$/"));
  });

  it("WorkspaceGlobalShortcuts is wired into both AppLayout and Settings", () => {
    const appLayoutSrc = fs.readFileSync(path.join(rootDir, "src/layouts/AppLayout.jsx"), "utf8");
    const settingsSrc = fs.readFileSync(path.join(rootDir, "src/pages/Settings.jsx"), "utf8");
    assert.ok(appLayoutSrc.includes("<WorkspaceGlobalShortcuts"));
    assert.ok(settingsSrc.includes("<WorkspaceGlobalShortcuts"));
  });

  it("useListShortcuts is not restricted solely to /tasks and checks overlay state", () => {
    const src = fs.readFileSync(
      path.join(rootDir, "src/hooks/useListShortcuts.js"),
      "utf8",
    );
    assert.ok(!src.includes('window.location.pathname !== "/tasks"'));
    assert.ok(src.includes("isBlockingOverlayOpen"));
  });

  it("wires G+S for quick Preferences modal and G+K for Workspace settings with RBAC", () => {
    const globalShortcutsSrc = fs.readFileSync(
      path.join(rootDir, "src/hooks/useGlobalShortcuts.js"),
      "utf8",
    );
    const wrapperSrc = fs.readFileSync(
      path.join(rootDir, "src/components/WorkspaceGlobalShortcuts.jsx"),
      "utf8",
    );
    const cmdSrc = fs.readFileSync(
      path.join(rootDir, "src/components/CommandPalette.jsx"),
      "utf8",
    );
    const appLayoutSrc = fs.readFileSync(
      path.join(rootDir, "src/layouts/AppLayout.jsx"),
      "utf8",
    );
    const settingsModalSrc = fs.readFileSync(
      path.join(rootDir, "src/components/application/settings/settings-modal.tsx"),
      "utf8",
    );

    assert.ok(globalShortcutsSrc.includes("onOpenPreferences"));
    assert.ok(globalShortcutsSrc.includes('case "k":'));
    assert.ok(globalShortcutsSrc.includes("onOpenWorkspaceSettings"));
    assert.ok(wrapperSrc.includes("<SettingsModal"));
    assert.ok(wrapperSrc.includes("OPEN_PREFERENCES_EVENT"));
    assert.ok(cmdSrc.includes("nav-preferences"));
    assert.ok(cmdSrc.includes("nav-workspace-settings"));
    assert.ok(cmdSrc.includes("canViewWorkspaceSettings"));
    assert.ok(appLayoutSrc.includes("Preferences…"));
    assert.ok(appLayoutSrc.includes("Workspace settings"));
    assert.ok(!settingsModalSrc.includes("restoreAccent"));
    assert.ok(settingsModalSrc.includes("KririPreferencesGeneral"));
    assert.ok(settingsModalSrc.includes("KririPreferencesAppearance"));
    assert.ok(settingsModalSrc.includes("KririPreferencesNotifications"));
    assert.ok(settingsModalSrc.includes("KririPreferencesShortcuts"));
    assert.ok(settingsModalSrc.includes("KririPreferencesAccount"));
  });
});
