import { useEffect, useState } from "react";
import { RiCheckLine, RiCloseLine, RiUserLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { playUiSound } from "../lib/sound";
import { cx } from "@/utils/cx";

export default function LeadPicker({
  onClose,
  onChange,
  onSelect,
  value,
  currentLead,
  availableMembers = [],
  align = "left",
  title = "Assign to...",
  emptyLabel = "No assignee",
}) {
  const activeLead = value !== undefined ? value : currentLead;

  const handleSelect = (lead) => {
    playUiSound("toggle");
    if (onChange) onChange(lead);
    if (onSelect) onSelect(lead);
    onClose();
  };

  // Keyboard shortcut listener for 0, 1, 2... and Escape
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "0") {
        e.preventDefault();
        handleSelect(null);
        return;
      }
      const num = parseInt(e.key, 10);
      if (!isNaN(num) && num >= 1 && num <= availableMembers.length) {
        e.preventDefault();
        handleSelect(availableMembers[num - 1]);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [availableMembers, onClose]);

  const getInitial = (name, email) => {
    if (name) return name[0].toUpperCase();
    if (email) return email[0].toUpperCase();
    return "U";
  };

  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isNoneSelected = !activeLead || (!activeLead.id && !activeLead.name && !activeLead.email);

  return (
    <PickerPortal onClose={onClose} align={align} isMobile={isMobile}>
      <div
        className={cx(
          "flex flex-col overflow-hidden rounded-[14px] border border-border-button-default bg-background-primary-default text-text-primary shadow-dropdown",
          "animate-in fade-in-0 zoom-in-95 duration-150",
          isMobile ? "w-[300px] max-w-[calc(100vw-32px)] max-h-[70vh]" : "w-[266px] max-h-[340px]"
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-separator-border px-3 py-2">
          <span className="text-caption-1-medium text-text-secondary">{title}</span>
          <div className="flex items-center gap-1.5">
            <span className="rounded-md border border-border-button-default bg-background-secondary-default px-1.5 py-0.5 text-caption-1-medium text-text-tertiary">
              A
            </span>
            {isMobile && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex size-6 items-center justify-center rounded-md text-foreground-icon-tertiary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
              >
                <RiCloseLine className="size-4" />
              </button>
            )}
          </div>
        </div>

        <div className="custom-scrollbar flex flex-col gap-0.5 overflow-y-auto p-1">
          <button
            type="button"
            onClick={() => handleSelect(null)}
            className={cx(
              "flex w-full cursor-pointer items-center justify-between gap-2 rounded-2lg px-2 py-1.5 text-start transition-colors outline-none",
              "hover:bg-dropdown-item-hover-background focus-visible:bg-dropdown-item-hover-background",
              isNoneSelected && "bg-dropdown-item-hover-background"
            )}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex size-6 shrink-0 items-center justify-center rounded-full border border-dashed border-border-button-default text-foreground-icon-tertiary">
                <RiUserLine className="size-3.5" />
              </div>
              <span className="truncate text-body-2-medium text-text-primary">{emptyLabel}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {isNoneSelected && <RiCheckLine className="size-4 text-foreground-icon-primary" />}
              <span className="text-caption-1-regular text-text-tertiary tabular-nums">0</span>
            </div>
          </button>

          {availableMembers.map((member, idx) => {
            const displayName = member.name || member.email?.split("@")[0] || "User";
            const initial = getInitial(member.name, member.email);
            const isSelected = Boolean(
              activeLead &&
                ((activeLead.id != null &&
                  member.id != null &&
                  String(activeLead.id) === String(member.id)) ||
                  (!activeLead.id &&
                    activeLead.clerk_user_id &&
                    member.clerk_user_id &&
                    activeLead.clerk_user_id === member.clerk_user_id) ||
                  (!activeLead.id &&
                    !activeLead.clerk_user_id &&
                    activeLead.email &&
                    member.email &&
                    activeLead.email.toLowerCase() === member.email.toLowerCase()) ||
                  (!activeLead.id &&
                    !activeLead.clerk_user_id &&
                    !activeLead.email &&
                    activeLead.username &&
                    member.username &&
                    activeLead.username.toLowerCase() === member.username.toLowerCase()) ||
                  (!activeLead.id &&
                    !activeLead.clerk_user_id &&
                    !activeLead.email &&
                    !activeLead.username &&
                    activeLead.name &&
                    activeLead.name === displayName))
            );
            const shortcutNum = idx + 1;

            return (
              <button
                type="button"
                key={member.id ?? `${member.email}-${idx}`}
                onClick={() => handleSelect(member)}
                className={cx(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-2lg px-2 py-1.5 text-start transition-colors outline-none",
                  "hover:bg-dropdown-item-hover-background focus-visible:bg-dropdown-item-hover-background",
                  isSelected && "bg-dropdown-item-hover-background"
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {member.avatar_url ? (
                    <img
                      src={member.avatar_url}
                      alt={displayName}
                      className="size-6 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-500 text-caption-1-semibold text-white">
                      {initial}
                    </div>
                  )}
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-body-2-medium text-text-primary">
                      {displayName}
                    </span>
                    {(member.username || member.email) && (
                      <span className="truncate text-caption-1-regular text-text-tertiary">
                        {member.username
                          ? `@${member.username.replace(/^@/, "")}`
                          : member.email}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isSelected && <RiCheckLine className="size-4 text-foreground-icon-primary" />}
                  {shortcutNum <= 9 && (
                    <span className="text-caption-1-regular text-text-tertiary tabular-nums">
                      {shortcutNum}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </PickerPortal>
  );
}
