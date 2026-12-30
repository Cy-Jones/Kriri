/**
 * Single-threaded TinyASR + optional tinylid Web Worker.
 * Runs all WASM compilation, model loading, streaming decode, second pass, and
 * benchmark replay off the main thread. Zero network audio uploads.
 */

let asrExports = null;
let asrMem = null;
let vadBytes = null;
let paraBytes = null;
const loadedModels = new Map(); // file -> pointer
let activeModelPtr = 0;
let activeSessionPtr = 0;
let activeBeam = 1;
let sessionStartMs = 0;
let totalAudioSamples = 0;
let totalDecodeMs = 0;

let lidExports = null;
let lidMem = null;
let lidHandle = 0;
let lidLangs = [];

const textDecoder = new TextDecoder();
const textEncoder = new TextEncoder();

function readCString(memView, ptr) {
  if (!ptr) return "";
  const u8 = new Uint8Array(memView.buffer);
  let end = ptr;
  while (end < u8.length && u8[end] !== 0) end++;
  return textDecoder.decode(u8.subarray(ptr, end));
}

function allocBytes(ex, memView, bytes) {
  const ptr = ex.tinyasr_alloc(bytes.length);
  new Uint8Array(memView.buffer).set(bytes, ptr);
  return [ptr, bytes.length];
}

function allocCString(ex, memView, value) {
  return allocBytes(ex, memView, textEncoder.encode(`${value}\0`));
}

function freeSpan(ex, span) {
  if (span && span[0]) ex.tinyasr_dealloc(span[0], span[1]);
}

function withPcm(ex, memView, pcm, fn) {
  const ptr = ex.tinyasr_alloc(pcm.length * 4);
  new Float32Array(memView.buffer, ptr, pcm.length).set(pcm);
  try {
    return fn(ptr);
  } finally {
    ex.tinyasr_dealloc(ptr, pcm.length * 4);
  }
}

