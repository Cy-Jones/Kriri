import { useMemo, useState } from "react";
import { Mic, Square, Trash2, Copy, Download, ShieldCheck, Gauge, RotateCcw } from "lucide-react";
import { Button } from "@/components/base/buttons/button";
import { Switch } from "@/components/base/switch/switch";
import { ProgressTrack } from "@/components/base/progress/progress";
import { Chip } from "@/components/base/badges/chip";
import { useOnDeviceTranscription } from "@/hooks/useOnDeviceTranscription";
import {
  TINYASR_HF_COMMIT,
  TINYASR_MODEL_PACKS,
  TINYASR_REPO_COMMIT,
  getLanguageLabel,
  getPackByFile,
} from "@/lib/transcription/tinyasrCatalog";
import { cx } from "@/utils/cx";

function formatBytes(bytes) {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return "—";
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function formatMs(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return "—";
  return `${ms.toFixed(1)} ms`;
}

export default function VoiceSample() {
  const [forceMode, setForceMode] = useState("auto");
  const [copiedJson, setCopiedJson] = useState(false);
  const [draftCheck, setDraftCheck] = useState("");

  const tx = useOnDeviceTranscription({ forceMode });
  const activePack = useMemo(() => getPackByFile(tx.selectedPack), [tx.selectedPack]);
  const cachedFileNames = useMemo(
    () => new Set(tx.cacheInfo.entries.map((e) => e.name)),
    [tx.cacheInfo.entries],
  );

  const isBusy =
    tx.status === "downloading" || tx.status === "loading" || tx.status === "finalizing";
  const isListening = tx.status === "listening";

  const downloadPct = tx.downloadProgress
    ? tx.downloadProgress.totalBytes > 0
      ? Math.min(100, (tx.downloadProgress.loadedBytes / tx.downloadProgress.totalBytes) * 100)
      : 0
    : 0;

  const engineLabel =
    tx.capability === "none"
      ? "Unavailable"
      : tx.activeEngine === "webspeech" || tx.capability === "webspeech"
        ? "Web Speech API fallback"
        : tx.wasmVariant
          ? `TinyASR WASM · ${tx.wasmVariant}`
          : "TinyASR WASM · SIMD128 ready";

  const benchmarkPayload = useMemo(
    () => ({
      engine: engineLabel,
      repoCommit: TINYASR_REPO_COMMIT,
      hfCommit: TINYASR_HF_COMMIT,
      selectedPack: tx.selectedPack,
      selectedLang: tx.selectedLang,
      tinyparEnabled: tx.useTinyPar,
      autoDetectEnabled: tx.autoDetect,
      detectedLang: tx.detectedLang,
      cacheTotalBytes: tx.cacheInfo.totalBytes,
      metrics: tx.metrics,
      replayBenchmark: tx.benchmarkResult,
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "",
      hardwareConcurrency:
        typeof navigator !== "undefined" ? navigator.hardwareConcurrency || null : null,
      deviceMemoryGb:
        typeof navigator !== "undefined" && "deviceMemory" in navigator
          ? navigator.deviceMemory
          : null,
      capturedAt: new Date().toISOString(),
    }),
    [
      engineLabel,
      tx.selectedPack,
      tx.selectedLang,
      tx.useTinyPar,
      tx.autoDetect,
      tx.detectedLang,
      tx.cacheInfo.totalBytes,
      tx.metrics,
      tx.benchmarkResult,
    ],
  );

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(benchmarkPayload, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(benchmarkPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tinyasr-benchmark-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const rtfDisplay =
    tx.metrics.rtf && tx.metrics.rtf > 0
      ? `${tx.metrics.rtf.toFixed(3)} (${(1 / tx.metrics.rtf).toFixed(1)}× realtime)`
      : "—";

  const replayRtfDisplay =
    tx.benchmarkResult?.rtf && tx.benchmarkResult.rtf > 0
      ? `${tx.benchmarkResult.rtf.toFixed(3)} (${(1 / tx.benchmarkResult.rtf).toFixed(1)}× realtime)`
      : "—";

  return (
    <div className="min-h-screen bg-background-full text-text-primary px-4 py-8 sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
        {/* Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-title-3-medium text-text-primary">
                On-Device Voice Sample
              </h1>
              <Chip variant="caption" color={tx.capability === "none" ? "rose" : "neutral"}>
                {engineLabel}
              </Chip>
            </div>
            <p className="text-body-2-regular text-text-secondary">
              Standalone TinyASR WebAssembly test bench (not wired into Kriri Agent yet).
            </p>
          </div>
          <div
            className="inline-flex items-center gap-1.5 rounded-full border border-border-button-default bg-background-secondary-default px-3 py-1.5 text-caption-1-medium text-text-secondary self-start shrink-0"
            title="Audio stays on this device. No audio uploads, no server transcription, and no analytics on audio or transcripts."
          >
            <ShieldCheck size={14} className="shrink-0 text-text-primary" />
            <span>On-device only · No upload</span>
          </div>
        </div>

        {/* Controls Card */}
        <section className="flex flex-col gap-4 rounded-2xl border border-border-button-default bg-background-inner-default p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {tx.capability !== "none" ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={isListening ? tx.stop : tx.start}
                  title="Voice dictation runs on your device — audio never leaves your browser."
                  className={cx(
                    "inline-flex h-10 items-center gap-2.5 rounded-full px-4 text-body-medium transition-opacity cursor-pointer disabled:opacity-50",
                    isListening
                      ? "bg-text-primary text-background-full"
                      : "bg-text-primary text-background-full hover:opacity-90",
                  )}
                >
                  {isListening ? (
                    <>
                      <span className="flex h-3.5 items-center gap-0.5" aria-hidden>
                        {[0, 0.18, 0.34, 0.1].map((delay, idx) => (
                          <span
                            key={idx}
                            className="bui-composer-mic-bar w-0.5 rounded-full bg-current"
                            style={{
                              height: `${Math.round(8 + tx.rmsLevel * 6)}px`,
                              animationDelay: `${delay}s`,
                              animationDuration: `${0.7 + idx * 0.1}s`,
                            }}
                          />
                        ))}
                      </span>
                      <Square size={13} className="fill-current" />
                      <span>Stop &amp; finalize</span>
                    </>
                  ) : (
                    <>
                      <Mic size={16} />
                      <span>
                        {tx.status === "downloading"
                          ? "Downloading model…"
                          : tx.status === "loading"
                            ? "Loading engine…"
                            : tx.status === "finalizing"
                              ? "Finalizing…"
                              : "Start recording"}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                <span className="text-body-2-regular text-text-secondary">
                  Mic hidden: neither WASM SIMD128 nor Web Speech API is available.
                </span>
              )}

              {(tx.committedText || tx.partialText || tx.finalText) && !isListening && (
                <Button
                  variant="secondary"
                  size="small"
                  leadingIcon={RotateCcw}
                  onClick={tx.resetTranscript}
                >
                  Clear text
                </Button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-caption-1-regular text-text-tertiary">
                Cache: {formatBytes(tx.cacheInfo.totalBytes)}
              </span>
              <Button
                variant="secondary"
                size="small"
                leadingIcon={Trash2}
                disabled={isListening || isBusy || tx.cacheInfo.totalBytes === 0}
                onClick={tx.clearCache}
              >
                Clear cache
              </Button>
            </div>
          </div>

          {/* Download Progress */}
          {tx.downloadProgress && (
            <div className="flex flex-col gap-1.5 rounded-xl border border-separator-border bg-background-secondary-default p-3">
              <div className="flex items-center justify-between gap-2 text-caption-1-medium">
                <span className="truncate text-text-primary">
                  {tx.downloadProgress.fromCache ? "Loading from cache: " : "Downloading: "}
                  {tx.downloadProgress.label}
                </span>
                <span className="font-mono text-text-secondary tabular-nums shrink-0">
                  {formatBytes(tx.downloadProgress.loadedBytes)}
                  {tx.downloadProgress.totalBytes > 0
                    ? ` / ${formatBytes(tx.downloadProgress.totalBytes)}`
                    : ""}
                </span>
              </div>
              <ProgressTrack value={downloadPct} aria-label="Model download progress" />
            </div>
          )}

          {/* Language Pack & Options */}
          <div className="grid grid-cols-1 gap-3 border-t border-separator-border pt-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-caption-1-medium text-text-secondary">
                Model pack (37 hosted packs · downloads on demand)
              </span>
              <select
                disabled={isListening || isBusy}
                value={tx.selectedPack}
                onChange={(e) => tx.selectPackAndLang(e.target.value)}
                className="h-9 w-full rounded-lg border border-border-button-default bg-background-secondary-default px-2.5 text-body-2-regular text-text-primary outline-none focus:border-border-focus-ring"
              >
                {TINYASR_MODEL_PACKS.map((pack) => (
                  <option key={pack.file} value={pack.file}>
                    {pack.name} — {pack.mb.toFixed(1)} MB
                    {cachedFileNames.has(pack.file) ? " (Cached)" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-caption-1-medium text-text-secondary">
                Language / script variant
              </span>
              <select
                disabled={isListening || isBusy}
                value={tx.selectedLang}
                onChange={(e) => tx.selectPackAndLang(tx.selectedPack, e.target.value)}
                className="h-9 w-full rounded-lg border border-border-button-default bg-background-secondary-default px-2.5 text-body-2-regular text-text-primary outline-none focus:border-border-focus-ring"
              >
                {activePack.langs.map((code) => (
                  <option key={code} value={code}>
                    {getLanguageLabel(code)} ({code})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-separator-border bg-background-secondary-default px-3 py-2.5">
              <div className="flex min-w-0 flex-col">
                <span className="text-body-2-medium text-text-primary">
                  Paragraph formatting (tinypar)
                </span>
                <span className="text-caption-1-regular text-text-tertiary">
                  0.68 MiB · line &amp; paragraph breaks on finish
                </span>
              </div>
              <Switch
                size="sm"
                aria-label="Enable tinypar paragraph formatter"
                isDisabled={isListening || isBusy}
                isSelected={tx.useTinyPar}
                onChange={tx.toggleTinyPar}
              />
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-separator-border bg-background-secondary-default px-3 py-2.5">
              <div className="flex min-w-0 flex-col">
                <span className="text-body-2-medium text-text-primary">
                  Auto-detect (tinylid)
                </span>
                <span className="text-caption-1-regular text-text-tertiary">
                  3.70 MiB · optional, manual selection overrides
                </span>
              </div>
              <Switch
                size="sm"
                aria-label="Enable tinylid auto-detect"
                isDisabled={isListening || isBusy}
                isSelected={tx.autoDetect}
                onChange={tx.setAutoDetect}
              />
            </div>
          </div>

          {tx.detectedLang && (
            <div className="text-caption-1-regular text-text-secondary">
              tinylid detected:{" "}
              <span className="font-medium text-text-primary">
                {getLanguageLabel(tx.detectedLang.lang)} ({(tx.detectedLang.prob * 100).toFixed(0)}%)
              </span>
              {tx.detectedLang.switched ? " — switched pack" : " — kept current selection"}
              {Array.isArray(tx.detectedLang.ranked) && tx.detectedLang.ranked.length > 1 && (
                <span className="text-text-tertiary">
                  {" "}
                  · Top:{" "}
                  {tx.detectedLang.ranked
                    .slice(0, 3)
                    .map((r) => `${r.lang} ${(r.prob * 100).toFixed(0)}%`)
                    .join(", ")}
                </span>
              )}
            </div>
          )}

          {/* QA Fallback Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-separator-border pt-3">
            <span className="text-caption-1-regular text-text-tertiary">
              {tx.statusMessage || "Ready. Audio is processed locally inside a Web Worker."}
            </span>
            <select
              aria-label="QA fallback mode"
              value={forceMode}
              disabled={isListening || isBusy}
              onChange={(e) => setForceMode(e.target.value)}
              className="h-7 rounded-md border border-border-button-default bg-background-secondary-default px-2 text-caption-1-medium text-text-secondary outline-none"
            >
              <option value="auto">QA: Auto (TinyASR → fallback)</option>
              <option value="webspeech">QA: Force Web Speech API</option>
              <option value="none">QA: Simulate unsupported</option>
            </select>
          </div>

          {tx.error && (
            <div className="rounded-xl border border-separator-border bg-status-rose-background px-3 py-2 text-body-2-regular text-status-rose-text">
              {tx.error}
            </div>
          )}
        </section>

        {/* Transcript Output */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex min-h-[140px] flex-col gap-2 rounded-2xl border border-border-button-default bg-background-inner-default p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-body-2-medium text-text-secondary">
                Live partial transcript
              </h2>
              {isListening && (
                <Chip variant="caption" color="lime">
                  Listening
                </Chip>
              )}
            </div>
            <div className="whitespace-pre-wrap text-body-regular text-text-primary leading-relaxed">
              {tx.committedText || tx.partialText ? (
                <>
                  <span>{tx.committedText}</span>
                  {tx.partialText && (
                    <span className="text-text-tertiary">
                      {tx.committedText ? " " : ""}
                      {tx.partialText}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-text-tertiary">
                  Words appear here while you speak…
                </span>
              )}
            </div>
          </div>

          <div className="flex min-h-[140px] flex-col gap-2 rounded-2xl border border-border-button-default bg-background-inner-default p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-body-2-medium text-text-secondary">
                Final transcript (second pass)
              </h2>
              {tx.finalText && (
                <Chip variant="caption" color="neutral">
                  Final
                </Chip>
              )}
            </div>
            <div className="whitespace-pre-wrap text-body-regular text-text-primary leading-relaxed">
              {tx.finalText || (
                <span className="text-text-tertiary">
                  Replaced with punctuated, capitalized final text after stopping.
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Typing Sanity Check */}
        <section className="flex flex-col gap-1.5 rounded-2xl border border-border-button-default bg-background-inner-default p-4">
          <label htmlFor="voice-typing-check" className="text-caption-1-medium text-text-secondary">
            Typing check (remains responsive while model downloads or runs)
          </label>
          <input
            id="voice-typing-check"
            type="text"
            value={draftCheck}
            onChange={(e) => setDraftCheck(e.target.value)}
            placeholder="Type here anytime to confirm the UI never blocks…"
            className="h-9 w-full rounded-lg border border-border-button-default bg-background-secondary-default px-3 text-body-2-regular text-text-primary outline-none focus:border-border-focus-ring"
          />
        </section>

        {/* On-Page Benchmark */}
        <section className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-inner-default p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gauge size={16} className="text-text-secondary" />
              <h2 className="text-body-medium text-text-primary">On-Page Benchmark</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="small"
                disabled={!tx.hasLastRecording || tx.isBenchmarking || isListening}
                onClick={() => tx.runReplayBenchmark(1)}
              >
                {tx.isBenchmarking ? "Running…" : "Replay (beam=1)"}
              </Button>
              <Button
                variant="secondary"
                size="small"
                disabled={!tx.hasLastRecording || tx.isBenchmarking || isListening}
                onClick={() => tx.runReplayBenchmark(4)}
              >
                Replay (beam=4)
              </Button>
              <Button
                variant="secondary"
                size="small"
                leadingIcon={Copy}
                onClick={handleCopyJson}
              >
                {copiedJson ? "Copied" : "Copy JSON"}
              </Button>
              <Button
                variant="secondary"
                size="small"
                leadingIcon={Download}
                onClick={handleDownloadJson}
              >
                Export JSON
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-body-2-regular">
              <tbody>
                {[
                  ["Engine / WASM variant", engineLabel],
                  ["WASM binary size", formatBytes(tx.metrics.wasmBytes)],
                  ["Model pack download", tx.metrics.fromCache ? "0 B (Cache hit)" : formatBytes(tx.metrics.modelBytesDownloaded)],
                  ["Aux download (VAD / tinypar / tinylid)", formatBytes(tx.metrics.auxBytesDownloaded)],
                  ["WASM load time", formatMs(tx.metrics.wasmLoadMs)],
                  ["Model load time", formatMs(tx.metrics.modelLoadMs)],
                  ["tinypar load time", formatMs(tx.metrics.paraLoadMs)],
                  ["tinylid load time", formatMs(tx.metrics.lidLoadMs)],
                  ["Time to first partial (TTFP)", formatMs(tx.metrics.timeToFirstPartialMs)],
                  ["Live audio duration", tx.metrics.audioDurationSec != null ? `${tx.metrics.audioDurationSec.toFixed(2)} s` : "—"],
                  ["Live decode time", tx.metrics.decodeTimeSec != null ? `${tx.metrics.decodeTimeSec.toFixed(2)} s` : "—"],
                  ["Live Real-Time Factor (RTF)", rtfDisplay],
                  ["Replay benchmark RTF", tx.benchmarkResult ? `beam=${tx.benchmarkResult.beam} · ${replayRtfDisplay}` : "—"],
                  ["WASM linear memory", formatBytes(tx.metrics.wasmMemoryBytes)],
                  ["JS heap used (Chrome)", formatBytes(tx.metrics.jsHeapUsedBytes)],
                ].map(([label, val]) => (
                  <tr key={label} className="border-b border-separator-border last:border-b-0">
                    <td className="py-2 pr-4 text-text-secondary">{label}</td>
                    <td className="py-2 text-right font-mono text-caption-1-medium text-text-primary tabular-nums">
                      {val}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-caption-1-regular text-text-tertiary">
            Pinned runtime: <span className="font-mono">{TINYASR_REPO_COMMIT.slice(0, 8)}</span> ·
            Models: <span className="font-mono">{TINYASR_HF_COMMIT.slice(0, 8)}</span> (Apache 2.0).
            Android tip: run <span className="font-mono">adb reverse tcp:5173 tcp:5173</span> over
            USB and open <span className="font-mono">http://localhost:5173/dev/voice-sample</span>.
          </p>
        </section>
      </div>
    </div>
  );
}
