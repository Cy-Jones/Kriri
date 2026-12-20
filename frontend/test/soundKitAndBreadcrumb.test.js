import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { MATERIALS } from "../src/lib/sounds/engine.js";
import { closeSound as closeVoice } from "../src/lib/sounds/close.js";
import { copySound as copyVoice } from "../src/lib/sounds/copy.js";
import { deleteSound as deleteVoice } from "../src/lib/sounds/delete.js";
import { dropSound as dropVoice } from "../src/lib/sounds/drop.js";
import { errorSound as errorVoice } from "../src/lib/sounds/error.js";
import { navigateSound as navigateVoice } from "../src/lib/sounds/navigate.js";
import { notifySound as notifyVoice } from "../src/lib/sounds/notify.js";
import { openSound as openVoice } from "../src/lib/sounds/open.js";
import { pressSound as pressVoice } from "../src/lib/sounds/press.js";
import { selectSound as selectVoice } from "../src/lib/sounds/select.js";
import { successSound as successVoice } from "../src/lib/sounds/success.js";
import { tapSound as tapVoice } from "../src/lib/sounds/tap.js";
import { tickSound as tickVoice } from "../src/lib/sounds/tick.js";
import {
  toggleOffSound as toggleOffVoice,
  toggleOnSound as toggleOnVoice,
} from "../src/lib/sounds/toggle.js";
import { typeSound as typeVoice } from "../src/lib/sounds/type.js";
import { warningSound as warningVoice } from "../src/lib/sounds/warning.js";
import {
  isSoundAudioAllowed,
  persistSoundEnabled,
  readStoredSoundEnabled,
  syncSoundSettingsFromStorage,
} from "../src/lib/audio-context.js";

const FRONTEND_SRC = path.resolve("src");

test("@beui/sound-kit voices and materials are complete", () => {
  const voices = [
    closeVoice,
    copyVoice,
    deleteVoice,
    dropVoice,
    errorVoice,
    navigateVoice,
    notifyVoice,
    openVoice,
    pressVoice,
    selectVoice,
    successVoice,
    tapVoice,
    tickVoice,
    toggleOffVoice,
    toggleOnVoice,
    typeVoice,
    warningVoice,
  ];

  assert.strictEqual(voices.length, 17);
  for (const voice of voices) {
    assert.ok(typeof voice.name === "string" && voice.name.length > 0);
    assert.ok(typeof voice.duration === "number" && voice.duration > 0);
    assert.strictEqual(typeof voice.play, "function");
    assert.strictEqual(typeof voice.render, "function");
  }

  assert.deepStrictEqual(Object.keys(MATERIALS).sort(), [
    "bell",
    "glass",
    "mallet",
    "metal",
    "plastic",
    "wood",
  ]);
});

test("KRIRI sound gate follows kriri-sound-effects toggle state and dispatches event", () => {
  const store = new Map();
  const dispatched = [];
  const prevWindow = globalThis.window;
  const prevCustomEvent = globalThis.CustomEvent;

  globalThis.CustomEvent = class MockCustomEvent {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
    dispatchEvent: (ev) => dispatched.push(ev),
  };

  try {
    assert.strictEqual(readStoredSoundEnabled(), true);
    assert.strictEqual(isSoundAudioAllowed(), true);

    persistSoundEnabled(false);
    assert.strictEqual(store.get("kriri-sound-effects"), "false");
    assert.strictEqual(readStoredSoundEnabled(), false);
    assert.strictEqual(isSoundAudioAllowed(), false);

    persistSoundEnabled(true);
    syncSoundSettingsFromStorage();
    assert.strictEqual(store.get("kriri-sound-effects"), "true");
    assert.strictEqual(readStoredSoundEnabled(), true);
    assert.strictEqual(isSoundAudioAllowed(), true);

    assert.strictEqual(dispatched.length, 2);
    assert.strictEqual(dispatched[0].type, "kriri-sound-settings-changed");
    assert.deepStrictEqual(dispatched[0].detail, { enabled: false });
    assert.deepStrictEqual(dispatched[1].detail, { enabled: true });
  } finally {
    globalThis.window = prevWindow;
    globalThis.CustomEvent = prevCustomEvent;
  }
});

test("Animated Breadcrumb component and all app adoption sites are wired cleanly", () => {
  const breadcrumbSrc = fs.readFileSync(
    path.join(FRONTEND_SRC, "registry/components/breadcrumb/breadcrumb.jsx"),
    "utf8",
  );
  for (const sym of [
    "Breadcrumb",
    "BreadcrumbList",
    "BreadcrumbItem",
    "BreadcrumbLink",
    "BreadcrumbPage",
    "BreadcrumbSeparator",
    "BreadcrumbEllipsis",
  ]) {
    assert.ok(
      breadcrumbSrc.includes(`function ${sym}`),
      `breadcrumb.jsx must export ${sym}`,
    );
  }

  const adoptionFiles = [
    "pages/ProjectDetails.jsx",
    "pages/TaskDetails.jsx",
    "components/TaskDetailsModal.jsx",
    "pages/Inbox.jsx",
    "components/CreateProjectModal.jsx",
  ];

  for (const rel of adoptionFiles) {
    const src = fs.readFileSync(path.join(FRONTEND_SRC, rel), "utf8");
    assert.ok(
      src.includes("@/registry/components/breadcrumb/breadcrumb"),
      `${rel} must import Animated Breadcrumb`,
    );
    assert.ok(
      src.includes("<Breadcrumb") && src.includes("<BreadcrumbList"),
      `${rel} must render Breadcrumb and BreadcrumbList`,
    );
  }
});
