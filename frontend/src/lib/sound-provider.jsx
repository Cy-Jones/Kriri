"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  readStoredSoundEnabled,
  registerSoundSettings,
  retainAudioContext,
} from "@/lib/audio-context";

const SoundContext = createContext({
  enabled: true,
  volume: 1,
  depth: 0,
});

/**
 * App-wide sound settings provider from @beui/sound-kit.
 * Nested providers override ancestor settings cleanly.
 */
export function SoundProvider({ enabled = true, volume = 1, children }) {
  const depth = useContext(SoundContext).depth + 1;
  const value = useMemo(() => ({ enabled, volume, depth }), [enabled, volume, depth]);

  const entry = useRef({ depth, enabled, volume });
  const registration = useRef(null);

  useEffect(() => {
    registration.current = registerSoundSettings(entry.current);
    return () => {
      registration.current?.release();
      registration.current = null;
    };
  }, []);

  useEffect(() => {
    Object.assign(entry.current, { depth, enabled, volume });
    registration.current?.update();
  }, [depth, enabled, volume]);

  return <SoundContext.Provider value={value}>{children}</SoundContext.Provider>;
}

/**
 * Root KRIRI provider that keeps @beui/sound-kit synchronized with the Settings
 * "Sound effects" toggle (`kriri-sound-effects`).
 */
export function KririSoundProvider({ children, volume = 1 }) {
  const [enabled, setEnabled] = useState(readStoredSoundEnabled);

  useEffect(() => {
    const sync = () => setEnabled(readStoredSoundEnabled());
    window.addEventListener("kriri-sound-settings-changed", sync);
    window.addEventListener("kriri-preferences-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("kriri-sound-settings-changed", sync);
      window.removeEventListener("kriri-preferences-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <SoundProvider enabled={enabled} volume={volume}>
      {children}
    </SoundProvider>
  );
}

export function useSoundSettings() {
  return useContext(SoundContext);
}

/**
 * Stable playback hook for a @beui/sound-kit voice that respects SoundProvider
 * mute state and keeps the shared AudioContext ready while active.
 */
export function useSound(sound, { enabled = true, volume = 1 } = {}) {
  const settings = useSoundSettings();
  const on = enabled && settings.enabled && settings.volume > 0 && volume > 0;
  const latest = useRef({ on, volume, sound });

  useLayoutEffect(() => {
    latest.current = { on, volume, sound };
  });

  useEffect(() => {
    if (!on) return;
    return retainAudioContext();
  }, [on]);

  return useCallback((options) => {
    const current = latest.current;
    if (!current.on || !current.sound) return;
    current.sound.play({ ...options, volume: (options?.volume ?? 1) * current.volume });
  }, []);
}
