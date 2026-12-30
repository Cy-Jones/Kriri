// Shared Web Audio API context for @beui/sound-kit voices in KRIRI.
// Every synthesized sound routes through `audioOutput()` so the Settings
// "Sound effects" toggle (`kriri-sound-effects`) and <SoundProvider> control
// audio playback uniformly without extra network assets.

const SOUND_STORAGE_KEY = "kriri-sound-effects";
const SOUND_VOLUME_KEY = "kriri-sound-volume";

let context = null;
let master = null;
let users = 0;

/** Read persisted KRIRI sound volume (0–1) safely outside React. */
export function readStoredSoundVolume() {
  if (typeof window === "undefined") return 1;
  try {
    const raw = window.localStorage.getItem(SOUND_VOLUME_KEY);
    if (raw === null) return 1;
    const num = Number(raw);
    if (!Number.isFinite(num)) return 1;
    return Math.min(1, Math.max(0, num));
  } catch {
    return 1;
  }
}

/** Persist and immediately apply UI sound volume (0–1). */
export function persistSoundVolume(nextVolume) {
  const clamped = Math.min(1, Math.max(0, Number(nextVolume) || 0));
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SOUND_VOLUME_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(
      new CustomEvent("kriri-sound-settings-changed", {
        detail: { volume: clamped },
      }),
    );
  }
  volume = clamped;
  if (master) master.gain.value = allowed ? volume : 0;
}

/** Read persisted KRIRI sound effects preference safely outside React. */
export function readStoredSoundEnabled() {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(SOUND_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/**
 * Persist and broadcast sound effects setting changes so React providers,
 * settings toggles, and imperative `sound.play()` / `playUiSound()` stay synced.
 */
export function persistSoundEnabled(enabled) {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(SOUND_STORAGE_KEY, String(Boolean(enabled)));
    } catch {
      // ignore storage errors in restricted contexts
    }
    window.dispatchEvent(
      new CustomEvent("kriri-sound-settings-changed", {
        detail: { enabled: Boolean(enabled) },
      }),
    );
  }
  syncSoundSettingsFromStorage(Boolean(enabled));
}

const providers = new Set();
let allowed = readStoredSoundEnabled();
let volume = readStoredSoundVolume();

function applySettings() {
  let chosen;
  for (const entry of providers) {
    if (!chosen || entry.depth >= chosen.depth) chosen = entry;
  }
  allowed = chosen ? chosen.enabled : readStoredSoundEnabled();
  const storedVol = readStoredSoundVolume();
  volume = chosen && typeof chosen.volume === "number" && chosen.volume !== 1
    ? Math.min(1, Math.max(0, chosen.volume))
    : storedVol;
  if (master) master.gain.value = allowed ? volume : 0;
}

/**
 * Synchronize module-level audio gate immediately during imperative handlers
 * (e.g., before React state/effect commits after clicking a settings switch).
 */
export function syncSoundSettingsFromStorage(explicitEnabled) {
  const next =
    typeof explicitEnabled === "boolean" ? explicitEnabled : readStoredSoundEnabled();
  allowed = next;
  if (master) master.gain.value = allowed ? volume : 0;
}

export function isSoundAudioAllowed() {
  if (providers.size === 0) {
    allowed = readStoredSoundEnabled();
  }
  return allowed && volume > 0;
}

export function registerSoundSettings(entry) {
  providers.add(entry);
  applySettings();
  return {
    update: applySettings,
    release() {
      providers.delete(entry);
      applySettings();
    },
  };
}

export function retainAudioContext() {
  users++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    users--;
    if (users === 0 && context) {
      void context.close().catch(() => undefined);
      context = null;
      master = null;
    }
  };
}

export function getAudioContext() {
  if (!isSoundAudioAllowed()) return null;
  if (!context) {
    if (typeof window === "undefined") return null;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  if (context.state === "suspended") {
    void context.resume().catch(() => undefined);
  }
  return context;
}

export function audioOutput(ctx) {
  if (master?.context !== ctx) {
    master = ctx.createGain();
    master.gain.value = allowed ? volume : 0;
    master.connect(ctx.destination);
  }
  return master;
}

const gains = new WeakMap();

export function playerGain(ctx, key, level) {
  let byKey = gains.get(ctx);
  if (!byKey) {
    byKey = new Map();
    gains.set(ctx, byKey);
  }
  let gain = byKey.get(key);
  if (!gain) {
    gain = ctx.createGain();
    gain.gain.value = level;
    gain.connect(audioOutput(ctx));
    byKey.set(key, gain);
  }
  return gain;
}
