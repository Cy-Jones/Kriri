import { useMemo, useState } from "react";
import { RiTranslate2 } from "@remixicon/react";
import { sileo } from "sileo";
import FormattedAIMessage from "./FormattedAIMessage";
import { api } from "@/lib/api";
import { cx } from "@/utils/cx";
import {
  detectLikelyLanguage,
  translateMessageHybrid,
} from "@/lib/translation/messageTranslator";

function parseMetadata(raw) {
  if (!raw) return {};
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

const PROVIDER_LABELS = {
  "on-device": "Translated on device",
  openrouter: "Translated via OpenRouter",
  db: "Cached translation",
};

/**
 * Renders an assistant markdown message with a quiet hybrid EN ↔ original
 * switcher when the message is not already English.
 */
export default function TranslatableAIMessage({
  message,
  onTranslationSaved,
  compact = false,
}) {
  const content = message?.content || "";
  const metadata = useMemo(() => parseMetadata(message?.metadata), [message?.metadata]);
  const storedEn = metadata?.translations?.en;

  const detected = useMemo(() => detectLikelyLanguage(content), [content]);
  const [translation, setTranslation] = useState(null);
  const [showEnglish, setShowEnglish] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [translating, setTranslating] = useState(false);

  const activeTranslation = translation || (storedEn?.text ? storedEn : null);
  const showSwitcher = !detected.isEnglish || Boolean(activeTranslation?.text);

  const handleToggle = async () => {
    if (translating) return;

    if (showEnglish) {
      setShowEnglish(false);
      return;
    }

    if (activeTranslation?.text) {
      setShowEnglish(true);
      return;
    }

    setTranslating(true);
    setStatusText("Translating…");
    try {
      const result = await translateMessageHybrid({
        messageId: message?.id,
        content,
        sourceLang: detected.isEnglish ? null : detected.code,
        targetLang: "en",
        existingTranslation: storedEn?.text ? storedEn : null,
        apiPost: (url, body) => api.post(url, body),
        onStatus: setStatusText,
      });

      const entry = {
        text: result.text,
        sourceLang: result.sourceLang || detected.code,
        provider: result.provider || "openrouter",
      };
      setTranslation(entry);
      setShowEnglish(true);
      onTranslationSaved?.(message?.id, "en", entry);
    } catch (err) {
      const errMsg =
        err?.data?.error || err?.response?.data?.error || err?.message || "Could not translate message.";
      sileo.error({
        title: "Translation unavailable",
        description: errMsg,
      });
    } finally {
      setTranslating(false);
      setStatusText("");
    }
  };

  const renderedContent =
    showEnglish && activeTranslation?.text ? activeTranslation.text : content;
  const providerHint = activeTranslation?.provider
    ? PROVIDER_LABELS[activeTranslation.provider] || "Translated"
    : "Translate on device when supported, or via OpenRouter";

  return (
    <div className="flex w-full flex-col gap-1">
      <FormattedAIMessage content={renderedContent} />

      {showSwitcher && (
        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleToggle}
            disabled={translating}
            title={showEnglish ? providerHint : "Translate on device when available, or via OpenRouter"}
            aria-label={
              showEnglish
                ? `Show original ${detected.label} message`
                : "Show message in English"
            }
            className={cx(
              "inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 transition-colors cursor-pointer",
              "text-caption-1-medium text-text-tertiary hover:bg-background-secondary-hover hover:text-text-primary",
              "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:opacity-60 disabled:cursor-wait",
              compact && "px-1 text-[11px]",
            )}
          >
            <RiTranslate2
              aria-hidden
              className={cx("size-3.5 shrink-0", translating && "animate-pulse")}
            />
            <span>
              {translating
                ? statusText || "Translating…"
                : showEnglish
                  ? detected.isEnglish
                    ? "Show original"
                    : `Show original · ${detected.label}`
                  : "Show in English"}
            </span>
          </button>

          {showEnglish && activeTranslation?.provider && !translating && (
            <span className="text-caption-1-regular text-text-placeholder">
              {activeTranslation.provider === "on-device"
                ? "On-device"
                : activeTranslation.provider === "db"
                  ? "Cached"
                  : "Translated"}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
