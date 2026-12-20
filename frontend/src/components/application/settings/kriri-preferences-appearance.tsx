"use client";

import { useEffect, useState } from "react";
import {
  RiCheckLine,
  RiComputerLine,
  RiContrastDrop2Line,
  RiMoonLine,
  RiPaletteLine,
  RiSunLine,
} from "@remixicon/react";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Switch } from "@/components/base/switch/switch";
import { applyCustomThemeToRoot, useTheme } from "@/contexts/ThemeContext";
import { playUiSound } from "@/lib/sound";
import {
  ACCENT_PRESETS,
  applyPreferencesToDom,
  getColorNameFromHex,
  resolveAccentHex,
  syncStandardAccentFromHex,
} from "@/lib/userPreferences";
import { cx } from "@/utils/cx";
import { useSettingsModal } from "./settings-modal-context";
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionLabel,
} from "./settings-rows";

const THEME_MODES = [
  { id: "system", label: "System", icon: RiComputerLine },
  { id: "light", label: "Light", icon: RiSunLine },
  { id: "dark", label: "Dark", icon: RiMoonLine },
  { id: "custom", label: "Custom", icon: RiContrastDrop2Line },
] as const;

const DARK_FLAVORS = [
  { id: "default", label: "Default", hint: "Graphite zinc" },
  { id: "pure-black", label: "Pure Black", hint: "OLED pitch black" },
  { id: "midnight", label: "Midnight", hint: "Deep indigo navy" },
] as const;

const LIGHT_FLAVORS = [
  { id: "shaded", label: "Shaded", hint: "Elevated floating sidebar" },
  { id: "pure-white", label: "Pure White", hint: "Crisp monochrome white" },
] as const;

function ColorSwatchInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <label
      className={cx(
        "relative flex h-8 min-w-[116px] cursor-pointer items-center gap-2 rounded-lg border border-border-button-default",
        "bg-background-primary-default px-2.5 text-body-2-medium text-text-primary shadow-xs transition-colors",
        "hover:bg-background-primary-hover focus-within:ring-2 focus-within:ring-border-focus-ring",
      )}
    >
      <span
        className="size-3.5 shrink-0 rounded-full ring-1 ring-border-button-default"
        style={{ backgroundColor: value }}
      />
      <span className="font-mono text-caption-1-medium uppercase">{value}</span>
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  );
}

/**
 * Theme mode, Light/Dark flavor, static accent presets, and Custom Theme /
 * Sidebar controls backed directly by ThemeContext + userPreferences.js.
 */
