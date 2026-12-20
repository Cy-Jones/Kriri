"use client";

import { useEffect, useState } from "react";
import { RiCloseLine, RiKeyboardLine, RiRestartLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Kbd } from "@/components/base/kbd/kbd";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import {
  shortcutFromEvent,
  shortcutTokens,
} from "@/registry/components/shortcut-recorder/shortcut-recorder";
import {
  getCustomShortcuts,
  getPlatformPreference,
  resetCustomShortcuts,
  saveCustomShortcut,
  setPlatformPreference,
} from "@/lib/shortcutsConfig";
import { cx } from "@/utils/cx";
import { useSettingsModal } from "./settings-modal-context";
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionLabel,
} from "./settings-rows";

const SHORTCUT_FIELDS = [
  {
    key: "openCommandMenu",
    label: "Command menu",
    description: "Open quick navigation, search, and commands.",
  },
  {
    key: "createIssue",
    label: "Create issue",
    description: "Open the new issue composer from any workspace view.",
  },
  {
    key: "toggleSidebar",
    label: "Toggle sidebar",
    description: "Expand or collapse the navigation rail.",
  },
] as const;

type ShortcutFieldKey = (typeof SHORTCUT_FIELDS)[number]["key"];

/**
 * Keyboard platform toggle and custom shortcut keybind recorder synced with
 * shortcutsConfig.js and KeyboardShortcutsHelp.
 */
export function KririPreferencesShortcuts() {
  const { showSaved, close } = useSettingsModal();
  const [platform, setPlatform] = useState<"mac" | "other">(() =>
    getPlatformPreference(),
  );
  const [shortcuts, setShortcuts] = useState(() => getCustomShortcuts());
  const [recordingField, setRecordingField] = useState<ShortcutFieldKey | null>(
    null,
  );
  const [liveMods, setLiveMods] = useState<string[]>([]);

  useEffect(() => {
    const syncPlatform = (e: Event) => {
      const detail = (e as CustomEvent<{ platform?: "mac" | "other" }>).detail;
      if (detail?.platform) setPlatform(detail.platform);
    };
    const syncShortcuts = (e: Event) => {
      const detail = (e as CustomEvent<Record<string, string | null>>).detail;
      if (detail) setShortcuts(detail);
    };
    window.addEventListener("kriri-platform-changed", syncPlatform);
    window.addEventListener("kriri-shortcuts-changed", syncShortcuts);
    return () => {
      window.removeEventListener("kriri-platform-changed", syncPlatform);
      window.removeEventListener("kriri-shortcuts-changed", syncShortcuts);
    };
  }, []);

  useEffect(() => {
    if (!recordingField) return;

    const currentModsFor = (e: KeyboardEvent) => {
      const mods: string[] = [];
      if (platform === "mac" ? e.metaKey : e.ctrlKey) mods.push("mod");
      if (platform === "mac" ? e.ctrlKey : false) mods.push("ctrl");
      if (e.altKey) mods.push("alt");
      if (e.shiftKey) mods.push("shift");
      if (platform === "other" && e.metaKey) mods.push("meta");
      return mods;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === "Escape") {
        setRecordingField(null);
        setLiveMods([]);
        return;
      }

      if (e.key === "Backspace" || e.key === "Delete") {
        saveCustomShortcut(recordingField, null);
        setShortcuts(getCustomShortcuts());
        setRecordingField(null);
        setLiveMods([]);
        showSaved();
        return;
      }

      if (["Meta", "Control", "Alt", "Shift"].includes(e.key)) {
        setLiveMods(currentModsFor(e));
        return;
      }

      const next = shortcutFromEvent(e, platform);
      if (next) {
        saveCustomShortcut(recordingField, next);
        setShortcuts(getCustomShortcuts());
        setRecordingField(null);
        setLiveMods([]);
        showSaved();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setLiveMods(currentModsFor(e));
    };

    const handleBlur = () => {
      setRecordingField(null);
      setLiveMods([]);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", handleBlur);
    };
  }, [recordingField, platform, showSaved]);

  const handlePlatformChange = (next: "mac" | "other") => {
    setPlatform(next);
    setPlatformPreference(next);
    showSaved();
  };

  const handleReset = () => {
    resetCustomShortcuts();
    setShortcuts(getCustomShortcuts());
    setRecordingField(null);
    setLiveMods([]);
    showSaved();
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Platform layout</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label="Modifier symbols"
            description="Display shortcuts using macOS or Windows / Linux keycaps."
          >
            <SegmentedControl
              aria-label="Modifier symbols"
              selectedKeys={new Set([platform])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first === "mac" || first === "other") {
                  handlePlatformChange(first);
                }
              }}
            >
              <SegmentedControlItem id="mac">Mac (⌘)</SegmentedControlItem>
              <SegmentedControlItem id="other">Windows / Linux</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>
        </SettingsCard>
      </div>

      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Rebindable commands</SettingsSectionLabel>
        <SettingsCard>
          {SHORTCUT_FIELDS.map((field) => {
            const isRecording = recordingField === field.key;
            const currentValue = shortcuts[field.key];
            const tokens = isRecording
              ? liveMods.length > 0
                ? shortcutTokens(liveMods.join("+"), platform)
                : []
              : currentValue
                ? shortcutTokens(currentValue, platform)
                : [];

            return (
              <SettingsRow
                key={field.key}
                label={field.label}
                description={field.description}
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRecordingField(field.key);
                      setLiveMods([]);
                    }}
                    className={cx(
                      "flex h-8 min-w-[132px] cursor-pointer items-center justify-center gap-1 rounded-lg border px-2.5 outline-none transition-colors",
                      "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                      isRecording
                        ? "border-accent-500 bg-background-primary-default ring-1 ring-accent-500/40"
                        : "border-border-button-default bg-background-primary-default hover:bg-background-primary-hover",
                    )}
                  >
                    {isRecording && tokens.length === 0 ? (
                      <span className="text-caption-1-medium text-text-secondary">
                        Press keys…
                      </span>
                    ) : tokens.length > 0 ? (
                      <span className="flex items-center gap-1">
                        {tokens.map((t: { id: string; label: string }) => (
                          <Kbd key={t.id} className="min-w-[20px] px-1.5">
                            {t.label.length === 1
                              ? t.label.toUpperCase()
                              : t.label}
                          </Kbd>
                        ))}
                      </span>
                    ) : (
                      <span className="text-caption-1-regular text-text-tertiary">
                        Unbound
                      </span>
                    )}
                  </button>
                  {currentValue && !isRecording && (
                    <button
                      type="button"
                      aria-label={`Clear ${field.label} shortcut`}
                      title="Clear shortcut"
                      onClick={() => {
                        saveCustomShortcut(field.key, null);
                        setShortcuts(getCustomShortcuts());
                        showSaved();
                      }}
                      className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-foreground-icon-tertiary transition-colors hover:bg-background-tertiary-hover hover:text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                    >
                      <RiCloseLine className="size-3.5" aria-hidden />
                    </button>
                  )}
                </div>
              </SettingsRow>
            );
          })}
        </SettingsCard>
      </div>

      <SettingsCard>
        <SettingsRow
          label="Full shortcuts reference"
          description="Browse navigation chords (G then S, G then K) and list actions."
        >
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiKeyboardLine}
              onClick={() => {
                close();
                window.dispatchEvent(new CustomEvent("open-shortcuts-help"));
              }}
            >
              View all
            </Button>
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiRestartLine}
              onClick={handleReset}
            >
              Reset
            </Button>
          </div>
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}
