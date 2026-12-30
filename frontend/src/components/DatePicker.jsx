import { useState, useEffect } from "react";
import { RiArrowLeftSLine, RiArrowRightSLine, RiCloseLine, RiRestartLine } from "@remixicon/react";
import { motion } from "motion/react";
import PickerPortal from "./PickerPortal";
import { playUiSound } from "../lib/sound";
import { cx } from "@/utils/cx";

export default function DatePicker({
  value,
  onChange,
  placeholder = "Start date",
  onClose,
  placement = "bottom",
  align = "left",
}) {
  const [activeTab, setActiveTab] = useState("Day");
  const tabs = ["Day", "Month", "Quarter", "Half-year", "Year"];

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleSelect = (val) => {
    playUiSound("toggle");
    onChange(val);
    onClose();
  };

  // Calendar Logic
  const parseDate = (val) => {
    if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
      const parts = val.split("-");
      return new Date(parts[0], parts[1] - 1, parts[2]);
    }
    if (val) {
      const d = new Date(val);
      if (!isNaN(d.getTime())) return d;
    }
    return new Date();
  };

  const [currentDate, setCurrentDate] = useState(() => parseDate(value));

  const changeMonth = (offset) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(currentDate.getMonth() + offset);
    setCurrentDate(newDate);
  };

  const returnToToday = () => {
    setCurrentDate(new Date());
  };

  const getDaysInGrid = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const storedFirstDay =
      typeof window !== "undefined"
        ? (localStorage.getItem("kriri-first-day") || "monday").toLowerCase()
        : "monday";
    const startOffset =
      storedFirstDay === "monday" ? 1 : storedFirstDay === "saturday" ? 6 : 0;
    const dayOfWeek = firstDay.getDay();
    const startingDayOfWeek = (dayOfWeek - startOffset + 7) % 7;

    const days = [];
    const startDate = new Date(firstDay);
    startDate.setDate(1 - startingDayOfWeek);

    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      days.push({
        date: d,
        isCurrentMonth: d.getMonth() === month,
        dayNumber: d.getDate(),
        formatted: `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`,
      });
    }
    return days;
  };

  const monthName = currentDate.toLocaleString("default", { month: "long" });
  const year = currentDate.getFullYear();
  const daysGrid = getDaysInGrid(currentDate);

  // Helper for today's format
  const today = new Date();
  const todayFormatted = `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, "0")}-${today.getDate().toString().padStart(2, "0")}`;

  // Selected format
  const getSelectedFormatted = (val) => {
    if (!val) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
    const d = new Date(val);
    if (isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;
  };

  const selectedFormatted = getSelectedFormatted(value);

  // Mobile detection
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return (
    <PickerPortal onClose={onClose} align={align} placement={placement} isMobile={isMobile}>
      <div
        className={cx(
          "flex flex-col overflow-hidden rounded-2xl border border-border-button-default bg-background-primary-default text-text-primary shadow-dropdown",
          "animate-in fade-in-0 zoom-in-95 duration-150",
          isMobile ? "w-[336px] max-w-[calc(100vw-32px)] max-h-[80vh]" : "w-[336px]"
        )}
      >
        <div className="border-b border-separator-border p-3 pb-2.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-caption-1-medium text-text-secondary">
              {placeholder}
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
          <div className="relative flex min-h-8 w-full items-center rounded-lg border border-border-button-default bg-background-secondary-default px-2.5 py-1 transition-colors focus-within:border-border-focus-ring">
            {value ? (
              <div className="flex w-full items-center justify-between gap-2">
                <span className="rounded-md bg-accent-500/12 px-2 py-0.5 text-caption-1-medium text-text-primary">
                  {(() => {
                    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                      const [y, m, d] = value.split("-");
                      const dateObj = new Date(y, m - 1, d);
                      return dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                    }
                    const dateObj = new Date(value);
                    if (!isNaN(dateObj.getTime())) {
                      return dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                    }
                    return value;
                  })()}
                </span>
                <button
                  type="button"
                  aria-label="Clear date"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChange(null);
                  }}
                  className="flex size-5 items-center justify-center rounded-full bg-background-primary-default text-foreground-icon-tertiary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
                >
                  <RiCloseLine className="size-3.5" />
                </button>
              </div>
            ) : (
              <input
                autoFocus
                placeholder="Try: May 2027, Q4, 05/20/2027"
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                className="w-full border-none bg-transparent text-caption-1-regular text-text-primary outline-none placeholder:text-text-placeholder"
              />
            )}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-0.5 overflow-x-auto no-scrollbar rounded-full border border-separator-border bg-background-secondary-default p-1">
            {tabs.map((tab) => {
              const isActive = activeTab === tab;
              return (
                <button
                  type="button"
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cx(
                    "relative shrink-0 cursor-pointer select-none whitespace-nowrap rounded-full px-2.5 py-1 text-center text-caption-1-medium transition-colors",
                    isActive
                      ? "text-text-primary"
                      : "text-text-tertiary hover:text-text-primary"
                  )}
                >
                  {isActive && (
                    <motion.div
                      layoutId="datePickerActiveTab"
                      className="pointer-events-none absolute inset-0 rounded-full border border-border-button-default bg-background-primary-default shadow-2xs"
                      transition={{
                        type: "spring",
                        stiffness: 450,
                        damping: 35,
                      }}
                    />
                  )}
                  <span className="relative z-10">{tab}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="custom-scrollbar max-h-[256px] flex-1 overflow-y-auto p-3">
          {activeTab === "Day" && (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-body-2-medium text-text-primary">
                  {monthName} {year}
                </span>
                <div className="flex items-center gap-1 text-foreground-icon-tertiary">
                  <button
                    type="button"
                    onClick={returnToToday}
                    className="flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
                    title="Return to today"
                  >
                    <RiRestartLine className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => changeMonth(-1)}
                    aria-label="Previous month"
                    className="flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
                  >
                    <RiArrowLeftSLine className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => changeMonth(1)}
                    aria-label="Next month"
                    className="flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
                  >
                    <RiArrowRightSLine className="size-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-y-1 text-center">
                {(() => {
                  const first =
                    typeof window !== "undefined"
                      ? (localStorage.getItem("kriri-first-day") || "monday").toLowerCase()
                      : "monday";
                  if (first === "monday") return ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
                  if (first === "saturday") return ["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"];
                  return ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
                })().map((d) => (
                  <div key={d} className="mb-0.5 text-caption-1-medium text-text-tertiary">
                    {d}
                  </div>
                ))}
                {daysGrid.map((dayObj, i) => {
                  const isSelected = dayObj.formatted === selectedFormatted;
                  const isToday = dayObj.formatted === todayFormatted;

                  return (
                    <button
                      type="button"
                      key={i}
                      onClick={() => handleSelect(dayObj.formatted)}
                      className={cx(
                        "mx-auto flex size-7 cursor-pointer items-center justify-center rounded-full text-caption-1-medium tabular-nums transition-colors",
                        isSelected
                          ? "border border-border-focus-ring bg-accent-500 text-white"
                          : dayObj.isCurrentMonth
                            ? "text-text-primary hover:bg-dropdown-item-hover-background"
                            : "text-text-tertiary hover:bg-dropdown-item-hover-background hover:text-text-secondary",
                        isToday && !isSelected && "border border-border-button-default"
                      )}
                    >
                      {dayObj.dayNumber}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "Month" && (
            <div className="flex flex-col gap-5">
              {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                <div key={yr} className="flex flex-col gap-2">
                  <div className="text-caption-1-medium text-text-tertiary">{yr}</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((m) => (
                      <button
                        type="button"
                        key={m}
                        onClick={() => handleSelect(`${m} ${yr}`)}
                        className="cursor-pointer rounded-full border border-border-button-default bg-background-secondary-default px-2 py-1 text-caption-1-medium text-text-secondary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "Quarter" && (
            <div className="flex flex-col gap-5">
              {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                <div key={yr}>
                  <div className="mb-2 text-caption-1-medium text-text-tertiary">{yr}</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {["Q1", "Q2", "Q3", "Q4"].map((q) => (
                      <button
                        type="button"
                        key={q}
                        onClick={() => handleSelect(`${q} ${yr}`)}
                        className="cursor-pointer rounded-full border border-border-button-default bg-background-secondary-default px-2 py-1 text-center text-caption-1-medium text-text-secondary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "Half-year" && (
            <div className="flex flex-col gap-5">
              {[2024, 2025, 2026, 2027, 2028, 2029, 2030].map((yr) => (
                <div key={yr}>
                  <div className="mb-2 text-caption-1-medium text-text-tertiary">{yr}</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {["H1", "H2"].map((h) => (
                      <button
                        type="button"
                        key={h}
                        onClick={() => handleSelect(`${h} ${yr}`)}
                        className="cursor-pointer rounded-full border border-border-button-default bg-background-secondary-default px-2 py-1 text-center text-caption-1-medium text-text-secondary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === "Year" && (
            <div className="flex flex-col gap-1.5">
              {[2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031, 2032].map((yr) => (
                <button
                  type="button"
                  key={yr}
                  onClick={() => handleSelect(`${yr}`)}
                  className="cursor-pointer rounded-full border border-border-button-default bg-background-secondary-default px-2 py-1.5 text-center text-caption-1-medium text-text-secondary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
                >
                  {yr}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </PickerPortal>
  );
}
