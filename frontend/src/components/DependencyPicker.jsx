import { useState, useRef, useEffect, useMemo } from "react";
import { RiCloseLine, RiErrorWarningLine, RiLoader4Line, RiSearchLine } from "@remixicon/react";
import PickerPortal from "./PickerPortal";
import { dataStore } from "../lib/dataStore";
import { playUiSound } from "../lib/sound";
import { getStatusIcon } from "./StatusPicker";
import { getPriorityIcon } from "./PriorityPicker";
import { cx } from "@/utils/cx";

export default function DependencyPicker({
  isOpen,
  onClose,
  currentTaskId,
  existingDependencyIds = new Set(),
  onAddDependency,
  align = "left",
  title = "Add blocking task",
}) {
  const [search, setSearch] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  // Auto-focus input when opened
  useEffect(() => {
    if (isOpen) {
      setSearch("");
      setSelectedIndex(0);
      setError("");
      const timer = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Filter available tasks from dataStore
  const candidateTasks = useMemo(() => {
    const allTasks = dataStore.getTasksSnapshot();
    const currentIdStr = String(currentTaskId);
    const query = search.trim().toLowerCase();

    return allTasks
      .filter((t) => {
        if (!t || String(t.id) === currentIdStr) return false;
        if (existingDependencyIds.has(t.id) || existingDependencyIds.has(String(t.id))) return false;

        if (!query) return true;

        const titleMatch = (t.title || "").toLowerCase().includes(query);
        const idMatch = String(t.id).includes(query);
        const identMatch = (t.project_identifier || "").toLowerCase().includes(query);
        const fullIdent = `${t.project_identifier || ""}-${t.id}`.toLowerCase();
        return titleMatch || idMatch || identMatch || fullIdent.includes(query);
      })
      .slice(0, 30); // 30 items max for 120Hz snappy rendering
  }, [search, currentTaskId, existingDependencyIds]);

  // Reset selected index when candidateTasks change
  useEffect(() => {
    setSelectedIndex(0);
  }, [candidateTasks.length, search]);

  // Keyboard navigation (ArrowDown, ArrowUp, Enter, Escape)
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          candidateTasks.length > 0 ? (prev + 1) % candidateTasks.length : 0
        );
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          candidateTasks.length > 0
            ? (prev - 1 + candidateTasks.length) % candidateTasks.length
            : 0
        );
        return;
      }
      if (e.key === "Enter" && candidateTasks[selectedIndex]) {
        e.preventDefault();
        handleSelect(candidateTasks[selectedIndex]);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, candidateTasks, selectedIndex, onClose]);

  const handleSelect = async (task) => {
    if (isSubmitting || !task) return;
    setError("");
    setIsSubmitting(true);
    playUiSound("toggle");

    try {
      await onAddDependency(task.id);
      playUiSound("chime");
      onClose();
    } catch (err) {
      playUiSound("toggle");
      const errMsg =
        err?.response?.data?.error ||
        err?.message ||
        "Failed to add dependency link";
      setError(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <PickerPortal onClose={onClose} align={align}>
      <div
        className="flex w-[340px] max-w-[calc(100vw-24px)] max-h-[380px] flex-col overflow-hidden rounded-2xl border border-border-button-default bg-background-primary-default text-text-primary shadow-dropdown animate-in fade-in-0 zoom-in-95 duration-150 sm:w-[380px]"
        data-testid="dependency-combobox"
      >
        {/* Header & Search Input */}
        <div className="border-b border-separator-border p-2.5">
          <div className="mb-2 flex items-center justify-between px-0.5">
            <span className="text-caption-1-medium text-text-secondary">
              {title}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex size-5 cursor-pointer items-center justify-center rounded-md text-foreground-icon-tertiary transition-colors hover:bg-dropdown-item-hover-background hover:text-text-primary"
            >
              <RiCloseLine className="size-3.5" />
            </button>
          </div>

          <div className="relative flex items-center">
            <RiSearchLine className="pointer-events-none absolute left-2.5 size-4 text-foreground-icon-tertiary" />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, ID, or KRI-..."
              className="w-full rounded-lg border border-border-button-default bg-background-secondary-default py-1.5 pl-8 pr-7 text-caption-1-regular text-text-primary outline-none transition-colors placeholder:text-text-placeholder focus:border-border-focus-ring"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 flex size-4 cursor-pointer items-center justify-center rounded text-foreground-icon-tertiary hover:text-text-primary"
              >
                <RiCloseLine className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Cycle Detection / API Error Banner */}
        {error && (
          <div
            className="mx-2.5 mt-2 flex items-start gap-1.5 rounded-lg border border-border-button-default bg-status-red-background px-2.5 py-2 text-caption-1-regular text-status-red-text"
            data-testid="dependency-error-banner"
          >
            <RiErrorWarningLine className="mt-0.5 size-3.5 shrink-0" />
            <div className="flex-1 leading-tight">{error}</div>
          </div>
        )}

        {/* Task List */}
        <div className="custom-scrollbar flex max-h-[260px] flex-1 flex-col gap-0.5 overflow-y-auto p-1.5">
          {candidateTasks.length === 0 ? (
            <div className="py-6 text-center text-caption-1-regular text-text-tertiary">
              {search ? "No matching tasks found" : "No available tasks to link"}
            </div>
          ) : (
            candidateTasks.map((task, idx) => {
              const isHighlighted = idx === selectedIndex;
              const fullIdent = task.project_identifier
                ? `${task.project_identifier}-${task.id}`
                : `#${task.id}`;

              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => handleSelect(task)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={cx(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-2lg px-2.5 py-2 text-start text-caption-1-medium transition-colors outline-none",
                    isHighlighted
                      ? "bg-dropdown-item-hover-background text-text-primary"
                      : "text-text-secondary hover:bg-dropdown-item-hover-background hover:text-text-primary"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0">
                      {getStatusIcon(task.status)}
                    </span>
                    <span className="shrink-0 text-caption-1-regular text-text-tertiary tabular-nums">
                      {fullIdent}
                    </span>
                    <span className="truncate text-body-2-medium text-text-primary">
                      {task.title}
                    </span>
                  </div>

                  <div className="ml-2 flex shrink-0 items-center gap-1.5">
                    <span className="shrink-0">
                      {getPriorityIcon(task.priority || "No priority")}
                    </span>
                    {isSubmitting && isHighlighted && (
                      <RiLoader4Line className="size-3.5 animate-spin text-accent-500" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </PickerPortal>
  );
}
