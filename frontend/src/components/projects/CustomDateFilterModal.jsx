import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Modal, ModalBody, ModalFooter, ModalHeader } from "@/components/base/modal/modal";
import { Button } from "@/components/base/buttons/button";

export default function CustomDateFilterModal({
  isOpen,
  onClose,
  customDateCategory,
  customDateModifier,
  setCustomDateModifier,
  customDateSearch,
  setCustomDateSearch,
  customDateMode,
  setCustomDateMode,
  customDateSelection,
  setCustomDateSelection,
  customDateMonthOffset,
  setCustomDateMonthOffset,
  onApply,
}) {
  const handleApply = () => {
    const finalSelection = customDateSearch || customDateSelection;
    if (finalSelection) {
      const appliedValue =
        customDateModifier === "on"
          ? finalSelection
          : `${customDateModifier} ${finalSelection}`;
      onApply(customDateCategory, appliedValue);
    }
    onClose();
  };

  return (
    <Modal
      size="lg"
      isOpen={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
    >
      <ModalHeader
        title={
          <div className="flex items-center gap-3">
            <span>{customDateCategory || "Custom date"}</span>
            <div className="flex bg-segmented-control-background rounded-full p-0.5 border border-separator-border">
              {["on", "before", "after"].map((modifier) => (
                <button
                  key={modifier}
                  type="button"
                  onClick={() => setCustomDateModifier(modifier)}
                  className={`px-3 py-1 text-caption-1-medium rounded-full transition-colors cursor-pointer ${
                    customDateModifier === modifier
                      ? "bg-segmented-control-selected-background text-text-primary shadow-card"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  {modifier}
                </button>
              ))}
            </div>
          </div>
        }
      />
      <ModalBody>
        <div className="flex flex-col gap-4 py-1">
          <input
            type="text"
            value={customDateSearch}
            onChange={(e) => setCustomDateSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleApply();
              }
            }}
            placeholder="Try: May 2027, Q4, 05/20/2027"
            className="w-full h-9 bg-background-secondary-default border border-border-button-default rounded-xl text-body-2-regular text-text-primary placeholder:text-text-placeholder px-3 outline-none focus:border-border-focus-ring transition-colors"
          />

          <div className="flex items-center gap-1.5 flex-wrap">
            {["Day", "Month", "Quarter", "Half-year", "Year"].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setCustomDateMode(mode)}
                className={`px-3 py-1.5 rounded-full text-caption-1-medium transition-colors cursor-pointer ${
                  customDateMode === mode
                    ? "bg-segmented-control-selected-background text-text-primary shadow-card border border-separator-border"
                    : "text-text-secondary hover:text-text-primary hover:bg-background-primary-hover border border-transparent"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div
            className="flex flex-col gap-4 mt-1 overflow-y-auto max-h-[350px] pr-2"
            style={{ scrollbarWidth: "thin" }}
          >
            {customDateMode === "Quarter" &&
              ["2024", "2025", "2026", "2027", "2028"].map((year) => (
                <div key={year} className="flex flex-col gap-2">
                  <div className="text-caption-1-medium text-text-secondary">{year}</div>
                  <div className="grid grid-cols-4 gap-2">
                    {["Q1", "Q2", "Q3", "Q4"].map((q) => {
                      const val = `${year} ${q}`;
                      const isSelected = customDateSelection === val;
                      return (
                        <button
                          key={`${year}-${q}`}
                          type="button"
                          onClick={() => setCustomDateSelection(val)}
                          className={`border rounded-full py-1.5 text-caption-1-medium transition-colors cursor-pointer ${
                            isSelected
                              ? "border-border-focus-ring bg-badge-new-background text-badge-new-text"
                              : "border-separator-border text-text-primary hover:bg-background-primary-hover"
                          }`}
                        >
                          {q}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

            {customDateMode === "Month" &&
              ["2024", "2025", "2026", "2027", "2028"].map((year) => (
                <div key={year} className="flex flex-col gap-2">
                  <div className="text-caption-1-medium text-text-secondary">{year}</div>
                  <div className="grid grid-cols-6 gap-2">
                    {[
                      "Jan",
                      "Feb",
                      "Mar",
                      "Apr",
                      "May",
                      "Jun",
                      "Jul",
                      "Aug",
                      "Sep",
                      "Oct",
                      "Nov",
                      "Dec",
                    ].map((m) => {
                      const val = `${m} ${year}`;
                      const isSelected = customDateSelection === val;
                      return (
                        <button
                          key={`${year}-${m}`}
                          type="button"
                          onClick={() => setCustomDateSelection(val)}
                          className={`border rounded-full py-1.5 text-caption-1-medium transition-colors cursor-pointer ${
                            isSelected
                              ? "border-border-focus-ring bg-badge-new-background text-badge-new-text"
                              : "border-separator-border text-text-primary hover:bg-background-primary-hover"
                          }`}
                        >
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

            {customDateMode === "Year" && (
              <div className="flex flex-col gap-2">
                <div className="text-caption-1-medium text-text-secondary">Select Year</div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    "2020",
                    "2021",
                    "2022",
                    "2023",
                    "2024",
                    "2025",
                    "2026",
                    "2027",
                    "2028",
                    "2029",
                    "2030",
                    "2031",
                  ].map((y) => {
                    const isSelected = customDateSelection === y;
                    return (
                      <button
                        key={y}
                        type="button"
                        onClick={() => setCustomDateSelection(y)}
                        className={`border rounded-full py-1.5 text-caption-1-medium transition-colors cursor-pointer ${
                          isSelected
                            ? "border-border-focus-ring bg-badge-new-background text-badge-new-text"
                            : "border-separator-border text-text-primary hover:bg-background-primary-hover"
                        }`}
                      >
                        {y}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {customDateMode === "Half-year" &&
              ["2024", "2025", "2026", "2027", "2028"].map((year) => (
                <div key={year} className="flex flex-col gap-2">
                  <div className="text-caption-1-medium text-text-secondary">{year}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {["H1", "H2"].map((h) => {
                      const val = `${year} ${h}`;
                      const isSelected = customDateSelection === val;
                      return (
                        <button
                          key={`${year}-${h}`}
                          type="button"
                          onClick={() => setCustomDateSelection(val)}
                          className={`border rounded-full py-1.5 text-caption-1-medium transition-colors cursor-pointer ${
                            isSelected
                              ? "border-border-focus-ring bg-badge-new-background text-badge-new-text"
                              : "border-separator-border text-text-primary hover:bg-background-primary-hover"
                          }`}
                        >
                          {h}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

            {customDateMode === "Day" &&
              (() => {
                const getMonthData = (offset) => {
                  const d = new Date();
                  d.setDate(1);
                  d.setMonth(d.getMonth() + offset);
                  const year = d.getFullYear();
                  const month = d.getMonth();
                  const daysInMonth = new Date(year, month + 1, 0).getDate();
                  const firstDay = new Date(year, month, 1).getDay();
                  const monthName = d.toLocaleString("default", {
                    month: "long",
                  });
                  return { year, month, daysInMonth, firstDay, monthName };
                };

                const left = getMonthData(customDateMonthOffset);
                const right = getMonthData(customDateMonthOffset + 1);

                const renderCalendar = (data, isRight) => {
                  return (
                    <div className="flex-1 flex flex-col gap-3">
                      <div className="flex items-center justify-between px-1">
                        <div className="text-body-2-semibold text-text-primary">
                          {data.monthName} {data.year}
                        </div>
                        {isRight && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setCustomDateMonthOffset((prev) => prev - 1)
                              }
                              className="text-text-secondary hover:text-text-primary cursor-pointer"
                            >
                              <ChevronLeft size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCustomDateMonthOffset((prev) => prev + 1)
                              }
                              className="text-text-secondary hover:text-text-primary cursor-pointer"
                            >
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-7 text-caption-1-regular text-center">
                        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                          <div
                            key={d}
                            className={`py-1.5 ${
                              d === "Su" || d === "Sa" ? "bg-background-secondary-default/50" : ""
                            } text-text-tertiary font-medium`}
                          >
                            {d}
                          </div>
                        ))}

                        {Array.from({ length: data.firstDay }).map((_, i) => (
                          <div
                            key={`empty-${i}`}
                            className={`py-1.5 ${
                              i === 0 ? "bg-background-secondary-default/50" : ""
                            }`}
                          ></div>
                        ))}

                        {Array.from(
                          { length: data.daysInMonth },
                          (_, i) => i + 1,
                        ).map((day) => {
                          const isWeekend =
                            (day + data.firstDay - 1) % 7 === 0 ||
                            (day + data.firstDay) % 7 === 0;
                          const val = `${data.monthName.substring(
                            0,
                            3,
                          )} ${day}, ${data.year}`;
                          const isSelected = customDateSelection === val;
                          return (
                            <div
                              key={day}
                              className={`flex items-center justify-center py-1.5 ${
                                isWeekend ? "bg-background-secondary-default/50" : ""
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setCustomDateSelection(val)}
                                className={`w-6 h-6 flex items-center justify-center rounded-full transition-colors text-caption-1-regular cursor-pointer ${
                                  isSelected
                                    ? "bg-accent-500 text-text-white font-medium"
                                    : "text-text-primary hover:bg-background-primary-hover"
                                }`}
                              >
                                {day}
                              </button>
                            </div>
                          );
                        })}

                        {Array.from({
                          length: (42 - (data.firstDay + data.daysInMonth)) % 7,
                        }).map((_, i) => {
                          const total = data.firstDay + data.daysInMonth;
                          const isWeekend =
                            (total + i) % 7 === 0 || (total + i + 1) % 7 === 0;
                          return (
                            <div
                              key={`empty-end-${i}`}
                              className={`py-1.5 ${
                                isWeekend ? "bg-background-secondary-default/50" : ""
                              }`}
                            ></div>
                          );
                        })}
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="flex flex-col sm:flex-row gap-6 sm:gap-8">
                    {renderCalendar(left, false)}
                    {renderCalendar(right, true)}
                  </div>
                );
              })()}
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button
          variant="secondary"
          size="small"
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          variant="primary"
          size="small"
          onClick={handleApply}
        >
          Apply
        </Button>
      </ModalFooter>
    </Modal>
  );
}
