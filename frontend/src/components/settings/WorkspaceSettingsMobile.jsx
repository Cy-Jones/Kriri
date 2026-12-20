import { useState, useEffect, useMemo } from "react";
import { useOrganization, useUser, useClerk } from "@clerk/react";
import { useNavigate } from "react-router-dom";
import {
  RiArrowRightSLine,
  RiCheckLine,
  RiCloseLine,
  RiPencilLine,
} from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import ConfirmModal from "@/components/ConfirmModal";
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionLabel,
} from "@/components/application/settings/settings-rows";
import { api } from "@/lib/api";
import { sileo } from "sileo";
import { playUiSound } from "@/lib/sound";

/**
 * Mobile Workspace Settings styled 1:1 with BoardUI's Preferences screen
 * (`SettingsSectionLabel` + `SettingsCard` + `SettingsRow`).
 * Desktop continues to render Clerk's `<OrganizationProfile>`.
 */
export default function WorkspaceSettingsMobile({
  currentWorkspace: propWorkspace,
  onWorkspaceUpdated,
  isAdminOrOwner: propIsAdminOrOwner,
}) {
  const { organization, membership } = useOrganization();
  const { user } = useUser();
  const { setActive, openCreateOrganization } = useClerk();
  const navigate = useNavigate();

  const [fetchedWorkspace, setFetchedWorkspace] = useState(null);
  const currentWorkspace = propWorkspace || fetchedWorkspace;
  const [members, setMembers] = useState([]);

  const [isEditingName, setIsEditingName] = useState(false);
  const [orgName, setOrgName] = useState(
    organization?.name || currentWorkspace?.name || ""
  );
  const [isSavingName, setIsSavingName] = useState(false);

  const [isLeaveOpen, setIsLeaveOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [selectedNewOwnerId, setSelectedNewOwnerId] = useState("");

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const nextName = organization?.name || currentWorkspace?.name;
    if (nextName && !isEditingName) setOrgName(nextName);
  }, [organization?.name, currentWorkspace?.name, isEditingName]);

  useEffect(() => {
    if (!propWorkspace) {
      api
        .get("/workspaces/current")
        .then((data) => {
          if (data) setFetchedWorkspace(data);
        })
        .catch(() => {});
    }
    if (organization?.id) {
      api
        .get(`/workspaces/${organization.id}/members`)
        .then((data) => setMembers(Array.isArray(data) ? data : []))
        .catch(() => {});
    }
  }, [organization?.id, propWorkspace]);

  const roleLabel = useMemo(() => {
    const raw = (
      membership?.role ||
      currentWorkspace?.role ||
      ""
    ).toLowerCase();
    if (
      raw.includes("owner") ||
      (currentWorkspace?.owner_id &&
        (String(currentWorkspace.owner_id) === String(user?.id) ||
          String(currentWorkspace.owner_id) ===
            String(user?.publicMetadata?.userId)))
    ) {
      return "Owner";
    }
    if (raw.includes("admin")) return "Admin";
    if (raw.includes("manager") || raw.includes("lead")) return "Manager";
    if (raw.includes("viewer")) return "Viewer";
    if (raw.includes("guest")) return "Guest";
    return "Member";
  }, [membership?.role, currentWorkspace, user]);

  const isOwner = roleLabel === "Owner";
  const canManage =
    propIsAdminOrOwner ?? (roleLabel === "Owner" || roleLabel === "Admin");

  const wsName = organization?.name || currentWorkspace?.name || "Workspace";
  const wsInitial = wsName.trim().charAt(0).toUpperCase() || "W";
  const memberCount =
    members.length || organization?.membersCount || 1;

  const eligibleNewOwners = useMemo(() => {
    const email =
      user?.primaryEmailAddress?.emailAddress ||
      user?.emailAddresses?.[0]?.emailAddress ||
      "";
    return members.filter(
      (m) =>
        String(m.id) !== String(currentWorkspace?.owner_id) &&
        m.email?.toLowerCase() !== email.toLowerCase() &&
        (!user?.id || m.clerk_user_id !== user.id)
    );
  }, [members, currentWorkspace?.owner_id, user]);

  const handleSaveName = async () => {
    const trimmed = orgName.trim();
    if (!trimmed || trimmed === wsName) {
      setIsEditingName(false);
      return;
    }
    setIsSavingName(true);
    try {
      if (organization?.update) {
        await organization.update({ name: trimmed });
      }
      const updated = await api.patch("/workspaces/current", { name: trimmed });
      if (updated) {
        setFetchedWorkspace(updated);
        onWorkspaceUpdated?.(updated);
      }
      playUiSound("success");
      sileo.success({ title: "Workspace updated", description: trimmed });
      setIsEditingName(false);
    } catch (err) {
      sileo.error({
        title: "Failed to rename workspace",
        description: err?.message || "Please try again.",
      });
    } finally {
      setIsSavingName(false);
    }
  };

  const handleConfirmLeave = async () => {
    if (!organization) return;
    if (isOwner && eligibleNewOwners.length > 0 && !selectedNewOwnerId) {
      sileo.error({
        title: "Select a new owner",
        description: "Choose a team member before leaving.",
      });
      return;
    }
    setIsLeaving(true);
    try {
      if (isOwner && selectedNewOwnerId) {
        await api.post(`/workspaces/${organization.id}/transfer-ownership`, {
          new_owner_id: selectedNewOwnerId,
        });
      }
      await api.post(`/workspaces/${organization.id}/leave`);
      if (setActive) await setActive({ organization: null });
      playUiSound("success");
      sileo.success({ title: "Left workspace", description: wsName });
      setIsLeaveOpen(false);
      navigate("/dashboard");
    } catch (err) {
      sileo.error({
        title: "Could not leave workspace",
        description: err?.message || "Please try again.",
      });
    } finally {
      setIsLeaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!organization) return;
    setIsDeleting(true);
    try {
      await api.delete(`/workspaces/${organization.id}`);
      if (setActive) await setActive({ organization: null });
      playUiSound("success");
      sileo.success({ title: "Organization deleted", description: wsName });
      setIsDeleteOpen(false);
      navigate("/dashboard");
    } catch (err) {
      sileo.error({
        title: "Could not delete organization",
        description: err?.message || "Please try again.",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-[calc(env(safe-area-inset-bottom,0px)+32px)]">
      {/* Identity Section */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>General</SettingsSectionLabel>
        <SettingsCard>
          <div className="flex min-h-[64px] w-full items-center justify-between gap-3 border-b border-separator-border py-3 pe-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {organization?.imageUrl ? (
                <img
                  src={organization.imageUrl}
                  alt={wsName}
                  className="size-10 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-500 text-body-semibold text-white">
                  {wsInitial}
                </div>
              )}
              <div className="min-w-0 flex-1">
                {isEditingName ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      autoFocus
                      type="text"
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSaveName();
                        if (e.key === "Escape") {
                          setOrgName(wsName);
                          setIsEditingName(false);
                        }
                      }}
                      className="h-8 min-w-0 flex-1 rounded-lg border border-border-button-default bg-background-primary-default px-2.5 text-body-2-medium text-text-primary outline-none focus:border-border-focus-ring"
                    />
                    <button
                      type="button"
                      disabled={isSavingName}
                      onClick={handleSaveName}
                      aria-label="Save name"
                      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-accent-500 text-white"
                    >
                      <RiCheckLine className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOrgName(wsName);
                        setIsEditingName(false);
                      }}
                      aria-label="Cancel"
                      className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border-button-default bg-background-primary-default text-text-secondary"
                    >
                      <RiCloseLine className="size-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="truncate text-body-medium text-text-primary">
                      {wsName}
                    </p>
                    <p className="text-body-2-regular text-text-secondary">
                      {memberCount} {memberCount === 1 ? "member" : "members"} ·{" "}
                      {roleLabel}
                    </p>
                  </>
                )}
              </div>
            </div>

            {canManage && !isEditingName && (
              <Button
                type="button"
                variant="secondary"
                size="small"
                leadingIcon={RiPencilLine}
                onClick={() => setIsEditingName(true)}
                className="shrink-0 rounded-lg"
              >
                Edit
              </Button>
            )}
          </div>

          <SettingsRow
            label="Members & roles"
            description="Invite teammates, manage permissions, and review access."
          >
            <Button
              type="button"
              variant="secondary"
              size="small"
              trailingIcon={RiArrowRightSLine}
              onClick={() => navigate("/team")}
              className="rounded-lg"
            >
              Manage
            </Button>
          </SettingsRow>

          <SettingsRow
            label="Create organization"
            description="Start a separate workspace for another team or client."
          >
            <Button
              type="button"
              variant="secondary"
              size="small"
              onClick={() => openCreateOrganization?.() || navigate("/team")}
              className="rounded-lg"
            >
              New
            </Button>
          </SettingsRow>
        </SettingsCard>
      </div>

      {/* Access & Danger Section */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>Access</SettingsSectionLabel>
        <SettingsCard>
          <SettingsRow
            label={isOwner ? "Transfer or leave" : "Leave workspace"}
            description={
              isOwner
                ? "Hand off ownership before leaving this organization."
                : "Remove yourself from this workspace and revoke access."
            }
          >
            <Button
              type="button"
              variant="secondary"
              size="small"
              onClick={() => setIsLeaveOpen(true)}
              className="rounded-lg text-status-red-text"
            >
              {isOwner ? "Transfer" : "Leave"}
            </Button>
          </SettingsRow>

          {isOwner && (
            <SettingsRow
              label="Delete organization"
              description="Permanently remove this organization and its projects."
            >
              <Button
                type="button"
                variant="destructive"
                size="small"
                onClick={() => setIsDeleteOpen(true)}
                className="rounded-lg"
              >
                Delete
              </Button>
            </SettingsRow>
          )}
        </SettingsCard>
      </div>

      {/* Leave / Transfer Modal */}
      <Modal
        size="sm"
        isOpen={isLeaveOpen}
        onOpenChange={(open) => {
          if (!open) setIsLeaveOpen(false);
        }}
        aria-label={isOwner ? "Transfer ownership" : "Leave workspace"}
      >
        <ModalHeader
          title={isOwner ? "Transfer ownership" : `Leave ${wsName}`}
          description={
            isOwner
              ? "Select a teammate to become the new owner before you leave."
              : "You will immediately lose access to projects and issues in this workspace."
          }
        />
        {isOwner && (
          <ModalBody>
            {eligibleNewOwners.length === 0 ? (
              <p className="text-body-2-regular text-text-secondary">
                Invite another member to this workspace before transferring
                ownership.
              </p>
            ) : (
              <select
                value={selectedNewOwnerId}
                onChange={(e) => setSelectedNewOwnerId(e.target.value)}
                className="h-9 w-full rounded-xl border border-border-button-default bg-background-secondary-default px-3 text-body-2-regular text-text-primary outline-none"
              >
                <option value="">Select new owner...</option>
                {eligibleNewOwners.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name || m.email}
                  </option>
                ))}
              </select>
            )}
          </ModalBody>
        )}
        <ModalFooter>
          <Button
            type="button"
            variant="secondary"
            size="small"
            onClick={() => setIsLeaveOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="small"
            loading={isLeaving}
            disabled={
              isLeaving || (isOwner && eligibleNewOwners.length > 0 && !selectedNewOwnerId)
            }
            onClick={handleConfirmLeave}
          >
            {isOwner ? "Transfer & leave" : "Leave"}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Delete Organization ConfirmModal */}
      <ConfirmModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete organization"
        message={`This will permanently delete "${wsName}" and all associated projects, tasks, and data.`}
        confirmText={isDeleting ? "Deleting..." : "Delete organization"}
        isDanger
        confirmMatchText={wsName}
      />
    </div>
  );
}
