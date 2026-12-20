import { useEffect, useState } from "react";
import { RiCheckLine, RiCloseLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { cx } from "@/utils/cx";

export default function MemberPicker({
  onClose,
  onSelect,
  currentMembers = [],
  availableMembers = [],
  align = "left",
}) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const toggleMember = (user) => {
    const isSelected = currentMembers.some(
      (m) =>
        (m.id != null && user.id != null && String(m.id) === String(user.id)) ||
        (!m.id && m.email && user.email && m.email.toLowerCase() === user.email.toLowerCase())
    );
    if (isSelected) {
      onSelect(
        currentMembers.filter(
          (m) =>
            !(
              (m.id != null && user.id != null && String(m.id) === String(user.id)) ||
              (!m.id &&
                m.email &&
                user.email &&
                m.email.toLowerCase() === user.email.toLowerCase())
            )
        )
      );
    } else {
      onSelect([...currentMembers, user]);
    }
  };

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

  return (
    <PickerPortal onClose={onClose} align={align} isMobile={isMobile}>
      <div
        className={cx(
          "flex flex-col overflow-hidden rounded-[14px] border border-border-button-default bg-background-primary-default text-text-primary shadow-dropdown",
          "animate-in fade-in-0 zoom-in-95 duration-150",
          isMobile ? "w-[300px] max-w-[calc(100vw-32px)] max-h-[70vh]" : "w-[280px] max-h-[340px]"
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-separator-border px-3 py-2">
          <span className="text-caption-1-medium text-text-secondary">Select members</span>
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

        <div className="custom-scrollbar flex flex-col gap-0.5 overflow-y-auto p-1">
          {availableMembers.length === 0 && (
            <div className="py-5 text-center text-caption-1-regular text-text-tertiary">
              No members found.
            </div>
          )}
          {availableMembers.map((member, idx) => {
            const isSelected = currentMembers.some(
              (m) =>
                (m.id != null &&
                  member.id != null &&
                  String(m.id) === String(member.id)) ||
                (!m.id &&
                  m.email &&
                  member.email &&
                  m.email.toLowerCase() === member.email.toLowerCase())
            );
            const displayName = member.name || member.email?.split("@")[0] || "User";
            const initial = getInitial(member.name, member.email);

            return (
              <button
                type="button"
                key={member.id ?? `${member.email}-${idx}`}
                onClick={() => toggleMember(member)}
                className={cx(
                  "flex w-full cursor-pointer items-center gap-2.5 rounded-2lg px-2 py-1.5 text-start transition-colors outline-none",
                  "hover:bg-dropdown-item-hover-background focus-visible:bg-dropdown-item-hover-background",
                  isSelected && "bg-dropdown-item-hover-background"
                )}
              >
                <div
                  className={cx(
                    "flex size-4 shrink-0 items-center justify-center rounded-sm border transition-colors",
                    isSelected
                      ? "border-accent-500 bg-accent-500 text-white"
                      : "border-border-button-default bg-background-secondary-default"
                  )}
                >
                  {isSelected && <RiCheckLine className="size-3" />}
                </div>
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
              </button>
            );
          })}
        </div>
      </div>
    </PickerPortal>
  );
}
