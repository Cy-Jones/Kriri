"use client";

import { useEffect, useState } from "react";
import { RiDeleteBinLine, RiRestartLine, RiVolumeUpLine } from "@remixicon/react";
import { clearApiCache } from "@/lib/api";
import { persistSoundVolume } from "@/lib/audio-context";
import { sileo } from "sileo";
import { Button } from "@/components/base/buttons/button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { Switch } from "@/components/base/switch/switch";
import { playUiSound } from "@/lib/sound";
import {
  getExtendedPreferences,
  resetExtendedPreferences,
  setExtendedPreference,
} from "@/lib/userPreferences";
import { useSettingsModal } from "./settings-modal-context";
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionLabel,
} from "./settings-rows";

const STARTUP_VIEWS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "inbox", label: "Inbox" },
  { id: "tasks", label: "Issues" },
  { id: "kanban", label: "Board" },
  { id: "projects", label: "Projects" },
  { id: "agent", label: "Agent" },
];

const CALENDAR_ORDERS = [
  { id: "dd/mm/yyyy", label: "DD/MM/YYYY" },
  { id: "mm/dd/yyyy", label: "MM/DD/YYYY" },
  { id: "yyyy-mm-dd", label: "YYYY-MM-DD" },
];

/**
 * Personal workflow, formatting, density, and feedback preferences inside the
 * BoardUI SettingsModal. Writes through userPreferences.js so DOM attributes
 * and `/settings` views stay reactive in real time.
 */
