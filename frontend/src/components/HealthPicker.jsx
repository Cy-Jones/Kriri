import { useEffect, useState } from "react";
import { RiCheckLine, RiCloseLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { playUiSound } from "../lib/sound";
import { cx } from "@/utils/cx";

export const HEALTH_OPTIONS = [
  { value: "On Track", color: "#22c55e", label: "On Track" },
  { value: "At Risk", color: "#f5a623", label: "At Risk" },
  { value: "Off Track", color: "#ef4444", label: "Off Track" },
];

export function getHealthIcon(health, className = "") {
  const norm = (health || "").toLowerCase();
  const color = norm.includes("off")
    ? "#ef4444"
    : norm.includes("risk")
      ? "#f59e0b"
      : "#22c55e";

  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.75"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
    </svg>
  );
}

export default function HealthPicker({ value, onChange, onClose, align = "left" }) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const normValue = (value || "On Track").toLowerCase();

  return (
    <PickerPortal onClose={onClose} align={align} isMobile={isMobile}>
      <div
        className={cx(
          "flex flex-col overflow-hidden rounded-[14px] border border-border-button-default bg-background-primary-default text-text-primary shadow-dropdown",
          "animate-in fade-in-0 zoom-in-95 duration-150",
          isMobile ? "w-[260px] max-w-[calc(100vw-32px)]" : "w-[216px]"
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-separator-border px-3 py-2">
          <span className="text-caption-1-medium text-text-secondary">Change health...</span>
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
        <div className="flex flex-col gap-0.5 p-1">
          {HEALTH_OPTIONS.map((option) => {
            const isSelected = normValue === option.value.toLowerCase();
            return (
              <button
                key={option.value}
                type="button"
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
                <div className="flex items-center gap-2.5">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={option.color}
                    strokeWidth="2.75"
                    className="shrink-0"
                  >
                    <circle cx="12" cy="12" r="9" />
                  </svg>
                  <span className="text-body-2-medium text-text-primary">{option.label}</span>
                </div>
                {isSelected && <RiCheckLine className="size-4 text-foreground-icon-primary" />}
              </button>
            );
          })}
        </div>
      </div>
    </PickerPortal>
  );
}
