import { useEffect, useRef } from "react";
import { Mic, Square } from "lucide-react";
import { sileo } from "sileo";
import ActionTooltip from "../ActionTooltip";
import { cx } from "@/utils/cx";
import { useOnDeviceTranscription } from "@/hooks/useOnDeviceTranscription";
import { mergeTranscriptIntoDraft } from "@/lib/transcription/formatTranscript";
import { getLanguageLabel } from "@/lib/transcription/tinyasrCatalog";

const PRIVACY_TOOLTIP =
  "Voice dictation runs on your device — audio never leaves your browser.";

/**
 * Lazy-loaded microphone button for KririPromptInput (Agent + AIAssistantModal).
 * Streams on-device partials into the editable draft via `onChange`, then
 * replaces the trailing dictated text with the finalized second-pass transcript.
 * Never auto-sends.
 */
export default function VoiceDictationButton({
  value = "",
  onChange,
  compact = false,
  disabled = false,
  voicePack = "en-ru-uk.tzf.gz",
  voiceLang = "en",
  autoDetect = false,
  onLanguageChange,
  controlRef,
}) {
  const tx = useOnDeviceTranscription({
    initialPack: voicePack,
    initialLang: voiceLang,
    initialAutoDetect: autoDetect,
  });

  const baseDraftRef = useRef("");
  const isDictatingRef = useRef(false);
  const suppressedRef = useRef(false);
  const lastErrorRef = useRef(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  // Keep hook aligned with manual picker changes
  useEffect(() => {
    if (tx.status === "listening" || tx.status === "downloading" || tx.status === "loading") {
      return;
    }
    if (tx.selectedPack !== voicePack || tx.selectedLang !== voiceLang) {
      tx.selectPackAndLang(voicePack, voiceLang);
    }
  }, [voicePack, voiceLang, tx.selectedPack, tx.selectedLang, tx.status, tx.selectPackAndLang]);

  useEffect(() => {
    if (tx.autoDetect !== autoDetect) {
      tx.setAutoDetect(autoDetect);
    }
  }, [autoDetect, tx.autoDetect, tx.setAutoDetect]);

  // Propagate tinylid auto-detect switches back to persisted preferences
  useEffect(() => {
    if (tx.detectedLang?.switched && tx.detectedLang.targetPack && tx.detectedLang.resolvedLang) {
      onLanguageChange?.(tx.detectedLang.targetPack, tx.detectedLang.resolvedLang);
    }
  }, [tx.detectedLang, onLanguageChange]);

  // Surface errors cleanly without disrupting typing
  useEffect(() => {
    if (tx.error && tx.error !== lastErrorRef.current) {
      lastErrorRef.current = tx.error;
      isDictatingRef.current = false;
      sileo.error({
        title: "Voice input unavailable",
        description: tx.error,
      });
    }
    if (!tx.error) {
      lastErrorRef.current = null;
    }
  }, [tx.error]);

  // Stream live partial text into the editable composer
  useEffect(() => {
    if (!isDictatingRef.current || suppressedRef.current) return;
    if (tx.status !== "listening") return;
    const combined = `${tx.committedText}${tx.committedText && tx.partialText ? " " : ""}${tx.partialText}`.trim();
    if (!combined) return;
    onChangeRef.current?.(mergeTranscriptIntoDraft(baseDraftRef.current, combined));
  }, [tx.committedText, tx.partialText, tx.status]);

  // Apply finalized second-pass transcript on stop / VAD finish
  useEffect(() => {
    if (!isDictatingRef.current || suppressedRef.current) return;
    if (tx.status !== "idle" || !tx.finalText) return;
    onChangeRef.current?.(mergeTranscriptIntoDraft(baseDraftRef.current, tx.finalText));
    isDictatingRef.current = false;
    tx.resetTranscript();
  }, [tx.status, tx.finalText, tx.resetTranscript]);

  // Expose stopAndRelease so submitting mid-dictation cleans up without overwriting the cleared draft
  useEffect(() => {
    if (!controlRef) return;
    controlRef.current = {
      stopAndRelease() {
        if (!isDictatingRef.current && tx.status !== "listening") return;
        suppressedRef.current = true;
        isDictatingRef.current = false;
        tx.stop();
        tx.resetTranscript();
      },
    };
    return () => {
      if (controlRef.current) controlRef.current = null;
    };
  }, [controlRef, tx.status, tx.stop, tx.resetTranscript]);

  if (tx.capability === "none") {
    return null;
  }

  const isDownloading = tx.status === "downloading";
  const isLoading = tx.status === "loading" || tx.status === "finalizing";
  const isListening = tx.status === "listening";

  const downloadPct = tx.downloadProgress?.totalBytes
    ? Math.min(99, Math.round((tx.downloadProgress.loadedBytes / tx.downloadProgress.totalBytes) * 100))
    : 0;

  const handleClick = async () => {
    if (disabled) return;
    if (isListening) {
      await tx.stop();
      return;
    }
    if (isDownloading || isLoading) return;
    suppressedRef.current = false;
    baseDraftRef.current = valueRef.current || "";
    isDictatingRef.current = true;
    await tx.start();
  };

  const langHint = getLanguageLabel(tx.selectedLang);
  const tooltipLabel = isDownloading
    ? `Downloading ${langHint} voice model (${downloadPct}%) — runs locally, never uploaded.`
    : isLoading
      ? tx.status === "finalizing"
        ? "Finalizing transcript on device…"
        : "Loading on-device voice engine…"
      : isListening
        ? "Stop recording & finalize transcript (never auto-sends)"
        : `${PRIVACY_TOOLTIP} (${langHint})`;

  const ariaLabel = isListening
    ? "Stop voice dictation"
    : isDownloading
      ? `Downloading voice model ${downloadPct}%`
      : "Start on-device voice dictation";

  return (
    <ActionTooltip label={tooltipLabel} side="top">
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || isLoading}
        aria-label={ariaLabel}
        aria-pressed={isListening}
        className={cx(
          "rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-button-default disabled:opacity-40 disabled:cursor-not-allowed",
          isDownloading
            ? compact
              ? "h-7 px-2 text-[10.5px] font-mono tabular-nums bg-background-secondary-default border border-border-button-default text-text-secondary"
              : "h-8 sm:h-9 px-2.5 text-[11px] font-mono tabular-nums bg-background-secondary-default border border-border-button-default text-text-secondary"
            : isListening
              ? compact
                ? "size-7 bg-text-primary text-background-full hover:opacity-90"
                : "size-8 sm:size-9 bg-text-primary text-background-full hover:opacity-90"
              : compact
                ? "size-7 text-foreground-icon-secondary hover:text-text-primary hover:bg-background-secondary-hover"
                : "size-8 sm:size-9 text-foreground-icon-secondary hover:text-text-primary hover:bg-background-secondary-hover",
        )}
      >
        {isDownloading ? (
          <span>{downloadPct}%</span>
        ) : isListening ? (
          <span className="flex items-center gap-0.5" aria-hidden>
            {[0, 0.2, 0.35].map((delay, idx) => (
              <span
                key={idx}
                className="bui-composer-mic-bar w-0.5 rounded-full bg-current"
                style={{
                  height: `${Math.round(9 + tx.rmsLevel * 5)}px`,
                  animationDelay: `${delay}s`,
                  animationDuration: `${0.7 + idx * 0.1}s`,
                }}
              />
            ))}
          </span>
        ) : isLoading ? (
          <Square size={compact ? 11 : 12} className="fill-current opacity-60 animate-pulse" />
        ) : (
          <Mic size={compact ? 14 : 16} strokeWidth={1.9} />
        )}
      </button>
    </ActionTooltip>
  );
}
