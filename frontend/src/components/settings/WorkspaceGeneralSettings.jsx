import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  RiCheckLine,
  RiDeleteBinLine,
  RiFileCopyLine,
  RiInformationLine,
  RiRestartLine,
  RiUpload2Line,
} from "@remixicon/react";
import { api } from "@/lib/api";
import { sileo } from "sileo";
import { playUiSound } from "@/lib/sound";
import { formatKririDate } from "@/lib/userPreferences";
import { ROLE_DEFINITIONS, WORKSPACE_ROLE_ORDER } from "@/lib/workspacePermissions";
import { Button } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { InputBase, TextField } from "@/components/base/input/input";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@/components/base/segmented-control/segmented-control";
import { Select, SelectItem } from "@/components/base/select/select";
import { Switch } from "@/components/base/switch/switch";
import { TextareaBase } from "@/components/base/textarea/textarea";
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionLabel,
  SettingsValueField,
} from "@/components/application/settings/settings-rows";

const TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

function formatTimezoneOffset(tz) {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      timeZoneName: "shortOffset",
    });
    const parts = formatter.formatToParts(now);
    const offset = parts.find((p) => p.type === "timeZoneName")?.value || "UTC";
    return `${tz} (${offset})`;
  } catch {
    return tz;
  }
}

