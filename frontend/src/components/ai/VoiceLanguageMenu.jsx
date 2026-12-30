import { useMemo, useState } from "react";
import {
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiCheckLine,
  RiGlobalLine,
  RiSearchLine,
  RiVoiceRecognitionLine,
} from "@remixicon/react";
import { ActionMenuItem, ActionMenuSeparator } from "../ActionMenu";
import {
  MENU_ITEM,
  MENU_ITEM_ACTIVE,
  MENU_ITEM_COMPACT,
  MENU_ITEM_INTERACTIVE,
} from "@/components/base/dropdown/menu-styles";
import { Switch } from "@/components/base/switch/switch";
import { cx } from "@/utils/cx";
import { playUiSound } from "@/lib/sound";
import {
  TINYASR_MODEL_PACKS,
  getLanguageBase,
  getLanguageLabel,
} from "@/lib/transcription/tinyasrCatalog";

function buildLanguageOptions() {
  const byCode = new Map();
  let displayNames = null;
  try {
    displayNames = new Intl.DisplayNames(["en"], { type: "language" });
  } catch {
    displayNames = null;
  }

  for (const pack of TINYASR_MODEL_PACKS) {
    for (const code of pack.langs) {
      const existing = byCode.get(code);
      // Prefer dedicated/smaller packs when a language appears in multiple (e.g. bn.tzf.gz).
      if (existing && existing.mb <= pack.mb) continue;

      const label = getLanguageLabel(code);
      const base = getLanguageBase(code);
      let englishName = base;
      try {
        englishName = displayNames?.of(base) || base;
      } catch {
        englishName = base;
      }

      byCode.set(code, {
        code,
        pack: pack.file,
        mb: pack.mb,
        label,
        englishName,
        search: `${label} ${englishName} ${code}`.toLowerCase(),
      });
    }
  }

  const list = [...byCode.values()];
  list.sort((a, b) => {
    if (a.code === "en") return -1;
    if (b.code === "en") return 1;
    return a.englishName.localeCompare(b.englishName) || a.label.localeCompare(b.label);
  });
  return list;
}

const LANGUAGE_OPTIONS = buildLanguageOptions();

/**
 * Lazy-loaded BoardUI voice settings inside KririPromptInput's `+` ActionMenu.
 * Keeps all 37 TinyASR packs (75+ language variants) completely out of the main bundle.
 */
