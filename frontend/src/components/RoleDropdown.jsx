import { useState, useRef, useEffect } from "react";
import { RiArrowDownSLine, RiCheckLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { getWorkspaceRoleDefinition } from "../lib/workspacePermissions";
import { cx } from "@/utils/cx";

export default function RoleDropdown({
  value,
  onChange,
  disabled = false,
  disabledTitle = "",
  options = ["Admin", "Project Manager", "Team Lead", "Member", "Viewer", "Guest"],
  showDescriptions = true,
  className = "",
  dataTestId = "",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleToggle = (e) => {
    e.stopPropagation();
    if (disabled) return;
    setIsOpen((prev) => !prev);
  };

  const handleSelect = (role, e) => {
    e.stopPropagation();
    if (role !== value) {
      onChange(role);
    }
    setIsOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className={cx("relative inline-block text-left", className)}
    >
      <button
        type="button"
        onClick={handleToggle}
        disabled={disabled}
        title={disabled ? disabledTitle : undefined}
        data-testid={dataTestId || `role-dropdown-btn-${value}`}
        className={cx(
          "group inline-flex select-none items-center gap-1.5 rounded-full border border-border-button-default px-3 py-1 text-caption-1-medium transition-colors outline-none",
          disabled
            ? "cursor-not-allowed bg-background-secondary-default text-text-tertiary opacity-60"
            : "cursor-pointer bg-background-primary-default text-text-primary shadow-2xs hover:bg-background-secondary-hover"
        )}
      >
        <span>{value || "Member"}</span>
        <RiArrowDownSLine
          className={cx(
            "size-3.5 text-foreground-icon-tertiary transition-transform duration-150",
            isOpen ? "rotate-180 text-foreground-icon-primary" : "group-hover:text-foreground-icon-primary"
          )}
        />
      </button>

      {isOpen && (
        <PickerPortal onClose={() => setIsOpen(false)} align="left" isMobile={false}>
          <div
            data-testid="role-dropdown-menu"
            className={cx(
              "flex flex-col gap-0.5 overflow-hidden rounded-[14px] border border-border-button-default bg-background-primary-default p-1 text-text-primary shadow-dropdown",
              "animate-in fade-in-0 zoom-in-95 duration-150",
              showDescriptions ? "w-[290px] whitespace-normal" : "w-max min-w-[148px] max-w-[220px] whitespace-nowrap"
            )}
          >
            {options.map((role) => {
              const isSelected = role === value;
              const roleDef = showDescriptions ? getWorkspaceRoleDefinition(role) : null;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={(e) => handleSelect(role, e)}
                  data-testid={`role-option-${role}`}
                  className={cx(
                    "flex w-full cursor-pointer select-none items-start justify-between gap-2 rounded-2lg px-2.5 py-2 text-start transition-colors outline-none",
                    "hover:bg-dropdown-item-hover-background focus-visible:bg-dropdown-item-hover-background",
                    isSelected && "bg-dropdown-item-hover-background"
                  )}
                >
                  <div className="min-w-0">
                    <div className="text-body-2-medium text-text-primary leading-tight">
                      {role}
                    </div>
                    {roleDef?.shortDescription && (
                      <div className="mt-0.5 text-caption-1-regular leading-snug text-text-tertiary">
                        {roleDef.shortDescription}
                      </div>
                    )}
                  </div>
                  {isSelected && (
                    <RiCheckLine className="mt-0.5 size-4 shrink-0 text-foreground-icon-primary" />
                  )}
                </button>
              );
            })}
          </div>
        </PickerPortal>
      )}
    </div>
  );
}
