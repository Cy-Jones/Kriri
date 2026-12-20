import {
  closeSound,
  copySound,
  deleteSound,
  dropSound,
  errorSound,
  navigateSound,
  notifySound,
  openSound,
  pressSound,
  selectSound,
  successSound,
  tapSound,
  tickSound,
  toggleOffSound,
  toggleOnSound,
  typeSound,
  warningSound,
} from "./sounds";
import {
  getAudioContext,
  persistSoundEnabled,
  readStoredSoundEnabled,
  syncSoundSettingsFromStorage,
} from "./audio-context";

export {
  KririSoundProvider,
  SoundProvider,
  useSound,
  useSoundSettings,
} from "./sound-provider";
export * from "./sounds";

// Warm up AudioContext on first direct user interaction anywhere in the window,
// then self-remove to avoid closure retention.
if (typeof window !== "undefined") {
  const unlockAudio = () => {
    if (readStoredSoundEnabled()) {
      syncSoundSettingsFromStorage(true);
      getAudioContext();
    }
    window.removeEventListener("pointerdown", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
  };
  window.addEventListener("pointerdown", unlockAudio, { passive: true, once: true });
  window.addEventListener("keydown", unlockAudio, { passive: true, once: true });
}

const SOUND_VOICE_MAP = {
  toggle: toggleOnSound,
  toggleon: toggleOnSound,
  toggle_on: toggleOnSound,
  toggleoff: toggleOffSound,
  toggle_off: toggleOffSound,
  chime: notifySound,
  notify: notifySound,
  bell: notifySound,
  success: successSound,
  delete: deleteSound,
  trash: deleteSound,
  cancel: closeSound,
  close: closeSound,
  open: openSound,
  copy: copySound,
  drop: dropSound,
  error: errorSound,
  warning: warningSound,
  navigate: navigateSound,
  pop: pressSound,
  press: pressSound,
  select: selectSound,
  tap: tapSound,
  tick: tickSound,
  type: typeSound,
};

/**
 * Play any KRIRI or @beui/sound-kit UI sound by name, respecting the Settings
 * "Sound effects" preference (`kriri-sound-effects`) and active <SoundProvider>.
 */
export function playUiSound(type = "chime", options) {
  if (typeof window === "undefined") return;
  if (!readStoredSoundEnabled()) return;

  const key = String(type || "chime").toLowerCase();
  const voice = SOUND_VOICE_MAP[key] || notifySound;
  voice.play(options);
}

/**
 * Update persisted KRIRI sound effects preference (`kriri-sound-effects`),
 * synchronize live <SoundProvider> instances, and optionally play an enable chime.
 */
export function setSoundEffectsEnabled(nextEnabled, { chimeOnEnable = false } = {}) {
  const enabled = Boolean(nextEnabled);
  persistSoundEnabled(enabled);
  if (enabled && chimeOnEnable) {
    playUiSound("toggleOn");
    setTimeout(() => {
      if (readStoredSoundEnabled()) {
        playUiSound("success", { volume: 0.65 });
      }
    }, 90);
  }
}