export default function VoiceLanguageMenu({
  voicePack = "en-ru-uk.tzf.gz",
  voiceLang = "en",
  autoDetect = false,
  isPickerOpen = false,
  onPickerOpenChange,
  onLanguageChange,
  onAutoDetectChange,
}) {
  const [query, setQuery] = useState("");

  const currentLabel = useMemo(() => {
    const exact = LANGUAGE_OPTIONS.find(
      (opt) => opt.pack === voicePack && opt.code === voiceLang,
    );
    return exact?.label || getLanguageLabel(voiceLang) || "English";
  }, [voicePack, voiceLang]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return LANGUAGE_OPTIONS;
    return LANGUAGE_OPTIONS.filter((opt) => opt.search.includes(q));
  }, [query]);

  if (isPickerOpen) {
    return (
      <div
        className="flex flex-col gap-1"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key !== "Escape") e.stopPropagation();
        }}
      >
        <div className="flex items-center justify-between gap-2 px-1 py-0.5">
          <button
            type="button"
            onClick={() => {
              playUiSound("tap");
              setQuery("");
              onPickerOpenChange?.(false);
            }}
            className={cx(
              "inline-flex items-center gap-1 rounded-2lg px-1.5 py-1 text-body-2-medium text-text-primary cursor-pointer",
              "hover:bg-dropdown-item-hover-background transition-colors outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
            )}
            aria-label="Back to menu"
          >
            <RiArrowLeftSLine className="size-4 text-foreground-icon-secondary shrink-0" />
            <span>Voice language</span>
          </button>
          <span className="pr-1.5 text-caption-1-regular text-text-tertiary">On-device</span>
        </div>

        <div className="relative px-1 pt-0.5 pb-1">
          <RiSearchLine
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-foreground-icon-tertiary"
          />
          <input
            type="text"
            value={query}
            autoFocus
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search languages…"
            aria-label="Search voice languages"
            className={cx(
              "h-8 w-full rounded-2lg border border-border-button-default bg-background-secondary-default pl-7 pr-2.5",
              "text-body-2-regular text-text-primary placeholder:text-text-placeholder",
              "outline-none transition-colors focus:border-text-tertiary",
            )}
          />
        </div>

        <div
          role="listbox"
          aria-label="Voice languages"
          className="flex max-h-[244px] flex-col gap-0.5 overflow-y-auto overscroll-contain pr-0.5"
        >
          {filtered.length === 0 ? (
            <div className="px-2 py-6 text-center text-caption-1-regular text-text-tertiary">
              No matching languages
            </div>
          ) : (
            filtered.map((opt) => {
              const isSelected = opt.pack === voicePack && opt.code === voiceLang;
              return (
                <button
                  key={`${opt.pack}:${opt.code}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    playUiSound("tap");
                    onLanguageChange?.(opt.pack, opt.code);
                    setQuery("");
                    onPickerOpenChange?.(false);
                  }}
                  className={cx(
                    MENU_ITEM,
                    MENU_ITEM_COMPACT,
                    MENU_ITEM_INTERACTIVE,
                    "justify-between gap-2 text-body-2-medium select-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                    isSelected && MENU_ITEM_ACTIVE,
                  )}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-text-primary">{opt.label}</span>
                    {opt.englishName.toLowerCase() !== opt.label.toLowerCase() && (
                      <span className="truncate text-caption-1-regular text-text-tertiary">
                        {opt.englishName}
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {isSelected ? (
                      <RiCheckLine className="size-4 text-text-primary" aria-hidden />
                    ) : (
                      <span className="text-caption-1-regular tabular-nums text-text-tertiary">
                        {Math.round(opt.mb)} MB
                      </span>
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <ActionMenuSeparator className="my-0.5" />
        <p className="px-2 py-1 text-caption-1-regular text-text-tertiary">
          Downloaded once · stored on device
        </p>
      </div>
    );
  }

  return (
    <>
      <ActionMenuSeparator />

      <ActionMenuItem
        onClick={(e) => {
          e.preventDefault();
          onPickerOpenChange?.(true);
        }}
        className="justify-between gap-2.5"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <RiGlobalLine
            aria-hidden
            className="size-3.5 text-foreground-icon-secondary shrink-0"
          />
          <span className="whitespace-nowrap">Voice language</span>
        </span>
        <span className="flex min-w-0 items-center gap-0.5">
          <span className="max-w-[96px] truncate text-caption-1-regular text-text-tertiary">
            {currentLabel}
          </span>
          <RiArrowRightSLine
            aria-hidden
            className="size-3.5 text-foreground-icon-tertiary shrink-0"
          />
        </span>
      </ActionMenuItem>

      <div
        className={cx(
          MENU_ITEM,
          MENU_ITEM_COMPACT,
          MENU_ITEM_INTERACTIVE,
          "justify-between gap-2.5 text-body-2-medium select-none",
        )}
        title="Detects your spoken language on-device (downloads 3.7 MB once)"
        onClick={(e) => {
          e.stopPropagation();
          if (e.target instanceof Element && e.target.closest("label")) return;
          onAutoDetectChange?.(!autoDetect);
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <RiVoiceRecognitionLine
            aria-hidden
            className="size-3.5 text-foreground-icon-secondary shrink-0"
          />
          <span className="whitespace-nowrap text-text-primary">Auto-detect language</span>
        </span>
        <span
          className={cx(
            "inline-flex shrink-0 rounded-full",
            !autoDetect && "ring-1 ring-border-button-default",
          )}
        >
          <Switch
            size="sm"
            isSelected={autoDetect}
            onChange={(next) => onAutoDetectChange?.(next)}
            aria-label="Auto-detect voice language"
          />
        </span>
      </div>
    </>
  );
}
