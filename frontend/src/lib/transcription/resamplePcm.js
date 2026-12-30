/**
 * Pure 16 kHz mono resampler + 640-sample (40 ms) chunk framer shared between
 * the AudioWorkletProcessor and Node unit tests.
 */

export const TARGET_SAMPLE_RATE = 16000;
export const CHUNK_SAMPLES = 640; // 40 ms @ 16 kHz

export function createResamplerState(sourceSampleRate, targetSampleRate = TARGET_SAMPLE_RATE) {
  return {
    ratio: sourceSampleRate / targetSampleRate,
    phase: 0,
    prevRaw: 0,
    prevFiltered: 0,
    outBuffer: [],
  };
}

/**
 * Downsamples one block of mono Float32 PCM using 3-tap box anti-aliasing when
 * downsampling by >= 2x plus linear interpolation (matching TinyASR's reference
 * AudioWorklet). Returns `{ chunks: Float32Array[], rms: number }`.
 */
export function processPcmBlock(state, input) {
  if (!input || input.length === 0) {
    return { chunks: [], rms: 0 };
  }

  const ratio = state.ratio;
  const n = input.length;
  const filtered = new Float32Array(n);
  let sumSq = 0;

  for (let j = 0; j < n; j++) {
    const sample = input[j];
    sumSq += sample * sample;
    const a = j > 0 ? input[j - 1] : state.prevRaw;
    const b = sample;
    const d = j + 1 < n ? input[j + 1] : sample;
    filtered[j] = ratio >= 2 ? (a + b + d) / 3 : b;
  }

  let t = state.phase;
  while (t < n - 1) {
    const k = Math.floor(t);
    const frac = t - k;
    const a = k < 0 ? state.prevFiltered : filtered[k];
    state.outBuffer.push(a + (filtered[k + 1] - a) * frac);
    t += ratio;
  }

  state.phase = t - n;
  state.prevRaw = input[n - 1];
  state.prevFiltered = filtered[n - 1];

  const chunks = [];
  while (state.outBuffer.length >= CHUNK_SAMPLES) {
    chunks.push(Float32Array.from(state.outBuffer.slice(0, CHUNK_SAMPLES)));
    state.outBuffer.splice(0, CHUNK_SAMPLES);
  }

  return {
    chunks,
    rms: Math.sqrt(sumSq / n),
  };
}
