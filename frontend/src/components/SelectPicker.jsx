import { useEffect, useState } from "react";
import { RiCheckLine, RiCloseLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { cx } from "@/utils/cx";

export default function SelectPicker({
  value,
  onChange,
  onClose,
  options,
  width = "w-[196px]",
  align = "left",
}) {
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

  return (
    <PickerPortal onClose={onClose} align={align} isMobile={isMobile}>
      <div
        className={cx(
          "flex flex-col overflow-hidden rounded-[14px] border border-border-button-default bg-background-primary-default text-text-primary shadow-dropdown",
          "animate-in fade-in-0 zoom-in-95 duration-150",
          isMobile ? "w-[260px] max-w-[calc(100vw-32px)]" : width
        )}
      >
        {isMobile && (
          <div className="flex items-center justify-between border-b border-separator-border px-3 py-2">
            <span className="text-caption-1-medium text-text-secondary">Select option</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex size-6 items-center justify-center rounded-md text-foreground-icon-tertiary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
            >
              <RiCloseLine className="size-4" />
            </button>
          </div>
        )}
        <div className="custom-scrollbar flex flex-col gap-0.5 overflow-y-auto p-1">
          {options.map((option) => {
            const isSelected = value === option.value;
            return (
              <button
                type="button"
                key={option.value}
                onClick={() => {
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
                  {option.icon}
                  <span className="truncate text-body-2-medium text-text-primary">
                    {option.value}
                  </span>
                </div>
                {isSelected && <RiCheckLine className="size-4 shrink-0 text-foreground-icon-primary" />}
              </button>
            );
          })}
        </div>
      </div>
    </PickerPortal>
  );
}
