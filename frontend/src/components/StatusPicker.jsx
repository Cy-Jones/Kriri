import { useState, useEffect } from "react";
import { RiCheckLine, RiCloseLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { playUiSound } from "../lib/sound";
import { cx } from "@/utils/cx";
import {
  TASK_STATUS_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  PROJECT_STATUS_VALUES,
  normalizeProjectStatus,
} from "../lib/projectStatuses";

export {
  TASK_STATUS_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  PROJECT_STATUS_VALUES,
  normalizeProjectStatus,
};

const STATUS_OPTIONS = TASK_STATUS_OPTIONS;

export function getStatusIcon(status) {
  const norm = (status || "").toLowerCase().trim();
  switch (norm) {
    case "backlog":
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className="text-foreground/50 shrink-0"
        >
          <circle
            cx="7"
            cy="7"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeDasharray="2 2.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "todo":
    case "to do":
    case "planned":
    case "planning":
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className="text-foreground/75 shrink-0"
        >
          <circle
            cx="7"
            cy="7"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
    case "in progress":
    case "active":
    case "in-progress":
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className="text-[#f5a623] shrink-0"
        >
          <circle
            cx="7"
            cy="7"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M7 1.5 A 5.5 5.5 0 0 0 7 12.5 Z" fill="currentColor" />
        </svg>
      );
    case "in review":
    case "review":
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className="text-[#3b82f6] shrink-0"
        >
          <path
            d="M2.5 3A1.5 1.5 0 0 1 4 1.5h4.25L11.5 4.75V11A1.5 1.5 0 0 1 10 12.5H4A1.5 1.5 0 0 1 2.5 11V3Z"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
          <path
            d="M8 1.5V5h3.5"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "paused":
    case "on hold":
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className="text-foreground/60 shrink-0"
        >
          <circle
            cx="7"
            cy="7"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <line
            x1="5.5"
            y1="4.75"
            x2="5.5"
            y2="9.25"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <line
            x1="8.5"
            y1="4.75"
            x2="8.5"
            y2="9.25"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case "completed":
    case "done":
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className="text-[#5e6ad2] shrink-0"
        >
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <path
            d="M4.5 7L6.5 9L10 4.5"
            stroke="#fff"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "canceled":
    case "cancelled":
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className="text-foreground/50 shrink-0"
        >
          <circle
            cx="7"
            cy="7"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M4.5 4.5L9.5 9.5M9.5 4.5L4.5 9.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          className="text-foreground/75 shrink-0"
        >
          <circle
            cx="7"
            cy="7"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );
  }
}

export default function StatusPicker({ value, onChange, onClose, align = "left", options }) {
  const statusOptions = options || STATUS_OPTIONS;

  // Keyboard shortcut listener for 1..6 and Escape
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "Escape") {
        onClose();
        return;
      }
      const num = parseInt(e.key, 10);
      if (!isNaN(num)) {
        const match = statusOptions.find((opt, idx) => (opt.number ? opt.number === num : idx + 1 === num));
        if (match) {
          e.preventDefault();
          if (match.value === "Completed" || match.value === "Done") {
            playUiSound("success");
          } else {
            playUiSound("toggle");
          }
          onChange(match.value);
          onClose();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onChange, onClose, statusOptions]);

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
          isMobile ? "w-[280px] max-w-[calc(100vw-32px)]" : "w-[232px]"
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-separator-border px-3 py-2">
          <span className="text-caption-1-medium text-text-secondary">Change status...</span>
          <div className="flex items-center gap-1.5">
            <span className="rounded-md border border-border-button-default bg-background-secondary-default px-1.5 py-0.5 text-caption-1-medium text-text-tertiary">
              S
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
          {statusOptions.map((option, idx) => {
            const normVal = (value || "").toLowerCase().trim();
            const normOpt = option.value.toLowerCase().trim();
            const isSelected =
              normVal === normOpt ||
              ((normVal === "todo" || normVal === "to do" || normVal === "planning" || normVal === "planned") &&
                (normOpt === "todo" || normOpt === "planned")) ||
              ((normVal === "done" || normVal === "completed") &&
                (normOpt === "done" || normOpt === "completed")) ||
              ((normVal === "paused" || normVal === "on hold") && normOpt === "paused") ||
              ((normVal === "canceled" || normVal === "cancelled") && normOpt === "canceled");
            const optNumber = option.number || idx + 1;
            return (
              <button
                type="button"
                key={option.value}
                onClick={() => {
                  if (option.value === "Completed" || option.value === "Done") {
                    playUiSound("success");
                  } else {
                    playUiSound("toggle");
                  }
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
                  {getStatusIcon(option.value)}
                  <span className="truncate text-body-2-medium text-text-primary">
                    {option.value}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isSelected && <RiCheckLine className="size-4 text-foreground-icon-primary" />}
                  <span className="text-caption-1-regular text-text-tertiary tabular-nums">
                    {optNumber}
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
