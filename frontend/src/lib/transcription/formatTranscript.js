/**
 * Word-list formatter & safe composer draft merge helpers for TinyASR.
 * Handles `join: true` tokens (e.g. Khmer syllables, `tinypar` `\n` / `\n\n`)
 * without mutating or auto-sending existing `@mention` / `/command` tokens.
 */

export function formatTinyAsrWords(words) {
  if (!Array.isArray(words) || words.length === 0) return "";
  let out = "";
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w || typeof w.text !== "string") continue;
    if (w.text === "\n" || w.text === "\n\n") {
      out += w.text;
      continue;
    }
    const needsSpace =
      out.length > 0 &&
      !out.endsWith("\n") &&
      !out.endsWith(" ") &&
      !w.join;
    out += (needsSpace ? " " : "") + w.text;
  }
  return out.trim();
}

/**
 * Merges a dictated transcript into an existing prompt draft at the end,
 * preserving any typed text, `@mentions`, or `/commands` already in `baseDraft`.
 */
export function mergeTranscriptIntoDraft(baseDraft, transcript) {
  const base = String(baseDraft || "");
  const dictated = String(transcript || "").trim();
  if (!dictated) return base;
  if (!base.trim()) return dictated;
  const separator = /[\s\n]$/.test(base) ? "" : " ";
  return `${base}${separator}${dictated}`;
}

/**
 * Extracts speech frames (30 ms windows above noise floor + 12 dB, min -55 dBFS)
 * so tinylid hears speech instead of room noise or silence.
 */
export function extractSpeechFrames(chunks) {
  if (!Array.isArray(chunks) || chunks.length === 0) {
    return { pcm: new Float32Array(0), speechSec: 0 };
  }
  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const full = new Float32Array(totalLen);
  let off = 0;
  for (const c of chunks) {
    full.set(c, off);
    off += c.length;
  }

  const win = 480; // 30 ms @ 16 kHz
  const frames = Math.floor(full.length / win);
  if (frames === 0) return { pcm: full, speechSec: full.length / 16000 };

  const rmsDb = new Float32Array(frames);
  let minDb = 0;
  for (let i = 0; i < frames; i++) {
    let sum = 0;
    const base = i * win;
    for (let j = 0; j < win; j++) sum += full[base + j] * full[base + j];
    const db = 10 * Math.log10(sum / win + 1e-12);
    rmsDb[i] = db;
    if (db < minDb) minDb = db;
  }
  const sorted = Array.from(rmsDb).sort((a, b) => a - b);
  const noiseFloor = sorted[Math.floor(sorted.length * 0.15)] ?? -60;
  const threshold = Math.max(-55, noiseFloor + 12);

  const keep = new Uint8Array(frames);
  const pad = 7; // ~210 ms padding
  for (let i = 0; i < frames; i++) {
    if (rmsDb[i] >= threshold) {
      for (let p = Math.max(0, i - pad); p <= Math.min(frames - 1, i + pad); p++) {
        keep[p] = 1;
      }
    }
  }

  let keptFrames = 0;
  for (let i = 0; i < frames; i++) keptFrames += keep[i];
  const out = new Float32Array(keptFrames * win);
  let write = 0;
  for (let i = 0; i < frames; i++) {
    if (keep[i]) {
      out.set(full.subarray(i * win, (i + 1) * win), write);
      write += win;
    }
  }
  return { pcm: out, speechSec: out.length / 16000 };
}
