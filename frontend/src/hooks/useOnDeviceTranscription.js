import { useCallback, useEffect, useRef, useState } from "react";
import pcmWorkletUrl from "../lib/transcription/pcmWorklet.js?url";
import {
  DEFAULT_LANGUAGE,
  DEFAULT_PACK_FILE,
  TINYASR_AUX_FILES,
  TINYASR_WASM_FILES,
  TINYLID_MODEL_MAP,
  TINYLID_SCHEDULE,
  TINYLID_STOP_MIN_PROB,
  getModelUrl,
  getPackByFile,
  resolveLidLanguageCode,
} from "../lib/transcription/tinyasrCatalog.js";
import {
  clearTinyAsrCache,
  fetchWithCacheAndProgress,
  getTinyAsrCacheSummary,
  gunzipIfNeeded,
} from "../lib/transcription/tinyasrCache.js";
import {
  extractSpeechFrames,
  formatTinyAsrWords,
} from "../lib/transcription/formatTranscript.js";
import {
  createWebSpeechSession,
  detectTranscriptionCapability,
} from "../lib/transcription/webSpeechFallback.js";

function getJsHeapBytes() {
  try {
    return typeof performance !== "undefined" && performance.memory?.usedJSHeapSize
      ? performance.memory.usedJSHeapSize
      : null;
  } catch {
    return null;
  }
}