function parseEvents(rawJson) {
  if (!rawJson) return [];
  try {
    const parsed = JSON.parse(rawJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function instantiateWasm(wasmBuffer) {
  const now = () => performance.now() / 1000;
  const mod = new WebAssembly.Module(wasmBuffer);
  const instance = new WebAssembly.Instance(mod, { env: { now } });
  return { exports: instance.exports, memory: instance.exports.memory };
}

function loadRecognizerModel(file, buf) {
  if (loadedModels.has(file)) return { ptr: loadedModels.get(file), ms: 0, paraMs: 0 };
  const t0 = performance.now();
  const modelSpan = allocBytes(asrExports, asrMem, new Uint8Array(buf));
  const vadSpan = allocBytes(asrExports, asrMem, vadBytes);
  const errPtr = asrExports.tinyasr_alloc(256);
  new Uint8Array(asrMem.buffer)[errPtr] = 0;

  const ptr = asrExports.tinyasr_load(
    modelSpan[0],
    modelSpan[1],
    vadSpan[0],
    vadSpan[1],
    errPtr,
    256,
  );
  freeSpan(asrExports, modelSpan);
  freeSpan(asrExports, vadSpan);
  const errText = readCString(asrMem, errPtr);
  asrExports.tinyasr_dealloc(errPtr, 256);

  if (!ptr) {
    throw new Error(errText || `Failed to load model ${file}`);
  }

  let paraMs = 0;
  if (paraBytes && paraBytes.byteLength > 0) {
    const tp = performance.now();
    const paraSpan = allocBytes(asrExports, asrMem, paraBytes);
    const pErrPtr = asrExports.tinyasr_alloc(256);
    new Uint8Array(asrMem.buffer)[pErrPtr] = 0;
    const ok = asrExports.tinyasr_set_para(ptr, paraSpan[0], paraSpan[1], pErrPtr, 256);
    const pErr = readCString(asrMem, pErrPtr);
    freeSpan(asrExports, paraSpan);
    asrExports.tinyasr_dealloc(pErrPtr, 256);
    paraMs = performance.now() - tp;
    if (!ok && pErr) {
      self.postMessage({ type: "warn", text: `tinypar skipped: ${pErr}` });
    }
  }

  loadedModels.set(file, ptr);
  return { ptr, ms: performance.now() - t0, paraMs };
}

function createWithLang(make, lang) {
  const langSpan = allocCString(asrExports, asrMem, lang || "");
  const errPtr = asrExports.tinyasr_alloc(512);
  new Uint8Array(asrMem.buffer)[errPtr] = 0;
  const ptr = make(langSpan[0], errPtr, 512);
  const errText = readCString(asrMem, errPtr);
  freeSpan(asrExports, langSpan);
  asrExports.tinyasr_dealloc(errPtr, 512);
  if (!ptr) {
    throw new Error(errText || `Failed to initialize session for language "${lang}"`);
  }
  return ptr;
}

function finishActiveSession() {
  if (!activeSessionPtr) return [];
  const t0 = performance.now();
  const raw = readCString(asrMem, asrExports.tinyasr_session_finish(activeSessionPtr));
  totalDecodeMs += performance.now() - t0;
  asrExports.tinyasr_session_free(activeSessionPtr);
  activeSessionPtr = 0;
  return parseEvents(raw);
}

self.onmessage = async (event) => {
  const msg = event.data;
  try {
    if (msg.type === "init") {
      const t0 = performance.now();
      vadBytes = new Uint8Array(msg.vad);
      paraBytes = msg.para ? new Uint8Array(msg.para) : null;
      const inst = instantiateWasm(msg.wasm);
      asrExports = inst.exports;
      asrMem = inst.memory;
      self.postMessage({
        type: "ready",
        wasmLoadMs: performance.now() - t0,
        wasmMemoryBytes: asrMem.buffer.byteLength,
      });
      return;
    }

    if (msg.type === "setPara") {
      paraBytes = msg.para ? new Uint8Array(msg.para) : null;
      for (const ptr of loadedModels.values()) {
        if (paraBytes && paraBytes.byteLength > 0) {
          const paraSpan = allocBytes(asrExports, asrMem, paraBytes);
          const pErrPtr = asrExports.tinyasr_alloc(256);
          new Uint8Array(asrMem.buffer)[pErrPtr] = 0;
          asrExports.tinyasr_set_para(ptr, paraSpan[0], paraSpan[1], pErrPtr, 256);
          freeSpan(asrExports, paraSpan);
          asrExports.tinyasr_dealloc(pErrPtr, 256);
        } else {
          asrExports.tinyasr_set_para(ptr, 0, 0, 0, 0);
        }
      }
      self.postMessage({ type: "paraUpdated", enabled: Boolean(paraBytes) });
      return;
    }

    if (msg.type === "loadModel") {
      const { ms, paraMs } = loadRecognizerModel(msg.file, msg.buf);
      self.postMessage({
        type: "loaded",
        file: msg.file,
        modelLoadMs: ms,
        paraLoadMs: paraMs,
        wasmMemoryBytes: asrMem.buffer.byteLength,
      });
      return;
    }

    if (msg.type === "start") {
      if (activeSessionPtr) {
        asrExports.tinyasr_session_free(activeSessionPtr);
        activeSessionPtr = 0;
      }
      activeModelPtr = loadedModels.get(msg.file) || 0;
      if (!activeModelPtr) throw new Error(`Model ${msg.file} is not loaded.`);
      activeBeam = msg.beam === 4 ? 0 : 1;
      activeSessionPtr = createWithLang(
        (langPtr, errPtr, errLen) =>
          asrExports.tinyasr_session_new(
            activeModelPtr,
            langPtr,
            asrExports.tinyasr_clock(),
            activeBeam,
            0,
            errPtr,
            errLen,
          ),
        msg.lang,
      );
      sessionStartMs = performance.now();
      totalAudioSamples = 0;
      totalDecodeMs = 0;
      self.postMessage({ type: "started", lang: msg.lang, file: msg.file });
      return;
    }

    if (msg.type === "audio") {
      if (!activeSessionPtr) return;
      const pcm = msg.x;
      totalAudioSamples += pcm.length;
      const t0 = performance.now();
      const raw = withPcm(asrExports, asrMem, pcm, (p) =>
        readCString(asrMem, asrExports.tinyasr_session_push(activeSessionPtr, p, pcm.length)),
      );
      totalDecodeMs += performance.now() - t0;
      const events = parseEvents(raw);
      if (events.length > 0) {
        self.postMessage({
          type: "events",
          events,
          elapsedMs: performance.now() - sessionStartMs,
          wasmMemoryBytes: asrMem.buffer.byteLength,
        });
      }
      return;
    }

    if (msg.type === "replay") {
      if (activeSessionPtr) {
        asrExports.tinyasr_session_free(activeSessionPtr);
        activeSessionPtr = 0;
      }
      activeModelPtr = loadedModels.get(msg.file) || 0;
      if (!activeModelPtr) throw new Error(`Model ${msg.file} is not loaded.`);
      activeBeam = msg.beam === 4 ? 0 : 1;
      activeSessionPtr = createWithLang(
        (langPtr, errPtr, errLen) =>
          asrExports.tinyasr_session_new(
            activeModelPtr,
            langPtr,
            asrExports.tinyasr_clock(),
            activeBeam,
            0,
            errPtr,
            errLen,
          ),
        msg.lang,
      );
      const events = [];
      totalAudioSamples = 0;
      totalDecodeMs = 0;
      for (const chunk of msg.chunks || []) {
        totalAudioSamples += chunk.length;
        const t0 = performance.now();
        const raw = withPcm(asrExports, asrMem, chunk, (p) =>
          readCString(asrMem, asrExports.tinyasr_session_push(activeSessionPtr, p, chunk.length)),
        );
        totalDecodeMs += performance.now() - t0;
        events.push(...parseEvents(raw));
      }
      if (msg.finish) {
        events.push(...finishActiveSession());
      }
      self.postMessage({
        type: "events",
        reset: true,
        events,
        wasmMemoryBytes: asrMem.buffer.byteLength,
      });
      return;
    }

    if (msg.type === "stop") {
      const events = finishActiveSession();
      const audioDurationSec = totalAudioSamples / 16000;
      const decodeTimeSec = totalDecodeMs / 1000;
      self.postMessage({
        type: "stopped",
        events,
        audioDurationSec,
        decodeTimeSec,
        rtf: audioDurationSec > 0 ? decodeTimeSec / audioDurationSec : 0,
        wasmMemoryBytes: asrMem.buffer.byteLength,
      });
      return;
    }

    if (msg.type === "benchmarkFile") {
      const modelPtr = loadedModels.get(msg.file);
      if (!modelPtr) throw new Error(`Model ${msg.file} is not loaded.`);
      const pcm = msg.x;
      const beam = msg.beam === 4 ? 0 : 1;
      const totalSec = pcm.length / 16000;
      const t0 = performance.now();
      const fileHandle = createWithLang(
        (langPtr, errPtr, errLen) =>
          asrExports.tinyasr_file_new(modelPtr, langPtr, beam, errPtr, errLen),
        msg.lang,
      );
      const words = [];
      const drain = () => {
        for (;;) {
          const ptr = asrExports.tinyasr_file_next(fileHandle);
          if (!ptr) break;
          const chunkWords = parseEvents(readCString(asrMem, ptr));
          words.push(...chunkWords);
        }
      };
      for (let off = 0; off < pcm.length; off += 80000) {
        const sub = pcm.subarray(off, Math.min(off + 80000, pcm.length));
        withPcm(asrExports, asrMem, sub, (p) =>
          asrExports.tinyasr_file_push(fileHandle, p, sub.length),
        );
        drain();
      }
      asrExports.tinyasr_file_finish(fileHandle);
      drain();
      const detected = readCString(asrMem, asrExports.tinyasr_file_lang(fileHandle));
      asrExports.tinyasr_file_free(fileHandle);
      const decodeTimeSec = (performance.now() - t0) / 1000;
      self.postMessage({
        type: "benchmarkDone",
        beam: msg.beam === 4 ? 4 : 1,
        audioDurationSec: totalSec,
        decodeTimeSec,
        rtf: totalSec > 0 ? decodeTimeSec / totalSec : 0,
        lang: detected,
        words,
        wasmMemoryBytes: asrMem.buffer.byteLength,
      });
      return;
    }

    if (msg.type === "initLid") {
      const t0 = performance.now();
      const inst = instantiateWasm(msg.wasm);
      lidExports = inst.exports;
      lidMem = inst.memory;
      const bytes = new Uint8Array(msg.model);
      const p = lidExports.tinylid_alloc(bytes.length);
      new Uint8Array(lidMem.buffer).set(bytes, p);
      lidHandle = lidExports.tinylid_load(p, bytes.length);
      lidExports.tinylid_dealloc(p, bytes.length);
      if (!lidHandle) throw new Error("Failed to load tinylid model.");
      const count = lidExports.tinylid_num_languages(lidHandle);
      lidLangs = [];
      for (let i = 0; i < count; i++) {
        lidLangs.push(readCString(lidMem, lidExports.tinylid_language(lidHandle, i)));
      }
      self.postMessage({
        type: "lidReady",
        langs: lidLangs,
        lidLoadMs: performance.now() - t0,
        lidMemoryBytes: lidMem.buffer.byteLength,
      });
      return;
    }

    if (msg.type === "predictLid") {
      if (!lidHandle || !lidExports) return;
      const pcm = msg.x;
      const a = lidExports.tinylid_alloc(pcm.length * 4);
      const o = lidExports.tinylid_alloc(lidLangs.length * 4);
      new Float32Array(lidMem.buffer, a, pcm.length).set(pcm);
      const rc = lidExports.tinylid_predict(lidHandle, a, pcm.length, 16000, 0, o);
      const probs = rc === 0 ? Array.from(new Float32Array(lidMem.buffer, o, lidLangs.length)) : null;
      lidExports.tinylid_dealloc(a, pcm.length * 4);
      lidExports.tinylid_dealloc(o, lidLangs.length * 4);

      if (probs) {
        const ranked = lidLangs
          .map((lang, i) => ({ lang, prob: probs[i] }))
          .sort((x, y) => y.prob - x.prob)
          .slice(0, 5);
        self.postMessage({ type: "lidResult", id: msg.id, speechSec: msg.speechSec, ranked });
      }
      return;
    }

    if (msg.type === "dispose") {
      if (activeSessionPtr && asrExports) {
        asrExports.tinyasr_session_free(activeSessionPtr);
        activeSessionPtr = 0;
      }
      if (asrExports) {
        for (const ptr of loadedModels.values()) asrExports.tinyasr_free(ptr);
        loadedModels.clear();
      }
      if (lidHandle && lidExports?.tinylid_free) {
        lidExports.tinylid_free(lidHandle);
        lidHandle = 0;
      }
    }
  } catch (err) {
    self.postMessage({ type: "error", text: String(err?.message || err) });
  }
};
