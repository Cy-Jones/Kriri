"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/react";
import { Switch } from "@/components/base/switch/switch";
import {
  getNotificationPreferences,
  setNotificationPreference,
} from "@/lib/userPreferences";
import { useSettingsModal } from "./settings-modal-context";
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionLabel,
} from "./settings-rows";

/**
 * Delivery channel and activity trigger notification preferences inside the
 * BoardUI SettingsModal.
 */
export function KririPreferencesNotifications() {
  const { showSaved } = useSettingsModal();
  const { user } = useUser();
  const [prefs, setPrefs] = useState(() => getNotificationPreferences());

  const primaryEmail =
    user?.primaryEmailAddress?.emailAddress ||
    user?.emailAddresses?.[0]?.emailAddress ||
    localStorage.getItem("kriri-user-email") ||
    "your email";

  const handleSlug =
    user?.username || user?.firstName?.toLowerCase() || "you";

  useEffect(() => {
    const sync = () => setPrefs(getNotificationPreferences());
    window.addEventListener("kriri-notifications-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("kriri-notifications-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const togglePref = async (field: string, nextValue: boolean) => {
    const next = setNotificationPreference(field, nextValue);
    setPrefs(next);
    showSaved();
    if (
      field === "desktopAlerts" &&
      nextValue &&
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore permission prompt cancellation
      }
    }
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Delivery channels</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label="Desktop toast alerts"
            description="Display browser alerts for real-time mentions and assignments."
          >
            <Switch
              size="sm"
              aria-label="Desktop toast alerts"
              isSelected={Boolean(prefs.desktopAlerts)}
              onChange={(next) => togglePref("desktopAlerts", next)}
            />
          </SettingsRow>

          <SettingsRow
            label="Email notifications"
            description={`Send issue digests and assignments to ${primaryEmail}.`}
          >
            <Switch
              size="sm"
              aria-label="Email notifications"
              isSelected={Boolean(prefs.emailNotifications)}
              onChange={(next) => togglePref("emailNotifications", next)}
            />
          </SettingsRow>

          <SettingsRow
            label="Email only when inactive"
            description="Only send email alerts after 15 minutes of inactivity in Kriri."
          >
            <Switch
              size="sm"
              aria-label="Email only when inactive"
              isDisabled={!prefs.emailNotifications}
              isSelected={Boolean(prefs.emailOnlyInactive)}
              onChange={(next) => togglePref("emailOnlyInactive", next)}
            />
          </SettingsRow>
        </SettingsCard>
      </div>

      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Activity triggers</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label="Assignments & reassignments"
            description="Notify when an issue, task, or project lead role is assigned to you."
          >
            <Switch
              size="sm"
              aria-label="Assignments and reassignments"
              isSelected={Boolean(prefs.notifyAssignments)}
              onChange={(next) => togglePref("notifyAssignments", next)}
            />
          </SettingsRow>

          <SettingsRow
            label="Mentions & replies"
            description={`Notify when someone mentions @${handleSlug} or replies to your threads.`}
          >
            <Switch
              size="sm"
              aria-label="Mentions and replies"
              isSelected={Boolean(prefs.notifyMentions)}
              onChange={(next) => togglePref("notifyMentions", next)}
            />
          </SettingsRow>

          <SettingsRow
            label="Status & completion changes"
            description="Notify when issues you created, follow, or own change status."
          >
            <Switch
              size="sm"
              aria-label="Status and completion changes"
              isSelected={Boolean(prefs.notifyStatusChanges)}
              onChange={(next) => togglePref("notifyStatusChanges", next)}
            />
          </SettingsRow>

          <SettingsRow
            label="Project & cycle milestones"
            description="Weekly progress digests, milestone deadlines, and roadmap updates."
          >
            <Switch
              size="sm"
              aria-label="Project and cycle milestones"
              isSelected={Boolean(prefs.notifyMilestones)}
              onChange={(next) => togglePref("notifyMilestones", next)}
            />
          </SettingsRow>
        </SettingsCard>
      </div>
    </div>
  );
}
