"use client";

import { useNavigate } from "react-router-dom";
import { useOrganization, useUser } from "@clerk/react";
import {
  RiBuildingLine,
  RiExternalLinkLine,
  RiShieldUserLine,
} from "@remixicon/react";
import { Avatar } from "@/components/base/avatar/avatar";
import { Button } from "@/components/base/buttons/button";
import { useWorkspaceRole } from "@/hooks/useWorkspaceRole";
import { useSettingsModal } from "./settings-modal-context";
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionLabel,
} from "./settings-rows";

/**
 * Signed-in account summary card inside Preferences popup linking directly to
 * deep Clerk security/OAuth (`/settings?tab=profile`) and Workspace settings
 * (`/settings?tab=organization`) when permitted by RBAC.
 */
export function KririPreferencesAccount() {
  const navigate = useNavigate();
  const { close } = useSettingsModal();
  const { user } = useUser();
  const { organization } = useOrganization();
  const { role, roleDefinition, canViewWorkspaceSettings, isReadOnly } =
    useWorkspaceRole();

  const fullName =
    user?.fullName ||
    localStorage.getItem("kriri-user-fullname") ||
    "Signed-in user";
  const email =
    user?.primaryEmailAddress?.emailAddress ||
    user?.emailAddresses?.[0]?.emailAddress ||
    localStorage.getItem("kriri-user-email") ||
    "";
  const username =
    user?.username || localStorage.getItem("kriri-user-username") || "";
  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "U";
  const workspaceTitle = organization?.name || "Personal Workspace";

  const goToSettingsTab = (tab: string) => {
    close();
    navigate(`/settings?tab=${tab}`);
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex items-center gap-3.5 rounded-2xl bg-background-secondary-default p-4">
        <Avatar
          size="lg"
          color="neutral"
          src={user?.imageUrl || undefined}
          alt={fullName}
          initials={initials}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-headline-medium text-text-primary">
              {fullName}
            </span>
            <span className="inline-flex items-center rounded-full border border-border-button-default bg-background-primary-default px-2 py-0.5 text-caption-1-medium text-text-secondary">
              {role}
            </span>
          </div>
          {username && (
            <span className="truncate font-mono text-body-2-regular text-text-secondary">
              @{username}
            </span>
          )}
          {email && (
            <span className="truncate text-caption-1-regular text-text-tertiary">
              {email}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Identity & security</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label="Profile, connected accounts & MFA"
            description="Edit password, passkeys, connected Google/GitHub accounts, and sessions."
          >
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiShieldUserLine}
              trailingIcon={RiExternalLinkLine}
              onClick={() => goToSettingsTab("profile")}
            >
              Manage account
            </Button>
          </SettingsRow>
        </SettingsCard>
      </div>

      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Active workspace</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label={workspaceTitle}
            description={
              isReadOnly
                ? `${roleDefinition.shortDescription}`
                : `Your access: ${roleDefinition.shortDescription}`
            }
          >
            {canViewWorkspaceSettings ? (
              <Button
                variant="secondary"
                size="small"
                leadingIcon={RiBuildingLine}
                trailingIcon={RiExternalLinkLine}
                onClick={() => goToSettingsTab("organization")}
              >
                Workspace settings
              </Button>
            ) : (
              <span className="rounded-md bg-background-tertiary-default px-2 py-1 text-caption-1-medium text-text-secondary">
                {role} scope
              </span>
            )}
          </SettingsRow>
        </SettingsCard>
      </div>
    </div>
  );
}