export function useOnDeviceTranscription({
  initialPack = DEFAULT_PACK_FILE,
  initialLang = DEFAULT_LANGUAGE,
  initialUseTinyPar = true,
  initialAutoDetect = false,
  forceMode = "auto", // QA override: "auto" | "webspeech" | "none"
} = {}) {
  const [capability, setCapability] = useState(() =>
    detectTranscriptionCapability({ forceMode }),
  );
  const [activeEngine, setActiveEngine] = useState(null); // "tinyasr" | "webspeech" | null
  const [status, setStatus] = useState("idle"); // idle | downloading | loading | listening | finalizing | error
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState(null);

  const [selectedPack, setSelectedPack] = useState(initialPack);
  const [selectedLang, setSelectedLang] = useState(initialLang);
  const [useTinyPar, setUseTinyPar] = useState(initialUseTinyPar);
  const [autoDetect, setAutoDetect] = useState(initialAutoDetect);
  const [detectedLang, setDetectedLang] = useState(null); // { lang, prob, ranked, switched }

  const [downloadProgress, setDownloadProgress] = useState(null); // { file, label, loadedBytes, totalBytes, fromCache }
  const [cacheInfo, setCacheInfo] = useState({ supported: true, entries: [], totalBytes: 0 });
  const [wasmVariant, setWasmVariant] = useState(null); // "relaxed-simd" | "simd128" | null

  const [committedWords, setCommittedWords] = useState([]);
  const [partialText, setPartialText] = useState("");
  const [finalText, setFinalText] = useState("");
  const [rmsLevel, setRmsLevel] = useState(0);
  const [hasLastRecording, setHasLastRecording] = useState(false);

  const [metrics, setMetrics] = useState({
    wasmVariant: null,
    wasmBytes: 0,
    modelBytesDownloaded: 0,
    auxBytesDownloaded: 0,
    fromCache: null,
    wasmLoadMs: null,
    modelLoadMs: null,
    paraLoadMs: null,
    lidLoadMs: null,
    timeToFirstPartialMs: null,
    audioDurationSec: null,
    decodeTimeSec: null,
    rtf: null,
    wasmMemoryBytes: null,
    jsHeapUsedBytes: null,
  });
  const [benchmarkResult, setBenchmarkResult] = useState(null);
  const [isBenchmarking, setIsBenchmarking] = useState(false);

  const workerRef = useRef(null);
  const workerReadyRef = useRef(false);
  const loadedModelsRef = useRef(new Set());
  const wasmBufferRef = useRef(null);
  const lidInitializedRef = useRef(false);
  const lidInitPromiseRef = useRef(null);
  const lidCheckIndexRef = useRef(0);
  const lidReqIdRef = useRef(0);
  const lidPendingRef = useRef(false);
  const pendingModelPromiseRef = useRef(null);

  const micStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const workletNodeRef = useRef(null);
  const webSpeechRef = useRef(null);
  const abortControllerRef = useRef(null);

  const recordedChunksRef = useRef([]);
  const committedWordsRef = useRef([]);
  const sessionStartRef = useRef(0);
  const gotFirstPartialRef = useRef(false);
  const sessionLangRef = useRef(initialLang);
  const sessionPackRef = useRef(initialPack);
  const autoDetectRef = useRef(initialAutoDetect);
  const useTinyParRef = useRef(initialUseTinyPar);
  const isListeningRef = useRef(false);
  const pendingStopResolveRef = useRef(null);
  const pendingBenchmarkResolveRef = useRef(null);
  const pendingInitResolveRef = useRef(null);
  const pendingLidReadyResolveRef = useRef(null);

  useEffect(() => {
    autoDetectRef.current = autoDetect;
  }, [autoDetect]);

  useEffect(() => {
    useTinyParRef.current = useTinyPar;
  }, [useTinyPar]);

  useEffect(() => {
    setCapability(detectTranscriptionCapability({ forceMode }));
  }, [forceMode]);

  const refreshCacheInfo = useCallback(async () => {
    const summary = await getTinyAsrCacheSummary();
    setCacheInfo(summary);
    return summary;
  }, []);

  useEffect(() => {
    refreshCacheInfo();
  }, [refreshCacheInfo]);

  const closeMic = useCallback(() => {
    if (workletNodeRef.current) {
      try {
        workletNodeRef.current.disconnect();
        workletNodeRef.current.port.onmessage = null;
      } catch {}
      workletNodeRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setRmsLevel(0);
  }, []);

  const disposeWorker = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (workerRef.current) {
      try {
        workerRef.current.postMessage({ type: "dispose" });
        workerRef.current.terminate();
      } catch {}
      workerRef.current = null;
    }
    workerReadyRef.current = false;
    loadedModelsRef.current.clear();
    lidInitializedRef.current = false;
    lidInitPromiseRef.current = null;
    wasmBufferRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      isListeningRef.current = false;
      closeMic();
      if (webSpeechRef.current) {
        webSpeechRef.current.abort();
        webSpeechRef.current = null;
      }
      disposeWorker();
    };
  }, [closeMic, disposeWorker]);

  const applyWorkerEvents = useCallback((events = [], reset = false) => {
    if (reset) {
      committedWordsRef.current = [];
      setCommittedWords([]);
      setPartialText("");
    }
    let nextCommitted = committedWordsRef.current;
    let committedChanged = reset;
    let nextOpen = null;
    let nextTail = null;

    for (const ev of events) {
      if (ev.type === "commit" && Array.isArray(ev.words)) {
        nextCommitted = [...nextCommitted, ...ev.words];
        committedChanged = true;
        nextOpen = [];
        nextTail = [];
      } else if (ev.type === "replace" && Array.isArray(ev.words)) {
        nextCommitted = [...ev.words];
        committedChanged = true;
        nextOpen = [];
        nextTail = [];
      } else if (ev.type === "partial") {
        nextOpen = Array.isArray(ev.open) ? ev.open : [];
        nextTail = Array.isArray(ev.tail) ? ev.tail : [];
      }
    }

    if (committedChanged) {
      committedWordsRef.current = nextCommitted;
      setCommittedWords(nextCommitted);
    }

    const combinedPartialWords = [...(nextOpen || []), ...(nextTail || [])];
    const openStr = formatTinyAsrWords(combinedPartialWords);
    const committedStr = formatTinyAsrWords(nextCommitted);

    if (nextOpen !== null || nextTail !== null) {
      if (!gotFirstPartialRef.current && (openStr || committedStr)) {
        gotFirstPartialRef.current = true;
        const ttfp = Math.max(0, performance.now() - sessionStartRef.current);
        setMetrics((prev) => ({
          ...prev,
          timeToFirstPartialMs: ttfp,
          jsHeapUsedBytes: getJsHeapBytes(),
        }));
      }
      setPartialText(openStr);
    }

    return committedStr;
  }, []);

  const ensureModelLoadedRef = useRef(null);

  const handleLidResult = useCallback(
    async ({ speechSec, ranked }) => {
      lidPendingRef.current = false;
      if (!Array.isArray(ranked) || ranked.length === 0) return;
      const top = ranked[0];
      if (!top || top.lang === "other") return;

      const schedule = TINYLID_SCHEDULE[Math.min(lidCheckIndexRef.current, TINYLID_SCHEDULE.length - 1)];
      const minProb = isListeningRef.current ? schedule[1] : TINYLID_STOP_MIN_PROB;
      const targetPack = TINYLID_MODEL_MAP[top.lang];
      const info = { lang: top.lang, prob: top.prob, ranked, targetPack, speechSec, switched: false };

      if (!targetPack || top.prob < minProb) {
        setDetectedLang(info);
        return;
      }

      const resolvedLang = resolveLidLanguageCode(targetPack, top.lang);
      if (targetPack === sessionPackRef.current && resolvedLang === sessionLangRef.current) {
        setDetectedLang(info);
        return;
      }

      // Only switch if auto-detect is still enabled (manual selection always overrides)
      if (!autoDetectRef.current) return;

      try {
        setDetectedLang({ ...info, switched: true, resolvedLang });
        sessionPackRef.current = targetPack;
        sessionLangRef.current = resolvedLang;
        setSelectedPack(targetPack);
        setSelectedLang(resolvedLang);
        if (ensureModelLoadedRef.current) {
          await ensureModelLoadedRef.current(targetPack);
        }
        workerRef.current?.postMessage({
          type: "replay",
          file: targetPack,
          lang: resolvedLang,
          beam: 1,
          chunks: recordedChunksRef.current.map((c) => c.slice()),
          finish: !isListeningRef.current,
        });
      } catch (err) {
        setStatusMessage(`Auto-detect switch failed: ${err?.message || err}`);
      }
    },
    [],
  );

  const ensureWorker = useCallback(async () => {
    if (workerRef.current && workerReadyRef.current) return workerRef.current;

    setStatus("downloading");
    setStatusMessage("Loading TinyASR WebAssembly runtime…");

    const ac = new AbortController();
    abortControllerRef.current = ac;

    // Select relaxed-simd if browser validates it, else standard simd128
    let selectedWasm = null;
    let selectedVariant = null;
    let wasmBytes = 0;
    let wasmFromCache = false;
    try {
      const res = await fetchWithCacheAndProgress(TINYASR_WASM_FILES.relaxed, {
        expectedBytes: 881201,
        signal: ac.signal,
        onProgress: (p) =>
          setDownloadProgress({ file: "tinyasr-relaxed.wasm", label: "WASM runtime (relaxed SIMD)", ...p }),
      });
      if (WebAssembly.validate(res.buffer)) {
        selectedWasm = res.buffer;
        selectedVariant = "relaxed-simd";
        wasmBytes = res.bytes;
        wasmFromCache = res.fromCache;
      }
    } catch {
      // Fall through to standard SIMD128 binary
    }

    if (!selectedWasm) {
      const res = await fetchWithCacheAndProgress(TINYASR_WASM_FILES.standard, {
        expectedBytes: 885977,
        signal: ac.signal,
        onProgress: (p) =>
          setDownloadProgress({ file: "tinyasr.wasm", label: "WASM runtime (SIMD128)", ...p }),
      });
      if (!WebAssembly.validate(res.buffer)) {
        throw new Error("Browser failed to validate TinyASR WebAssembly SIMD128 binary.");
      }
      selectedWasm = res.buffer;
      selectedVariant = "simd128";
      wasmBytes = res.bytes;
      wasmFromCache = res.fromCache;
    }

    setWasmVariant(selectedVariant);
    wasmBufferRef.current = selectedWasm.slice(0);

    // Fetch Silero VAD (required) and tinypar (optional, enabled by default)
    let auxBytes = 0;
    const vadRes = await fetchWithCacheAndProgress(getModelUrl(TINYASR_AUX_FILES.vad.file), {
      expectedBytes: TINYASR_AUX_FILES.vad.bytes,
      signal: ac.signal,
      onProgress: (p) =>
        setDownloadProgress({ file: TINYASR_AUX_FILES.vad.file, label: TINYASR_AUX_FILES.vad.label, ...p }),
    });
    if (!vadRes.fromCache) auxBytes += vadRes.bytes;
    const vadBuf = await gunzipIfNeeded(vadRes.buffer);

    let paraBuf = null;
    if (useTinyParRef.current) {
      try {
        const paraRes = await fetchWithCacheAndProgress(getModelUrl(TINYASR_AUX_FILES.para.file), {
          expectedBytes: TINYASR_AUX_FILES.para.bytes,
          signal: ac.signal,
          onProgress: (p) =>
            setDownloadProgress({ file: TINYASR_AUX_FILES.para.file, label: TINYASR_AUX_FILES.para.label, ...p }),
        });
        if (!paraRes.fromCache) auxBytes += paraRes.bytes;
        paraBuf = await gunzipIfNeeded(paraRes.buffer);
      } catch {
        paraBuf = null;
      }
    }

    setStatus("loading");
    setStatusMessage("Initializing WebAssembly worker…");

    const worker = new Worker(
      new URL("../lib/transcription/tinyasrWorker.js", import.meta.url),
      { type: "module" },
    );
    workerRef.current = worker;

    const readyPromise = new Promise((resolve, reject) => {
      pendingInitResolveRef.current = { resolve, reject };
    });

    worker.onmessage = (ev) => {
      const m = ev.data;
      if (m.type === "ready") {
        workerReadyRef.current = true;
        setMetrics((prev) => ({
          ...prev,
          wasmVariant: selectedVariant,
          wasmBytes,
          auxBytesDownloaded: auxBytes,
          fromCache: prev.fromCache === null ? wasmFromCache && vadRes.fromCache : prev.fromCache,
          wasmLoadMs: m.wasmLoadMs,
          wasmMemoryBytes: m.wasmMemoryBytes,
          jsHeapUsedBytes: getJsHeapBytes(),
        }));
        pendingInitResolveRef.current?.resolve(m);
        pendingInitResolveRef.current = null;
      } else if (m.type === "loaded") {
        loadedModelsRef.current.add(m.file);
        setMetrics((prev) => ({
          ...prev,
          modelLoadMs: m.modelLoadMs,
          paraLoadMs: m.paraLoadMs,
          wasmMemoryBytes: m.wasmMemoryBytes,
          jsHeapUsedBytes: getJsHeapBytes(),
        }));
        pendingModelPromiseRef.current?.resolve(m);
        pendingModelPromiseRef.current = null;
      } else if (m.type === "events") {
        applyWorkerEvents(m.events, Boolean(m.reset));
        if (m.wasmMemoryBytes) {
          setMetrics((prev) => ({ ...prev, wasmMemoryBytes: m.wasmMemoryBytes }));
        }
      } else if (m.type === "stopped") {
        const finalStr = applyWorkerEvents(m.events, false);
        setFinalText(finalStr);
        setPartialText("");
        setMetrics((prev) => ({
          ...prev,
          audioDurationSec: m.audioDurationSec,
          decodeTimeSec: m.decodeTimeSec,
          rtf: m.rtf,
          wasmMemoryBytes: m.wasmMemoryBytes,
          jsHeapUsedBytes: getJsHeapBytes(),
        }));
        pendingStopResolveRef.current?.(finalStr);
        pendingStopResolveRef.current = null;
      } else if (m.type === "benchmarkDone") {
        setMetrics((prev) => ({
          ...prev,
          wasmMemoryBytes: m.wasmMemoryBytes,
          jsHeapUsedBytes: getJsHeapBytes(),
        }));
        pendingBenchmarkResolveRef.current?.(m);
        pendingBenchmarkResolveRef.current = null;
      } else if (m.type === "lidReady") {
        lidInitializedRef.current = true;
        setMetrics((prev) => ({
          ...prev,
          lidLoadMs: m.lidLoadMs,
          jsHeapUsedBytes: getJsHeapBytes(),
        }));
        pendingLidReadyResolveRef.current?.resolve(m);
        pendingLidReadyResolveRef.current = null;
      } else if (m.type === "lidResult") {
        handleLidResult(m);
      } else if (m.type === "warn") {
        setStatusMessage(m.text);
      } else if (m.type === "error") {
        const err = new Error(m.text || "TinyASR worker error");
        setError(err.message);
        setStatus("error");
        pendingInitResolveRef.current?.reject(err);
        pendingInitResolveRef.current = null;
        pendingModelPromiseRef.current?.reject(err);
        pendingModelPromiseRef.current = null;
        pendingLidReadyResolveRef.current?.reject(err);
        pendingLidReadyResolveRef.current = null;
        pendingStopResolveRef.current?.("");
        pendingStopResolveRef.current = null;
        pendingBenchmarkResolveRef.current?.(null);
        pendingBenchmarkResolveRef.current = null;
      }
    };

    worker.onerror = (err) => {
      const msg = err?.message || "TinyASR worker crashed";
      setError(msg);
      setStatus("error");
      pendingInitResolveRef.current?.reject(new Error(msg));
      pendingInitResolveRef.current = null;
    };

    const transfers = [selectedWasm, vadBuf];
    if (paraBuf) transfers.push(paraBuf);
    worker.postMessage(
      { type: "init", wasm: selectedWasm, vad: vadBuf, para: paraBuf },
      transfers,
    );

    await readyPromise;
    await refreshCacheInfo();
    return worker;
  }, [applyWorkerEvents, handleLidResult, refreshCacheInfo]);

  const ensureModelLoaded = useCallback(
    async (packFile) => {
      await ensureWorker();
      if (loadedModelsRef.current.has(packFile)) {
        setDownloadProgress(null);
        return;
      }
      const pack = getPackByFile(packFile);
      setStatus("downloading");
      setStatusMessage(`Downloading ${pack.name} (~${pack.mb} MB)…`);

      const res = await fetchWithCacheAndProgress(getModelUrl(pack.file), {
        expectedBytes: Math.round(pack.mb * 1e6),
        signal: abortControllerRef.current?.signal,
        onProgress: (p) =>
          setDownloadProgress({ file: pack.file, label: pack.name, ...p }),
      });

      setStatus("loading");
      setStatusMessage(`Loading ${pack.name} into WASM memory…`);
      setMetrics((prev) => ({
        ...prev,
        modelBytesDownloaded: res.fromCache ? 0 : res.bytes,
        fromCache: res.fromCache,
      }));

      const rawBuf = await gunzipIfNeeded(res.buffer);
      const loadPromise = new Promise((resolve, reject) => {
        pendingModelPromiseRef.current = { resolve, reject };
      });
      workerRef.current.postMessage(
        { type: "loadModel", file: pack.file, buf: rawBuf },
        [rawBuf],
      );
      await loadPromise;
      setDownloadProgress(null);
      await refreshCacheInfo();
    },
    [ensureWorker, refreshCacheInfo],
  );

  useEffect(() => {
    ensureModelLoadedRef.current = ensureModelLoaded;
  }, [ensureModelLoaded]);

  const ensureLidLoaded = useCallback(async () => {
    if (lidInitializedRef.current) return;
    if (lidInitPromiseRef.current) return lidInitPromiseRef.current;

    lidInitPromiseRef.current = (async () => {
      await ensureWorker();
      if (!wasmBufferRef.current) return;
      const lidRes = await fetchWithCacheAndProgress(getModelUrl(TINYASR_AUX_FILES.lid.file), {
        expectedBytes: TINYASR_AUX_FILES.lid.bytes,
        signal: abortControllerRef.current?.signal,
        onProgress: (p) =>
          setDownloadProgress({
            file: TINYASR_AUX_FILES.lid.file,
            label: TINYASR_AUX_FILES.lid.label,
            ...p,
          }),
      });
      const lidBuf = await gunzipIfNeeded(lidRes.buffer);
      const ready = new Promise((resolve, reject) => {
        pendingLidReadyResolveRef.current = { resolve, reject };
      });
      const wasmCopy = wasmBufferRef.current.slice(0);
      workerRef.current.postMessage(
        { type: "initLid", wasm: wasmCopy, model: lidBuf },
        [wasmCopy, lidBuf],
      );
      await ready;
      setMetrics((prev) => ({
        ...prev,
        auxBytesDownloaded: prev.auxBytesDownloaded + (lidRes.fromCache ? 0 : lidRes.bytes),
      }));
      setDownloadProgress(null);
      await refreshCacheInfo();
    })();

    try {
      await lidInitPromiseRef.current;
    } finally {
      lidInitPromiseRef.current = null;
    }
  }, [ensureWorker, refreshCacheInfo]);

  const startWebSpeechFallback = useCallback(() => {
    setActiveEngine("webspeech");
    setError(null);
    setPartialText("");
    setFinalText("");
    setStatus("listening");
    setStatusMessage("Listening via browser Web Speech API fallback.");
    gotFirstPartialRef.current = false;
    sessionStartRef.current = performance.now();

    webSpeechRef.current = createWebSpeechSession({
      lang: selectedLang,
      onPartial: (committed, interim) => {
        if (!gotFirstPartialRef.current && (committed || interim)) {
          gotFirstPartialRef.current = true;
          setMetrics((prev) => ({
            ...prev,
            timeToFirstPartialMs: performance.now() - sessionStartRef.current,
          }));
        }
        setCommittedWords(committed ? [{ text: committed }] : []);
        setPartialText(interim);
      },
      onFinal: (combined) => {
        setFinalText(combined);
        setPartialText("");
        setStatus("idle");
        setStatusMessage("Stopped (Web Speech fallback).");
        webSpeechRef.current = null;
      },
      onError: (msg) => {
        setError(String(msg));
        setStatus("error");
      },
    });
  }, [selectedLang]);

  const start = useCallback(async () => {
    if (isListeningRef.current) return;
    setError(null);
    setPartialText("");
    setFinalText("");
    setCommittedWords([]);
    committedWordsRef.current = [];
    recordedChunksRef.current = [];
    setHasLastRecording(false);
    setDetectedLang(null);
    lidCheckIndexRef.current = 0;
    lidPendingRef.current = false;
    gotFirstPartialRef.current = false;

    const currentCap = detectTranscriptionCapability({ forceMode });
    setCapability(currentCap);

    if (currentCap === "none") {
      setError("Speech transcription is unavailable in this browser.");
      setStatus("error");
      return;
    }

    if (currentCap === "webspeech") {
      startWebSpeechFallback();
      return;
    }

    try {
      setActiveEngine("tinyasr");
      await ensureModelLoaded(selectedPack);
      if (autoDetectRef.current) {
        await ensureLidLoaded();
      }

      setStatus("loading");
      setStatusMessage("Requesting microphone access…");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      await ctx.audioWorklet.addModule(pcmWorkletUrl);

      const source = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, "kriri-pcm-16k");
      workletNodeRef.current = node;

      sessionPackRef.current = selectedPack;
      sessionLangRef.current = selectedLang;
      sessionStartRef.current = performance.now();
      isListeningRef.current = true;

      workerRef.current.postMessage({
        type: "start",
        file: selectedPack,
        lang: selectedLang,
        beam: 1,
      });

      node.port.onmessage = (ev) => {
        if (!isListeningRef.current) return;
        const { pcm, rms } = ev.data;
        setRmsLevel(Math.min(1, rms * 6));
        recordedChunksRef.current.push(pcm.slice());
        workerRef.current?.postMessage({ type: "audio", x: pcm }, [pcm.buffer]);

        if (autoDetectRef.current && lidInitializedRef.current && !lidPendingRef.current) {
          const schedule = TINYLID_SCHEDULE[lidCheckIndexRef.current];
          if (schedule) {
            const totalSamples = recordedChunksRef.current.reduce((a, c) => a + c.length, 0);
            if (totalSamples >= schedule[0] * 16000) {
              const { pcm: speechPcm, speechSec } = extractSpeechFrames(recordedChunksRef.current);
              if (speechSec >= schedule[0] && speechPcm.length > 0) {
                lidPendingRef.current = true;
                lidCheckIndexRef.current += 1;
                const reqId = ++lidReqIdRef.current;
                workerRef.current?.postMessage(
                  { type: "predictLid", id: reqId, x: speechPcm, speechSec },
                  [speechPcm.buffer],
                );
              }
            }
          }
        }
      };

      source.connect(node);
      if (ctx.state === "suspended") await ctx.resume();

      setStatus("listening");
      setStatusMessage("Listening on this device…");
    } catch (err) {
      closeMic();
      isListeningRef.current = false;
      const msg = err?.message || String(err);
      // Graceful fallback to Web Speech API only when TinyASR/WASM failed (not mic permission denial)
      const isPermissionDenied =
        err?.name === "NotAllowedError" || /permission|denied/i.test(msg);
      if (!isPermissionDenied && detectTranscriptionCapability({ forceMode: "webspeech" }) === "webspeech") {
        setStatusMessage(`TinyASR unavailable (${msg}). Falling back to Web Speech API.`);
        startWebSpeechFallback();
        return;
      }
      setError(msg);
      setStatus("error");
    }
  }, [closeMic, ensureLidLoaded, ensureModelLoaded, forceMode, selectedLang, selectedPack, startWebSpeechFallback]);

  const stop = useCallback(async () => {
    if (activeEngine === "webspeech" && webSpeechRef.current) {
      webSpeechRef.current.stop();
      return "";
    }
    if (!isListeningRef.current && !workerRef.current) return finalText;
    isListeningRef.current = false;
    closeMic();

    if (recordedChunksRef.current.length > 0) {
      setHasLastRecording(true);
    }

    setStatus("finalizing");
    setStatusMessage("Running final accuracy pass on device…");

    const stopPromise = new Promise((resolve) => {
      pendingStopResolveRef.current = resolve;
    });
    workerRef.current?.postMessage({ type: "stop" });
    const finalized = await stopPromise;

    setStatus("idle");
    setStatusMessage("Finalized on device.");
    return finalized;
  }, [activeEngine, closeMic, finalText]);

  const runReplayBenchmark = useCallback(
    async (beam = 1) => {
      if (recordedChunksRef.current.length === 0 || isBenchmarking) return null;
      setIsBenchmarking(true);
      try {
        await ensureModelLoaded(sessionPackRef.current);
        const totalLen = recordedChunksRef.current.reduce((a, c) => a + c.length, 0);
        const flat = new Float32Array(totalLen);
        let off = 0;
        for (const c of recordedChunksRef.current) {
          flat.set(c, off);
          off += c.length;
        }
        const done = new Promise((resolve) => {
          pendingBenchmarkResolveRef.current = resolve;
        });
        workerRef.current.postMessage(
          {
            type: "benchmarkFile",
            file: sessionPackRef.current,
            lang: sessionLangRef.current,
            beam,
            x: flat,
          },
          [flat.buffer],
        );
        const res = await done;
        if (res) {
          setBenchmarkResult({
            ...res,
            transcript: formatTinyAsrWords(res.words),
            wasmVariant,
            timestamp: new Date().toISOString(),
            userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
            jsHeapUsedBytes: getJsHeapBytes(),
          });
        }
        return res;
      } finally {
        setIsBenchmarking(false);
      }
    },
    [ensureModelLoaded, isBenchmarking, wasmVariant],
  );

  const toggleTinyPar = useCallback(
    async (enabled) => {
      setUseTinyPar(enabled);
      useTinyParRef.current = enabled;
      if (!workerRef.current || !workerReadyRef.current) return;
      if (!enabled) {
        workerRef.current.postMessage({ type: "setPara", para: null });
        return;
      }
      try {
        const res = await fetchWithCacheAndProgress(getModelUrl(TINYASR_AUX_FILES.para.file), {
          expectedBytes: TINYASR_AUX_FILES.para.bytes,
          onProgress: (p) =>
            setDownloadProgress({ file: TINYASR_AUX_FILES.para.file, label: TINYASR_AUX_FILES.para.label, ...p }),
        });
        const buf = await gunzipIfNeeded(res.buffer);
        workerRef.current.postMessage({ type: "setPara", para: buf }, [buf]);
        setDownloadProgress(null);
        await refreshCacheInfo();
      } catch (err) {
        setStatusMessage(`Could not load tinypar: ${err?.message || err}`);
      }
    },
    [refreshCacheInfo],
  );

  const selectPackAndLang = useCallback((packFile, langCode) => {
    const pack = getPackByFile(packFile);
    const resolved = langCode && pack.langs.includes(langCode) ? langCode : pack.langs[0];
    setSelectedPack(pack.file);
    setSelectedLang(resolved);
    sessionPackRef.current = pack.file;
    sessionLangRef.current = resolved;
  }, []);

  const clearCache = useCallback(async () => {
    disposeWorker();
    await clearTinyAsrCache();
    await refreshCacheInfo();
    setStatus("idle");
    setStatusMessage("Local model cache cleared.");
  }, [disposeWorker, refreshCacheInfo]);

  const resetTranscript = useCallback(() => {
    setCommittedWords([]);
    committedWordsRef.current = [];
    setPartialText("");
    setFinalText("");
    setError(null);
  }, []);

  const committedText = formatTinyAsrWords(committedWords);

  return {
    capability,
    activeEngine,
    status,
    statusMessage,
    error,
    selectedPack,
    selectedLang,
    selectPackAndLang,
    useTinyPar,
    toggleTinyPar,
    autoDetect,
    setAutoDetect,
    detectedLang,
    downloadProgress,
    cacheInfo,
    clearCache,
    wasmVariant,
    committedText,
    partialText,
    finalText,
    rmsLevel,
    hasLastRecording,
    metrics,
    benchmarkResult,
    isBenchmarking,
    runReplayBenchmark,
    start,
    stop,
    resetTranscript,
  };
}
