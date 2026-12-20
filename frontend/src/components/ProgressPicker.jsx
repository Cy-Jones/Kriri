import { useEffect } from "react";
import { RiCheckLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { cx } from "@/utils/cx";

export default function ProgressPicker({ value, onChange, onClose, align = "left" }) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const options = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

  return (
    <PickerPortal onClose={onClose} align={align}>
      <div className="flex w-[184px] max-h-[300px] flex-col overflow-hidden rounded-[14px] border border-border-button-default bg-background-primary-default text-text-primary shadow-dropdown animate-in fade-in-0 zoom-in-95 duration-150">
        <div className="border-b border-separator-border px-3 py-2 text-caption-1-medium text-text-secondary">
          Set progress
        </div>
        <div className="custom-scrollbar flex flex-col gap-0.5 overflow-y-auto p-1">
          {options.map((opt) => {
            const isSelected = value === opt;
            return (
              <button
                type="button"
                key={opt}
                onClick={() => {
                  onChange(opt);
                  onClose();
                }}
                className={cx(
                  "flex w-full cursor-pointer items-center justify-between rounded-2lg px-2 py-1.5 text-start transition-colors outline-none",
                  "hover:bg-dropdown-item-hover-background focus-visible:bg-dropdown-item-hover-background",
                  isSelected && "bg-dropdown-item-hover-background"
                )}
              >
                <span className="text-body-2-medium text-text-primary tabular-nums">{opt}%</span>
                {isSelected && <RiCheckLine className="size-4 text-foreground-icon-primary" />}
              </button>
            );
          })}
        </div>
      </div>
    </PickerPortal>
  );
}
