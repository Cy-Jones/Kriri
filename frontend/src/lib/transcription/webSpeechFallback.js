/**
 * Feature detection + browser Web Speech API fallback adapter.
 * Used only when WASM/SIMD128 is unsupported or TinyASR fails to load.
 */

// Standard minimal WebAssembly module using v128.const (SIMD128 probe)
const SIMD128_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8,
  0, 65, 0, 253, 15, 253, 98, 11,
]);

export function supportsWasmSimd() {
  if (typeof WebAssembly !== "object" || typeof WebAssembly.validate !== "function") {
    return false;
  }
  try {
    return WebAssembly.validate(SIMD128_PROBE);
  } catch {
    return false;
  }
}

export function getWebSpeechConstructor(win = typeof window !== "undefined" ? window : null) {
  if (!win) return null;
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function detectTranscriptionCapability({
  forceMode = "auto", // "auto" | "webspeech" | "none"
  win = typeof window !== "undefined" ? window : null,
} = {}) {
  if (forceMode === "none") return "none";
  const hasWebSpeech = Boolean(getWebSpeechConstructor(win));
  if (forceMode === "webspeech") {
    return hasWebSpeech ? "webspeech" : "none";
  }

  const hasAudioPipeline = Boolean(
    win &&
      typeof win.Worker === "function" &&
      (win.AudioContext || win.webkitAudioContext) &&
      win.navigator?.mediaDevices?.getUserMedia,
  );
  if (hasAudioPipeline && supportsWasmSimd()) {
    return "tinyasr";
  }
  if (hasWebSpeech) return "webspeech";
  return "none";
}

export function createWebSpeechSession({
  lang = "en",
  onPartial,
  onFinal,
  onError,
  onEnd,
} = {}) {
  const Ctor = getWebSpeechConstructor();
  if (!Ctor) {
    throw new Error("Web Speech API is not supported in this browser.");
  }

  const rec = new Ctor();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = lang || "en-US";

  let finalized = "";
  let latestPartial = "";
  let ended = false;

  rec.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const text = res?.[0]?.transcript || "";
      if (res.isFinal) {
        finalized = `${finalized}${finalized && !finalized.endsWith(" ") ? " " : ""}${text.trim()}`.trim();
      } else {
        interim += text;
      }
    }
    latestPartial = interim.trim();
    onPartial?.(finalized, latestPartial);
  };

  rec.onerror = (event) => {
    onError?.(event?.error || "Web Speech recognition error");
  };

  rec.onend = () => {
    if (ended) return;
    ended = true;
    const combined = `${finalized}${finalized && latestPartial ? " " : ""}${latestPartial}`.trim();
    onFinal?.(combined);
    onEnd?.();
  };

  rec.start();

  return {
    stop() {
      try {
        rec.stop();
      } catch {
        // Ignore already-stopped recognition instance
      }
    },
    abort() {
      ended = true;
      try {
        rec.abort();
      } catch {
        // Ignore already-aborted instance
      }
    },
  };
}