export function KririPreferencesGeneral() {
  const { showSaved } = useSettingsModal();
  const [prefs, setPrefs] = useState(() => getExtendedPreferences());

  useEffect(() => {
    const sync = () => setPrefs(getExtendedPreferences());
    window.addEventListener("kriri-preferences-changed", sync);
    window.addEventListener("kriri-sound-settings-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("kriri-preferences-changed", sync);
      window.removeEventListener("kriri-sound-settings-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const updateField = (field: string, value: string | boolean) => {
    if (field === "soundVolume") {
      persistSoundVolume(Number(value));
    }
    const next = setExtendedPreference(field, value);
    setPrefs(next);
    if (field === "soundVolume") {
      playUiSound("select");
    }
    showSaved();
  };

  const handleReset = () => {
    persistSoundVolume(1);
    setPrefs(resetExtendedPreferences());
    showSaved();
  };

  const handleClearCache = () => {
    clearApiCache();
    playUiSound("delete");
    sileo.success({
      title: "Local cache cleared",
      description: "Cached workspace data was refreshed without signing you out.",
    });
    showSaved();
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Workspace & Display</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label="Startup view"
            description="Page opened automatically when starting a session."
          >
            <Select
              aria-label="Startup view"
              size="sm"
              className="w-[168px]"
              selectedKey={prefs.defaultView}
              onSelectionChange={(key) => {
                if (key) updateField("defaultView", String(key));
              }}
            >
              {STARTUP_VIEWS.map((view) => (
                <SelectItem key={view.id} id={view.id}>
                  {view.label}
                </SelectItem>
              ))}
            </Select>
          </SettingsRow>

          <SettingsRow
            label="Member name format"
            description="How teammates appear across issues, comments, and assignees."
          >
            <SegmentedControl
              aria-label="Member name format"
              selectedKeys={new Set([prefs.nameFormat])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) updateField("nameFormat", String(first));
              }}
            >
              <SegmentedControlItem id="full">Full name</SegmentedControlItem>
              <SegmentedControlItem id="username">@handle</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Interface density"
            description="Spacing and row height across issue lists and tables."
          >
            <SegmentedControl
              aria-label="Interface density"
              selectedKeys={new Set([prefs.density])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) updateField("density", String(first));
              }}
            >
              <SegmentedControlItem id="comfortable">Comfortable</SegmentedControlItem>
              <SegmentedControlItem id="compact">Compact</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Interface scale"
            description="Adjust base typography and control sizing across views."
          >
            <SegmentedControl
              aria-label="Interface scale"
              selectedKeys={new Set([prefs.interfaceScale])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) updateField("interfaceScale", String(first));
              }}
            >
              <SegmentedControlItem id="90%">90%</SegmentedControlItem>
              <SegmentedControlItem id="100%">100%</SegmentedControlItem>
              <SegmentedControlItem id="110%">110%</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Remember last active view"
            description="Restore your previous Tasks or Projects layout when returning."
          >
            <Switch
              size="sm"
              aria-label="Remember last active view"
              isSelected={Boolean(prefs.rememberLastView)}
              onChange={(next) => updateField("rememberLastView", next)}
            />
          </SettingsRow>

          <SettingsRow
            label="Personal Tasks view"
            description="Override the workspace default for your own Tasks screen."
          >
            <SegmentedControl
              aria-label="Personal Tasks view"
              selectedKeys={new Set([prefs.defaultTasksViewOverride || "workspace"])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) updateField("defaultTasksViewOverride", String(first));
              }}
            >
              <SegmentedControlItem id="workspace">Default</SegmentedControlItem>
              <SegmentedControlItem id="board">Board</SegmentedControlItem>
              <SegmentedControlItem id="list">List</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Personal Projects view"
            description="Override the workspace default for your own Projects screen."
          >
            <SegmentedControl
              aria-label="Personal Projects view"
              selectedKeys={new Set([prefs.defaultProjectsViewOverride || "workspace"])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) updateField("defaultProjectsViewOverride", String(first));
              }}
            >
              <SegmentedControlItem id="workspace">Default</SegmentedControlItem>
              <SegmentedControlItem id="board">Board</SegmentedControlItem>
              <SegmentedControlItem id="list">List</SegmentedControlItem>
              <SegmentedControlItem id="timeline">Timeline</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>
        </SettingsCard>
      </div>

      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Date & Time</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label="First day of week"
            description="Starting column for calendars and sprint date pickers."
          >
            <SegmentedControl
              aria-label="First day of week"
              selectedKeys={new Set([prefs.firstDayOfWeek])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) updateField("firstDayOfWeek", String(first));
              }}
            >
              <SegmentedControlItem id="monday">Monday</SegmentedControlItem>
              <SegmentedControlItem id="sunday">Sunday</SegmentedControlItem>
              <SegmentedControlItem id="saturday">Saturday</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Time format"
            description="Timestamps in issue comments, inbox, and activity logs."
          >
            <SegmentedControl
              aria-label="Time format"
              selectedKeys={new Set([prefs.timeFormat])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) updateField("timeFormat", String(first));
              }}
            >
              <SegmentedControlItem id="12h">12h</SegmentedControlItem>
              <SegmentedControlItem id="24h">24h</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Date display"
            description="Show relative labels (Today, 2d ago) or calendar dates."
          >
            <SegmentedControl
              aria-label="Date display"
              selectedKeys={new Set([prefs.dateFormat])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) updateField("dateFormat", String(first));
              }}
            >
              <SegmentedControlItem id="relative">Relative</SegmentedControlItem>
              <SegmentedControlItem id="absolute">Calendar</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Calendar date order"
            description="Numeric format used for absolute dates and tooltips."
          >
            <Select
              aria-label="Calendar date order"
              size="sm"
              className="w-[168px]"
              selectedKey={prefs.calendarDateOrder}
              onSelectionChange={(key) => {
                if (key) updateField("calendarDateOrder", String(key));
              }}
            >
              {CALENDAR_ORDERS.map((fmt) => (
                <SelectItem key={fmt.id} id={fmt.id}>
                  {fmt.label}
                </SelectItem>
              ))}
            </Select>
          </SettingsRow>
        </SettingsCard>
      </div>

      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Behavior & Feedback</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label="Sound effects"
            description="Subtle tactile chimes for status updates, saves, and inbox alerts."
          >
            <div className="flex items-center gap-2.5">
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiVolumeUpLine}
                onClick={() => playUiSound("success")}
              >
                Test
              </Button>
              <Switch
                size="sm"
                aria-label="Sound effects"
                isSelected={Boolean(prefs.soundEffects)}
                onChange={(next) => updateField("soundEffects", next)}
              />
            </div>
          </SettingsRow>

          <SettingsRow
            label="Sound volume"
            description="Output level for synthesized Kriri UI sounds."
          >
            <SegmentedControl
              aria-label="Sound volume"
              isDisabled={!prefs.soundEffects}
              selectedKeys={new Set([String(prefs.soundVolume || "1")])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) updateField("soundVolume", String(first));
              }}
            >
              <SegmentedControlItem id="0.25">25%</SegmentedControlItem>
              <SegmentedControlItem id="0.5">50%</SegmentedControlItem>
              <SegmentedControlItem id="0.75">75%</SegmentedControlItem>
              <SegmentedControlItem id="1">100%</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Default Inbox snooze"
            description="Preferred snooze duration highlighted inside Inbox triage menus."
          >
            <Select
              aria-label="Default Inbox snooze"
              size="sm"
              className="w-[168px]"
              selectedKey={prefs.defaultSnoozePreset || "later_today"}
              onSelectionChange={(key) => {
                if (key) updateField("defaultSnoozePreset", String(key));
              }}
            >
              <SelectItem id="later_today">Later today (3h)</SelectItem>
              <SelectItem id="tomorrow">Tomorrow (9 AM)</SelectItem>
              <SelectItem id="next_week">Next week (7d)</SelectItem>
            </Select>
          </SettingsRow>

          <SettingsRow
            label="Fluid animations"
            description="Enable motion transitions across panels, menus, and status shifts."
          >
            <Switch
              size="sm"
              aria-label="Fluid animations"
              isSelected={Boolean(prefs.fluidAnimations)}
              onChange={(next) => updateField("fluidAnimations", next)}
            />
          </SettingsRow>

          <SettingsRow
            label="Enhanced focus rings"
            description="High-contrast keyboard focus outlines across inputs and controls."
          >
            <Switch
              size="sm"
              aria-label="Enhanced focus rings"
              isSelected={Boolean(prefs.enhancedFocus)}
              onChange={(next) => updateField("enhancedFocus", next)}
            />
          </SettingsRow>

          <SettingsRow
            label="Open external links in new tab"
            description="Open external issue references and documentation in a separate tab."
          >
            <Switch
              size="sm"
              aria-label="Open external links in new tab"
              isSelected={Boolean(prefs.openLinksInNewTab)}
              onChange={(next) => updateField("openLinksInNewTab", next)}
            />
          </SettingsRow>
        </SettingsCard>
      </div>

      <SettingsCard>
        <SettingsRow
          label="Clear local cache"
          description="Drop cached workspace lists and view state without signing out."
        >
          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiDeleteBinLine}
            onClick={handleClearCache}
          >
            Clear cache
          </Button>
        </SettingsRow>
        <SettingsRow
          label="Restore defaults"
          description="Reset general display, date/time, and feedback preferences."
        >
          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiRestartLine}
            onClick={handleReset}
          >
            Reset
          </Button>
        </SettingsRow>
      </SettingsCard>
    </div>
  );
}
