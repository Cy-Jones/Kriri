import { useState, useEffect } from "react";
import { RiCheckLine, RiCloseLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { playUiSound } from "../lib/sound";
import { cx } from "@/utils/cx";

const PRIORITY_OPTIONS = [
  { value: "No priority", number: 0, label: "No priority" },
  { value: "Urgent", number: 1, label: "Urgent" },
  { value: "High", number: 2, label: "High" },
  { value: "Medium", number: 3, label: "Medium" },
  { value: "Low", number: 4, label: "Low" },
];

export function getPriorityIcon(priority) {
  const norm = (priority || "").toLowerCase().trim();
  if (norm === "urgent") {
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-[#e27a4a] shrink-0"
      >
        <rect x="3" y="3" width="18" height="18" rx="4" ry="4"></rect>
        <path d="M12 8v4"></path>
        <path d="M12 16h.01"></path>
      </svg>
    );
  } else if (norm === "high") {
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-foreground shrink-0"
      >
        <path d="M2 20h.01"></path>
        <path d="M7 20v-4"></path>
        <path d="M12 20v-8"></path>
        <path d="M17 20V8"></path>
        <path d="M22 4v16"></path>
      </svg>
    );
  } else if (norm === "medium") {
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-foreground/75 shrink-0"
      >
        <path d="M2 20h.01"></path>
        <path d="M7 20v-4"></path>
        <path d="M12 20v-8"></path>
      </svg>
    );
  } else if (norm === "low") {
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-foreground/50 shrink-0"
      >
        <path d="M2 20h.01"></path>
        <path d="M7 20v-4"></path>
      </svg>
    );
  } else {
    // No priority - Three horizontal dots (Matches Linear Image 7)
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="currentColor"
        className="text-foreground/40 shrink-0"
      >
        <circle cx="5" cy="12" r="2.2" />
        <circle cx="12" cy="12" r="2.2" />
        <circle cx="19" cy="12" r="2.2" />
      </svg>
    );
  }
}

export default function PriorityPicker({ value, onChange, onClose, align = "left" }) {
  // Keyboard shortcut listener for 0, 1, 2, 3, 4 and Escape
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "Escape") {
        onClose();
        return;
      }
      const num = parseInt(e.key, 10);
      if (!isNaN(num)) {
        const match = PRIORITY_OPTIONS.find((opt) => opt.number === num);
        if (match) {
          e.preventDefault();
          playUiSound("toggle");
          onChange(match.value);
          onClose();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onChange, onClose]);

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
          isMobile ? "w-[280px] max-w-[calc(100vw-32px)]" : "w-[228px]"
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-separator-border px-3 py-2">
          <span className="text-caption-1-medium text-text-secondary">Set priority to...</span>
          <div className="flex items-center gap-1.5">
            <span className="rounded-md border border-border-button-default bg-background-secondary-default px-1.5 py-0.5 text-caption-1-medium text-text-tertiary">
              P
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
        <div className="flex flex-col gap-0.5 p-1">
          {PRIORITY_OPTIONS.map((option) => {
            const isSelected = value === option.value;
            return (
              <button
                type="button"
                key={option.value}
                onClick={() => {
                  playUiSound("toggle");
                  onChange(option.value);
                  onClose();
                }}
                className={cx(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-2lg px-2 py-1.5 text-start transition-colors outline-none",
                  "hover:bg-dropdown-item-hover-background focus-visible:bg-dropdown-item-hover-background",
                  isSelected && "bg-dropdown-item-hover-background"
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {getPriorityIcon(option.value)}
                  <span className="truncate text-body-2-medium text-text-primary">
                    {option.label}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isSelected && <RiCheckLine className="size-4 text-foreground-icon-primary" />}
                  <span className="text-caption-1-regular text-text-tertiary tabular-nums">
                    {option.number}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </PickerPortal>
  );
}