export default function WorkspaceGeneralSettings({
  currentWorkspace,
  onWorkspaceUpdated,
  isAdminOrOwner = true,
  organization = null,
}) {
  const fileInputRef = useRef(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [slug, setSlug] = useState("");
  const [logoUrl, setLogoUrl] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [isLogoRemoved, setIsLogoRemoved] = useState(false);

  const [defaultProjectView, setDefaultProjectView] = useState("board");
  const [defaultTaskView, setDefaultTaskView] = useState("board");
  const [defaultTaskPriority, setDefaultTaskPriority] = useState("Medium");
  const [defaultProjectVisibility, setDefaultProjectVisibility] = useState("private");
  const [defaultMemberRole, setDefaultMemberRole] = useState("Member");
  const [notifyNewMembers, setNotifyNewMembers] = useState(true);
  const [notifyWorkspaceActivity, setNotifyWorkspaceActivity] = useState(true);
  const [defaultTaskStatus, setDefaultTaskStatus] = useState("Todo");
  const [issueKeyPrefix, setIssueKeyPrefix] = useState("");
  const [autoArchiveDays, setAutoArchiveDays] = useState("never");
  const [requireAssignee, setRequireAssignee] = useState(false);
  const [requireDueDate, setRequireDueDate] = useState(false);
  const [aiDefaultAccessMode, setAiDefaultAccessMode] = useState("read_write");

  const [defaultLanguage, setDefaultLanguage] = useState("en");
  const [defaultTimezone, setDefaultTimezone] = useState("UTC");

  const [isSaving, setIsSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [copiedId, setCopiedId] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState(false);

  const initializeFromWorkspace = useCallback(
    (ws) => {
      if (!ws) return;
      setName(ws.name || "");
      setDescription(ws.description || "");
      setSlug(ws.slug || "");
      setLogoUrl(ws.logo_url || organization?.imageUrl || null);
      setLogoPreview(null);
      setIsLogoRemoved(false);

      setDefaultProjectView(ws.default_project_view || "board");
      setDefaultTaskView(ws.default_task_view || "board");
      const rawWsPriority = String(ws.default_task_priority || "Medium").trim().toLowerCase();
      const priorityDisplayMap = {
        "no priority": "No priority",
        no_priority: "No priority",
        "no-priority": "No priority",
        none: "No priority",
        low: "Low",
        medium: "Medium",
        high: "High",
        urgent: "Urgent",
      };
      setDefaultTaskPriority(priorityDisplayMap[rawWsPriority] || "Medium");
      setDefaultProjectVisibility(ws.default_project_visibility || "private");
      setDefaultMemberRole(ws.default_member_role || "Member");
      setNotifyNewMembers(ws.notify_new_members !== false);
      setNotifyWorkspaceActivity(ws.notify_workspace_activity !== false);
      setDefaultTaskStatus(ws.default_task_status || "Todo");
      setIssueKeyPrefix(ws.issue_key_prefix || "");
      setAutoArchiveDays(ws.auto_archive_days ? String(ws.auto_archive_days) : "never");
      setRequireAssignee(Boolean(ws.require_assignee));
      setRequireDueDate(Boolean(ws.require_due_date));
      setAiDefaultAccessMode(
        ws.ai_default_access_mode === "read_only" ? "read_only" : "read_write",
      );

      setDefaultLanguage(ws.default_language || "en");
      setDefaultTimezone(ws.default_timezone || "UTC");

      setFieldErrors({});
    },
    [organization?.imageUrl],
  );

  useEffect(() => {
    if (currentWorkspace) {
      initializeFromWorkspace(currentWorkspace);
    }
  }, [currentWorkspace, initializeFromWorkspace]);

  const isDirty = useMemo(() => {
    if (!currentWorkspace) return false;
    const baseLogo = currentWorkspace.logo_url || organization?.imageUrl || null;
    const logoChanged = isLogoRemoved ? baseLogo !== null : logoPreview !== null;

    const rawWsPriority = String(currentWorkspace.default_task_priority || "Medium").trim().toLowerCase();
    const priorityDisplayMap = {
      "no priority": "No priority",
      no_priority: "No priority",
      "no-priority": "No priority",
      none: "No priority",
      low: "Low",
      medium: "Medium",
      high: "High",
      urgent: "Urgent",
    };
    const normalizedWsPriority = priorityDisplayMap[rawWsPriority] || "Medium";

    return (
      (!organization && name.trim() !== (currentWorkspace.name || "").trim()) ||
      (!organization && logoChanged) ||
      description.trim() !== (currentWorkspace.description || "").trim() ||
      defaultProjectView !== (currentWorkspace.default_project_view || "board") ||
      defaultTaskView !== (currentWorkspace.default_task_view || "board") ||
      defaultTaskPriority !== normalizedWsPriority ||
      defaultProjectVisibility !== (currentWorkspace.default_project_visibility || "private") ||
      defaultMemberRole !== (currentWorkspace.default_member_role || "Member") ||
      notifyNewMembers !== (currentWorkspace.notify_new_members !== false) ||
      notifyWorkspaceActivity !== (currentWorkspace.notify_workspace_activity !== false) ||
      defaultTaskStatus !== (currentWorkspace.default_task_status || "Todo") ||
      issueKeyPrefix.trim().toUpperCase() !== (currentWorkspace.issue_key_prefix || "").toUpperCase() ||
      autoArchiveDays !== (currentWorkspace.auto_archive_days ? String(currentWorkspace.auto_archive_days) : "never") ||
      requireAssignee !== Boolean(currentWorkspace.require_assignee) ||
      requireDueDate !== Boolean(currentWorkspace.require_due_date) ||
      aiDefaultAccessMode !== (currentWorkspace.ai_default_access_mode === "read_only" ? "read_only" : "read_write") ||
      defaultLanguage !== (currentWorkspace.default_language || "en") ||
      defaultTimezone !== (currentWorkspace.default_timezone || "UTC")
    );
  }, [
    currentWorkspace,
    organization,
    name,
    description,
    slug,
    logoPreview,
    isLogoRemoved,
    defaultProjectView,
    defaultTaskView,
    defaultTaskPriority,
    defaultProjectVisibility,
    defaultMemberRole,
    notifyNewMembers,
    notifyWorkspaceActivity,
    defaultTaskStatus,
    issueKeyPrefix,
    autoArchiveDays,
    requireAssignee,
    requireDueDate,
    aiDefaultAccessMode,
    defaultLanguage,
    defaultTimezone,
  ]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "You have unsaved changes. Are you sure you want to leave?";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const handleNameChange = (val) => {
    setName(val);
    setFieldErrors((prev) => ({ ...prev, name: null }));
  };

  const handleLogoFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (!validTypes.includes(file.type)) {
      sileo.error({
        title: "Unsupported Format",
        description: "Please upload a PNG, JPG, or WebP image.",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      sileo.error({
        title: "File Too Large",
        description: "Workspace logo cannot exceed 5MB.",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setLogoPreview(event.target.result);
      setIsLogoRemoved(false);
      playUiSound("pop");
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setLogoPreview(null);
    setLogoUrl(null);
    setIsLogoRemoved(true);
    playUiSound("delete");
  };

  const handleCopy = (text, type) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    playUiSound("copy");
    if (type === "id") {
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } else {
      setCopiedSlug(true);
      setTimeout(() => setCopiedSlug(false), 2000);
    }
    sileo.success({
      title: "Copied to clipboard",
      description: text,
    });
  };

  const handleSaveChanges = async () => {
    if (!isAdminOrOwner || !isDirty || isSaving) return;

    const errors = {};
    const trimmedName = name.trim();
    if (!organization && (trimmedName.length < 2 || trimmedName.length > 60)) {
      errors.name = "Workspace name must be between 2 and 60 characters.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      playUiSound("error");
      sileo.error({
        title: "Validation Error",
        description: "Please check the highlighted fields before saving.",
      });
      return;
    }

    setIsSaving(true);
    try {
      let finalLogoUrl = logoUrl;
      if (!organization) {
        if (isLogoRemoved) {
          await api.delete("/workspaces/current/logo");
          finalLogoUrl = null;
        } else if (logoPreview) {
          const logoRes = await api.post("/workspaces/current/logo", { image: logoPreview });
          if (logoRes?.logo_url) {
            finalLogoUrl = logoRes.logo_url;
          }
        }
      }

      const payload = {
        description: description.trim(),
        default_project_view: defaultProjectView,
        default_task_view: defaultTaskView,
        default_task_priority: defaultTaskPriority,
        default_project_visibility: defaultProjectVisibility,
        default_member_role: defaultMemberRole,
        notify_new_members: notifyNewMembers,
        notify_workspace_activity: notifyWorkspaceActivity,
        default_task_status: defaultTaskStatus,
        issue_key_prefix: issueKeyPrefix.trim().toUpperCase() || null,
        auto_archive_days: autoArchiveDays === "never" ? null : parseInt(autoArchiveDays, 10),
        require_assignee: requireAssignee,
        require_due_date: requireDueDate,
        ai_default_access_mode: aiDefaultAccessMode,
        default_language: defaultLanguage,
        default_timezone: defaultTimezone,
      };

      if (!organization) {
        payload.name = trimmedName;
        payload.logo_url = finalLogoUrl;
      }

      const updated = await api.patch("/workspaces/current", payload);

      if (typeof window !== "undefined") {
        if (defaultTimezone) localStorage.setItem("kriri-timezone", defaultTimezone);
        window.dispatchEvent(new Event("storage"));
      }

      playUiSound("success");
      sileo.success({
        title: "Settings Saved",
        description: "Workspace configuration has been successfully updated.",
      });

      if (onWorkspaceUpdated) {
        onWorkspaceUpdated(updated);
      }
      initializeFromWorkspace(updated);
    } catch (err) {
      console.error("Save workspace error:", err);
      const msg = err.message || "Failed to save workspace settings.";
      setFieldErrors((prev) => ({ ...prev, general: msg }));
      sileo.error({
        title: "Save Failed",
        description: msg,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const currentDisplayLogo = isLogoRemoved
    ? null
    : logoPreview || logoUrl || organization?.imageUrl;

  const languageOptions = [{ value: "en", label: "English (US)" }];
  const timezoneOptions = useMemo(
    () => TIMEZONES.map((tz) => ({ value: tz, label: formatTimezoneOffset(tz) })),
    [],
  );
  const taskPriorityOptions = [
    { value: "No priority", label: "No Priority" },
    { value: "Low", label: "Low" },
    { value: "Medium", label: "Medium" },
    { value: "High", label: "High" },
    { value: "Urgent", label: "Urgent" },
  ];
  const memberRoleOptions = [
    { value: "Member", label: "Member" },
    { value: "Viewer", label: "Viewer" },
    { value: "Guest", label: "Guest" },
    { value: "Admin", label: "Admin" },
  ];

  const effectiveRoleLabel = currentWorkspace?.role || "Member";

  return (
    <div className="flex w-full flex-col gap-6 pb-12">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-title-3-medium text-text-primary">Settings</h3>
        <p className="text-body-2-regular text-text-secondary">
          Configure workspace identity, regional standards, and default behaviors.
        </p>
      </div>

      {!isAdminOrOwner && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-status-yellow-background px-3.5 py-2.5 text-body-2-regular text-status-yellow-text">
          <RiInformationLine className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            You are viewing this workspace as a{" "}
            <span className="font-medium">{effectiveRoleLabel}</span>.{" "}
            {effectiveRoleLabel === "Guest"
              ? "Guest collaborators have scoped read-only access and cannot modify workspace settings."
              : effectiveRoleLabel === "Viewer"
              ? "Viewers have workspace-wide read-only access and cannot modify workspace settings."
              : "Administrative configuration settings are read-only."}
          </span>
        </div>
      )}

      {/* 1. Workspace Identity */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Workspace Identity</SettingsSectionLabel>
        <SettingsCard>
          {!organization && (
            <>
              <SettingsRow
                label="Workspace logo"
                description="PNG, JPG, or WebP up to 5 MB."
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-background-tertiary-default">
                    {currentDisplayLogo ? (
                      <img
                        src={currentDisplayLogo}
                        alt={name || "Workspace Logo"}
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="text-body-medium text-text-primary">
                        {name?.[0]?.toUpperCase() || "W"}
                      </span>
                    )}
                  </div>
                  {isAdminOrOwner && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleLogoFileSelect}
                        accept="image/png,image/jpeg,image/jpg,image/webp"
                        className="hidden"
                      />
                      <Button
                        variant="secondary"
                        size="small"
                        leadingIcon={RiUpload2Line}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {currentDisplayLogo ? "Replace" : "Upload"}
                      </Button>
                      {currentDisplayLogo && (
                        <Button
                          variant="secondary"
                          size="small"
                          iconOnly
                          leadingIcon={RiDeleteBinLine}
                          aria-label="Remove logo"
                          className="text-text-destructive"
                          onClick={handleRemoveLogo}
                        />
                      )}
                    </div>
                  )}
                </div>
              </SettingsRow>

              <SettingsRow
                label="Workspace name"
                description="Display name throughout Kriri."
              >
                <div className="flex w-full flex-col gap-1 sm:w-[240px]">
                  <TextField
                    aria-label="Workspace name"
                    value={name}
                    maxLength={60}
                    isDisabled={!isAdminOrOwner}
                    onChange={handleNameChange}
                  >
                    <InputBase size="small" placeholder="e.g. Engineering" />
                  </TextField>
                  {fieldErrors.name && (
                    <span className="text-caption-1-regular text-text-error-primary">
                      {fieldErrors.name}
                    </span>
                  )}
                </div>
              </SettingsRow>
            </>
          )}

          <SettingsRow
            label="Workspace description"
            description="Brief summary of this workspace's mission or team focus."
          >
            <div className="flex w-full flex-col gap-1 sm:w-[320px]">
              <TextField
                aria-label="Workspace description"
                value={description}
                maxLength={250}
                isDisabled={!isAdminOrOwner}
                onChange={setDescription}
              >
                <TextareaBase
                  size="small"
                  rows={3}
                  resize="none"
                  placeholder="Brief description of this workspace..."
                />
              </TextField>
              <span className="self-end font-mono text-caption-1-regular text-text-tertiary tabular-nums">
                {description.length}/250
              </span>
            </div>
          </SettingsRow>

          <SettingsRow
            label="Workspace URL & slug"
            description="Unique web address for your boards and tasks."
          >
            <div className="flex w-full items-center gap-1.5 sm:w-auto">
              <SettingsValueField
                muted
                className="w-full min-w-0 flex-1 font-mono sm:w-auto sm:max-w-[340px] sm:flex-none"
              >
                <span className="text-text-tertiary">kriri.app/</span>
                <span className="text-text-primary">{slug || currentWorkspace?.slug || "—"}</span>
              </SettingsValueField>
              <Button
                variant="secondary"
                size="small"
                iconOnly
                leadingIcon={copiedSlug ? RiCheckLine : RiFileCopyLine}
                aria-label="Copy workspace URL"
                onClick={() =>
                  handleCopy(`https://kriri.app/${slug || currentWorkspace?.slug || ""}`, "slug")
                }
              />
            </div>
          </SettingsRow>
        </SettingsCard>
      </div>

      {/* 2. Regional Settings */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-0.5">
          <SettingsSectionLabel>Regional Settings</SettingsSectionLabel>
          <p className="px-3 text-caption-1-regular text-text-tertiary">
            Date, time, and first day of week formats are set per user in Preferences (G S).
          </p>
        </div>
        <SettingsCard>
          <SettingsRow
            label="Default language"
            description="Language for automated summaries, notices, and UI labels."
          >
            <Select
              aria-label="Default language"
              size="sm"
              className="w-[220px]"
              isDisabled={!isAdminOrOwner}
              selectedKey={defaultLanguage}
              onSelectionChange={(key) => key && setDefaultLanguage(String(key))}
            >
              {languageOptions.map((opt) => (
                <SelectItem key={opt.value} id={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </Select>
          </SettingsRow>

          <SettingsRow
            label="Time zone"
            description="Aligns cycle boundaries, standups, and due dates."
          >
            <Select
              aria-label="Workspace time zone"
              size="sm"
              className="w-[220px]"
              isDisabled={!isAdminOrOwner}
              selectedKey={defaultTimezone}
              onSelectionChange={(key) => key && setDefaultTimezone(String(key))}
            >
              {timezoneOptions.map((opt) => (
                <SelectItem key={opt.value} id={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </Select>
          </SettingsRow>
        </SettingsCard>
      </div>

      {/* 3. Workspace Preferences */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Workspace Preferences</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label="Default project view"
            description="Initial layout when opening a workspace project."
          >
            <SegmentedControl
              aria-label="Default project view"
              isDisabled={!isAdminOrOwner}
              selectedKeys={new Set([defaultProjectView])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) setDefaultProjectView(String(first));
              }}
            >
              <SegmentedControlItem id="board">Board</SegmentedControlItem>
              <SegmentedControlItem id="list">List</SegmentedControlItem>
              <SegmentedControlItem id="timeline">Timeline</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Default task view"
            description="Standard presentation for task queues and backlogs."
          >
            <SegmentedControl
              aria-label="Default task view"
              isDisabled={!isAdminOrOwner}
              selectedKeys={new Set([defaultTaskView])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) setDefaultTaskView(String(first));
              }}
            >
              <SegmentedControlItem id="board">Board</SegmentedControlItem>
              <SegmentedControlItem id="list">List</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Default task priority"
            description="Urgency applied when none is specified."
          >
            <Select
              aria-label="Default task priority"
              size="sm"
              className="w-[168px]"
              isDisabled={!isAdminOrOwner}
              selectedKey={defaultTaskPriority}
              onSelectionChange={(key) => key && setDefaultTaskPriority(String(key))}
            >
              {taskPriorityOptions.map((opt) => (
                <SelectItem key={opt.value} id={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </Select>
          </SettingsRow>

          <SettingsRow
            label="Default project visibility"
            description="Controls whether new projects are invite-only or shared."
          >
            <SegmentedControl
              aria-label="Default project visibility"
              isDisabled={!isAdminOrOwner}
              selectedKeys={new Set([defaultProjectVisibility])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) setDefaultProjectVisibility(String(first));
              }}
            >
              <SegmentedControlItem id="private">Private</SegmentedControlItem>
              <SegmentedControlItem id="workspace">Workspace</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Default member role"
            description="Authority granted when teammates accept an invite."
          >
            <Select
              aria-label="Default member role"
              size="sm"
              className="w-[168px]"
              isDisabled={!isAdminOrOwner}
              selectedKey={defaultMemberRole}
              onSelectionChange={(key) => key && setDefaultMemberRole(String(key))}
            >
              {memberRoleOptions.map((opt) => (
                <SelectItem key={opt.value} id={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </Select>
          </SettingsRow>

          <SettingsRow
            label="New member notifications"
            description="Notify admins when someone joins or accepts an invite."
          >
            <Switch
              size="md"
              aria-label="New member notifications"
              isDisabled={!isAdminOrOwner}
              isSelected={notifyNewMembers}
              onChange={setNotifyNewMembers}
            />
          </SettingsRow>

          <SettingsRow
            label="Workspace activity notifications"
            description="Send cycle digests for key milestones and completions."
          >
            <Switch
              size="md"
              aria-label="Workspace activity notifications"
              isDisabled={!isAdminOrOwner}
              isSelected={notifyWorkspaceActivity}
              onChange={setNotifyWorkspaceActivity}
            />
          </SettingsRow>
        </SettingsCard>
      </div>

      {/* 4. Workflow Defaults & Issue Policies */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Workflow Defaults & Policies</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label="Default task status"
            description="Starting column assigned when new tasks are created without a status."
          >
            <SegmentedControl
              aria-label="Default task status"
              isDisabled={!isAdminOrOwner}
              selectedKeys={new Set([defaultTaskStatus])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) setDefaultTaskStatus(String(first));
              }}
            >
              <SegmentedControlItem id="Backlog">Backlog</SegmentedControlItem>
              <SegmentedControlItem id="Todo">Todo</SegmentedControlItem>
              <SegmentedControlItem id="In Progress">In Progress</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>

          <SettingsRow
            label="Issue key prefix"
            description="Optional 2–6 character prefix shown on task references (e.g. KRI-123)."
          >
            <div className="w-full sm:w-[168px]">
              <TextField
                aria-label="Issue key prefix"
                value={issueKeyPrefix}
                maxLength={6}
                isDisabled={!isAdminOrOwner}
                onChange={(val) =>
                  setIssueKeyPrefix(String(val || "").toUpperCase().replace(/[^A-Z0-9]/g, ""))
                }
              >
                <InputBase size="small" placeholder="KRI" className="font-mono uppercase" />
              </TextField>
            </div>
          </SettingsRow>

          <SettingsRow
            label="Auto-archive completed tasks"
            description="Automatically archive tasks after they remain Done for this window."
          >
            <Select
              aria-label="Auto-archive completed tasks"
              size="sm"
              className="w-[168px]"
              isDisabled={!isAdminOrOwner}
              selectedKey={autoArchiveDays}
              onSelectionChange={(key) => key && setAutoArchiveDays(String(key))}
            >
              <SelectItem id="never">Never</SelectItem>
              <SelectItem id="14">After 14 days</SelectItem>
              <SelectItem id="30">After 30 days</SelectItem>
              <SelectItem id="90">After 90 days</SelectItem>
            </Select>
          </SettingsRow>

          <SettingsRow
            label="Require assignee on new tasks"
            description="Prevent creating top-level tasks without assigning a teammate."
          >
            <Switch
              size="md"
              aria-label="Require assignee on new tasks"
              isDisabled={!isAdminOrOwner}
              isSelected={requireAssignee}
              onChange={setRequireAssignee}
            />
          </SettingsRow>

          <SettingsRow
            label="Require due date on new tasks"
            description="Ensure top-level tasks always have a target due date."
          >
            <Switch
              size="md"
              aria-label="Require due date on new tasks"
              isDisabled={!isAdminOrOwner}
              isSelected={requireDueDate}
              onChange={setRequireDueDate}
            />
          </SettingsRow>

          <SettingsRow
            label="Default AI access mode"
            description="Starting mode for members using Kriri Agent (Viewers remain read-only)."
          >
            <SegmentedControl
              aria-label="Default AI access mode"
              isDisabled={!isAdminOrOwner}
              selectedKeys={new Set([aiDefaultAccessMode])}
              onSelectionChange={(keys) => {
                const first = [...keys][0];
                if (first) setAiDefaultAccessMode(String(first));
              }}
            >
              <SegmentedControlItem id="read_only">Read-only</SegmentedControlItem>
              <SegmentedControlItem id="read_write">Read & write</SegmentedControlItem>
            </SegmentedControl>
          </SettingsRow>
        </SettingsCard>
      </div>

      {/* 5. Role Permissions Matrix (Read-only) */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Role Permissions Matrix</SettingsSectionLabel>
        <SettingsCard>
          {WORKSPACE_ROLE_ORDER.map((roleName) => {
            const def = ROLE_DEFINITIONS[roleName];
            return (
              <SettingsRow
                key={roleName}
                label={def.label}
                description={def.shortDescription}
              >
                <Chip
                  variant="caption"
                  color={
                    roleName === "Owner" || roleName === "Admin"
                      ? "blue"
                      : "neutral"
                  }
                  className={
                    roleName === "Viewer" || roleName === "Guest"
                      ? "border border-separator-border bg-background-primary-default text-text-secondary"
                      : undefined
                  }
                >
                  {def.scope}
                </Chip>
              </SettingsRow>
            );
          })}
        </SettingsCard>
      </div>

      {/* 6. Workspace Information */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Workspace Information</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow label="Workspace ID">
            <div className="flex items-center gap-1.5">
              <SettingsValueField muted className="w-[164px] font-mono">
                {currentWorkspace?.id || "—"}
              </SettingsValueField>
              {currentWorkspace?.id && (
                <Button
                  variant="secondary"
                  size="small"
                  iconOnly
                  leadingIcon={copiedId ? RiCheckLine : RiFileCopyLine}
                  aria-label="Copy workspace ID"
                  onClick={() => handleCopy(String(currentWorkspace.id), "id")}
                />
              )}
            </div>
          </SettingsRow>

          <SettingsRow label="Workspace type & tier">
            <SettingsValueField muted>
              {organization ? "Organization" : "Personal"} · {currentWorkspace?.plan || "Free"}
            </SettingsValueField>
          </SettingsRow>

          <SettingsRow label="Active members">
            <SettingsValueField muted>
              {currentWorkspace?.member_count || (organization?.membersCount ?? 1)} members
            </SettingsValueField>
          </SettingsRow>

          <SettingsRow label="Workspace owner">
            <SettingsValueField>
              {currentWorkspace?.owner_name ||
                currentWorkspace?.owner_email ||
                "Organization Admin"}
            </SettingsValueField>
          </SettingsRow>

          <SettingsRow label="Created date">
            <SettingsValueField muted className="font-mono">
              {currentWorkspace?.created_at
                ? formatKririDate(currentWorkspace.created_at)
                : "—"}
            </SettingsValueField>
          </SettingsRow>

          <SettingsRow label="Last configuration update">
            <SettingsValueField muted>
              {currentWorkspace?.updated_at
                ? formatKririDate(currentWorkspace.updated_at, "relative")
                : "Just now"}
            </SettingsValueField>
          </SettingsRow>
        </SettingsCard>
      </div>

      {/* 5. Sticky Save Bar */}
      {isDirty && isAdminOrOwner && (
        <div className="sticky bottom-4 z-30 flex items-center justify-between gap-4 rounded-2xl border border-border-button-default bg-background-secondary-default px-4 py-3 shadow-md">
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-accent-500" aria-hidden />
            <span className="text-body-medium text-text-primary">You have unsaved changes</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiRestartLine}
              disabled={isSaving}
              onClick={() => initializeFromWorkspace(currentWorkspace)}
            >
              Reset
            </Button>
            <Button
              variant="primary"
              size="small"
              leadingIcon={RiCheckLine}
              disabled={isSaving}
              loading={isSaving}
              onClick={handleSaveChanges}
            >
              {isSaving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