export function KririPreferencesAppearance() {
  const { showSaved } = useSettingsModal();
  const {
    theme,
    effectiveTheme,
    onThemeChange,
    darkFlavor,
    setDarkFlavor,
    lightFlavor,
    setLightFlavor,
    saveCustomTheme,
  } = useTheme();

  const [accentColor, setAccentColor] = useState(
    () => localStorage.getItem("kriri-accent-color") || "indigo",
  );
  const [customAccentHex, setCustomAccentHex] = useState(
    () => localStorage.getItem("kriri-custom-accent-hex") || "#5e6ad2",
  );
  const [customThemeAccent, setCustomThemeAccent] = useState(
    () =>
      localStorage.getItem("kriri-custom-theme-accent") ||
      resolveAccentHex(
        localStorage.getItem("kriri-accent-color"),
        localStorage.getItem("kriri-custom-accent-hex"),
      ) ||
      "#5e6ad2",
  );
  const [customThemeBg, setCustomThemeBg] = useState(
    () => localStorage.getItem("kriri-custom-theme-bg") || "#191A22",
  );
  const [customThemeContrast, setCustomThemeContrast] = useState(
    () => Number(localStorage.getItem("kriri-custom-theme-contrast") || "30"),
  );
  const [customSidebarEnabled, setCustomSidebarEnabled] = useState(
    () => localStorage.getItem("kriri-custom-sidebar-enabled") === "true",
  );
  const [customSidebarAccent, setCustomSidebarAccent] = useState(
    () => localStorage.getItem("kriri-custom-sidebar-accent") || "#575AC6",
  );
  const [customSidebarBg, setCustomSidebarBg] = useState(
    () => localStorage.getItem("kriri-custom-sidebar-bg") || "#191A22",
  );
  const [customSidebarContrast, setCustomSidebarContrast] = useState(
    () => Number(localStorage.getItem("kriri-custom-sidebar-contrast") || "30"),
  );

  useEffect(() => {
    const sync = () => {
      const nextAccent = localStorage.getItem("kriri-accent-color") || "indigo";
      const nextCustomHex = localStorage.getItem("kriri-custom-accent-hex") || "#5e6ad2";
      setAccentColor(nextAccent);
      setCustomAccentHex(nextCustomHex);
      setCustomThemeAccent(
        localStorage.getItem("kriri-custom-theme-accent") ||
          resolveAccentHex(nextAccent, nextCustomHex),
      );
      setCustomThemeBg(localStorage.getItem("kriri-custom-theme-bg") || "#191A22");
      setCustomThemeContrast(Number(localStorage.getItem("kriri-custom-theme-contrast") || "30"));
      setCustomSidebarEnabled(localStorage.getItem("kriri-custom-sidebar-enabled") === "true");
      setCustomSidebarAccent(localStorage.getItem("kriri-custom-sidebar-accent") || "#575AC6");
      setCustomSidebarBg(localStorage.getItem("kriri-custom-sidebar-bg") || "#191A22");
      setCustomSidebarContrast(Number(localStorage.getItem("kriri-custom-sidebar-contrast") || "30"));
    };
    window.addEventListener("kriri-preferences-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("kriri-preferences-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const handleSelectAccentPreset = (id: string) => {
    const resolvedHex = resolveAccentHex(id, customAccentHex);
    setAccentColor(id);
    setCustomThemeAccent(resolvedHex);
    localStorage.setItem("kriri-accent-color", id);
    localStorage.setItem("kriri-custom-theme-accent", resolvedHex);
    applyPreferencesToDom();
    saveCustomTheme?.({ accentColor: id, customAccent: resolvedHex });
    playUiSound("toggle");
    showSaved();
  };

  const handleSelectCustomAccent = (hex: string) => {
    if (!hex) return;
    const synced = syncStandardAccentFromHex(hex);
    setAccentColor(synced.accentColor);
    setCustomAccentHex(synced.customAccentHex);
    setCustomThemeAccent(synced.hex);
    localStorage.setItem("kriri-custom-theme-accent", synced.hex);
    applyPreferencesToDom();
    saveCustomTheme?.({
      accentColor: synced.accentColor,
      customAccentHex: synced.customAccentHex,
      customAccent: synced.hex,
    });
    showSaved();
  };

  const updateCustomTheme = (updates: {
    accent?: string;
    bg?: string;
    contrast?: number;
    sidebarEnabled?: boolean;
    sidebarAccent?: string;
    sidebarBg?: string;
    sidebarContrast?: number;
  }) => {
    const nextAccent = updates.accent ?? customThemeAccent;
    const nextBg = updates.bg ?? customThemeBg;
    const nextContrast = updates.contrast ?? customThemeContrast;
    const nextSidebarEnabled = updates.sidebarEnabled ?? customSidebarEnabled;
    const nextSidebarAccent = updates.sidebarAccent ?? customSidebarAccent;
    const nextSidebarBg = updates.sidebarBg ?? customSidebarBg;
    const nextSidebarContrast = updates.sidebarContrast ?? customSidebarContrast;

    let syncedStandardAccent: ReturnType<typeof syncStandardAccentFromHex> | null = null;
    if (updates.accent !== undefined) {
      setCustomThemeAccent(nextAccent);
      localStorage.setItem("kriri-custom-theme-accent", nextAccent);
      syncedStandardAccent = syncStandardAccentFromHex(nextAccent);
      setAccentColor(syncedStandardAccent.accentColor);
      setCustomAccentHex(syncedStandardAccent.customAccentHex);
    }
    if (updates.bg !== undefined) {
      setCustomThemeBg(nextBg);
      localStorage.setItem("kriri-custom-theme-bg", nextBg);
    }
    if (updates.contrast !== undefined) {
      setCustomThemeContrast(nextContrast);
      localStorage.setItem("kriri-custom-theme-contrast", String(nextContrast));
    }
    if (updates.sidebarEnabled !== undefined) {
      setCustomSidebarEnabled(nextSidebarEnabled);
      localStorage.setItem("kriri-custom-sidebar-enabled", String(nextSidebarEnabled));
    }
    if (updates.sidebarAccent !== undefined) {
      setCustomSidebarAccent(nextSidebarAccent);
      localStorage.setItem("kriri-custom-sidebar-accent", nextSidebarAccent);
    }
    if (updates.sidebarBg !== undefined) {
      setCustomSidebarBg(nextSidebarBg);
      localStorage.setItem("kriri-custom-sidebar-bg", nextSidebarBg);
    }
    if (updates.sidebarContrast !== undefined) {
      setCustomSidebarContrast(nextSidebarContrast);
      localStorage.setItem("kriri-custom-sidebar-contrast", String(nextSidebarContrast));
    }

    saveCustomTheme?.({
      customAccent: nextAccent,
      ...(syncedStandardAccent
        ? {
            accentColor: syncedStandardAccent.accentColor,
            customAccentHex: syncedStandardAccent.customAccentHex,
          }
        : {}),
      customBg: nextBg,
      customContrast: nextContrast,
      sidebarEnabled: nextSidebarEnabled,
      sidebarAccent: nextSidebarAccent,
      sidebarBg: nextSidebarBg,
      sidebarContrast: nextSidebarContrast,
    });

    if (theme === "custom") {
      applyCustomThemeToRoot(document.documentElement, {
        accent: nextAccent,
        bg: nextBg,
        contrast: nextContrast,
        sidebarEnabled: nextSidebarEnabled,
        sidebarAccent: nextSidebarAccent,
        sidebarBg: nextSidebarBg,
        sidebarContrast: nextSidebarContrast,
      });
      if (updates.accent !== undefined) {
        applyPreferencesToDom("custom");
      }
    }
    showSaved();
  };

  const activeHex = resolveAccentHex(accentColor, customAccentHex);

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Theme</SettingsSectionLabel>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {THEME_MODES.map((item) => {
            const Icon = item.icon;
            const selected = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={(e) => {
                  onThemeChange(item.id, "eclipse", e.currentTarget);
                  showSaved();
                }}
                className={cx(
                  "flex cursor-pointer flex-col items-start gap-2 rounded-2xl border p-3 text-start transition-colors outline-none",
                  "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                  selected
                    ? "border-accent-500 bg-background-primary-default shadow-xs ring-1 ring-accent-500/40"
                    : "border-border-button-default bg-background-secondary-default hover:bg-background-secondary-hover",
                )}
              >
                <div className="flex w-full items-center justify-between">
                  <Icon
                    className={cx(
                      "size-4",
                      selected ? "text-text-primary" : "text-foreground-icon-secondary",
                    )}
                    aria-hidden
                  />
                  {selected && (
                    <span className="flex size-4 items-center justify-center rounded-full bg-accent-500 text-white">
                      <RiCheckLine className="size-3" aria-hidden />
                    </span>
                  )}
                </div>
                <span className="text-body-medium text-text-primary">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {(theme === "dark" || (theme === "system" && effectiveTheme === "dark")) && (
        <div className="flex flex-col gap-2">
          <SettingsSectionLabel>Dark appearance</SettingsSectionLabel>
          <SettingsCard>
            <SettingsRow
              label="Dark flavor"
              description={
                DARK_FLAVORS.find((f) => f.id === darkFlavor)?.hint || "Dark palette tone"
              }
            >
              <SegmentedControl
                aria-label="Dark flavor"
                selectedKeys={new Set([darkFlavor])}
                onSelectionChange={(keys) => {
                  const first = [...keys][0];
                  if (first) {
                    setDarkFlavor(String(first));
                    showSaved();
                  }
                }}
              >
                {DARK_FLAVORS.map((flavor) => (
                  <SegmentedControlItem key={flavor.id} id={flavor.id}>
                    {flavor.label}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </SettingsRow>
          </SettingsCard>
        </div>
      )}

      {(theme === "light" || (theme === "system" && effectiveTheme === "light")) && (
        <div className="flex flex-col gap-2">
          <SettingsSectionLabel>Light appearance</SettingsSectionLabel>
          <SettingsCard>
            <SettingsRow
              label="Light flavor"
              description={
                LIGHT_FLAVORS.find((f) => f.id === lightFlavor)?.hint || "Light palette tone"
              }
            >
              <SegmentedControl
                aria-label="Light flavor"
                selectedKeys={new Set([lightFlavor])}
                onSelectionChange={(keys) => {
                  const first = [...keys][0];
                  if (first) {
                    setLightFlavor(String(first));
                    showSaved();
                  }
                }}
              >
                {LIGHT_FLAVORS.map((flavor) => (
                  <SegmentedControlItem key={flavor.id} id={flavor.id}>
                    {flavor.label}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </SettingsRow>
          </SettingsCard>
        </div>
      )}

      {theme !== "custom" ? (
        <div className="flex flex-col gap-2">
          <SettingsSectionLabel>Accent color</SettingsSectionLabel>
          <SettingsCard>
            <SettingsRow
              label="Static accent"
              description={`${
                ACCENT_PRESETS.find((p) => p.id === accentColor)?.name ||
                `Custom (${getColorNameFromHex(activeHex)})`
              } stays consistent across Light and Dark modes.`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {ACCENT_PRESETS.map((preset) => {
                  const selected = accentColor === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.name}
                      aria-label={preset.name}
                      aria-pressed={selected}
                      onClick={() => handleSelectAccentPreset(preset.id)}
                      className={cx(
                        "flex size-6 cursor-pointer items-center justify-center rounded-full transition-transform outline-none",
                        "focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2",
                        selected && "ring-2 ring-text-primary ring-offset-2 ring-offset-background-secondary-default",
                      )}
                      style={{ backgroundColor: preset.hex }}
                    >
                      {selected && <RiCheckLine className="size-3.5 text-white drop-shadow-xs" aria-hidden />}
                    </button>
                  );
                })}
                <label
                  title="Pick custom accent color"
                  className={cx(
                    "relative flex size-6 cursor-pointer items-center justify-center rounded-full border border-border-button-default bg-background-primary-default text-text-secondary transition-colors",
                    "hover:bg-background-primary-hover focus-within:ring-2 focus-within:ring-border-focus-ring",
                    accentColor === "custom" &&
                      "ring-2 ring-text-primary ring-offset-2 ring-offset-background-secondary-default",
                  )}
                  style={accentColor === "custom" ? { backgroundColor: customAccentHex } : undefined}
                >
                  {accentColor !== "custom" ? (
                    <RiPaletteLine className="size-3.5" aria-hidden />
                  ) : (
                    <RiCheckLine className="size-3.5 text-white drop-shadow-xs" aria-hidden />
                  )}
                  <input
                    type="color"
                    aria-label="Custom accent color"
                    value={customAccentHex}
                    onChange={(e) => handleSelectCustomAccent(e.target.value)}
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </SettingsRow>
          </SettingsCard>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <SettingsSectionLabel>Custom theme colors</SettingsSectionLabel>
          <SettingsCard>
            <SettingsRow label="Workspace accent" description="Primary highlight and focus color.">
              <ColorSwatchInput
                label="Workspace accent"
                value={customThemeAccent}
                onChange={(hex) => updateCustomTheme({ accent: hex })}
              />
            </SettingsRow>

            <SettingsRow label="Workspace background" description="Base canvas color across views.">
              <ColorSwatchInput
                label="Workspace background"
                value={customThemeBg}
                onChange={(hex) => updateCustomTheme({ bg: hex })}
              />
            </SettingsRow>

            <SettingsRow
              label={`Surface contrast (${customThemeContrast}%)`}
              description="Balance between elevated cards and canvas background."
            >
              <input
                type="range"
                aria-label="Workspace surface contrast"
                min={0}
                max={100}
                value={customThemeContrast}
                onChange={(e) => updateCustomTheme({ contrast: Number(e.target.value) })}
                className="w-36 cursor-pointer accent-accent-500"
              />
            </SettingsRow>

            <SettingsRow
              label="Custom sidebar theme"
              description="Apply an independent background, accent, and contrast to the sidebar."
            >
              <Switch
                size="sm"
                aria-label="Custom sidebar theme"
                isSelected={customSidebarEnabled}
                onChange={(next) => updateCustomTheme({ sidebarEnabled: next })}
              />
            </SettingsRow>

            {customSidebarEnabled && (
              <>
                <SettingsRow label="Sidebar accent" description="Active item tint inside the sidebar.">
                  <ColorSwatchInput
                    label="Sidebar accent"
                    value={customSidebarAccent}
                    onChange={(hex) => updateCustomTheme({ sidebarAccent: hex })}
                  />
                </SettingsRow>
                <SettingsRow label="Sidebar background" description="Dedicated rail surface color.">
                  <ColorSwatchInput
                    label="Sidebar background"
                    value={customSidebarBg}
                    onChange={(hex) => updateCustomTheme({ sidebarBg: hex })}
                  />
                </SettingsRow>
                <SettingsRow
                  label={`Sidebar contrast (${customSidebarContrast}%)`}
                  description="Row hover and hairline divider contrast."
                >
                  <input
                    type="range"
                    aria-label="Sidebar contrast"
                    min={0}
                    max={100}
                    value={customSidebarContrast}
                    onChange={(e) =>
                      updateCustomTheme({ sidebarContrast: Number(e.target.value) })
                    }
                    className="w-36 cursor-pointer accent-accent-500"
                  />
                </SettingsRow>
              </>
            )}
          </SettingsCard>
        </div>
      )}
    </div>
  );
}
