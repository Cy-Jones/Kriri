import React from "react";
import { Skeleton, SkeletonText } from "@/components/base/skeleton/skeleton";

const CARD_SHELL =
  "rounded-[22px] border border-[var(--kriri-card-border,var(--color-border-button-default))] bg-[var(--kriri-card-bg,var(--color-background-primary-default))] shadow-[var(--kriri-card-shadow)]";

// ============================================================================
// 1. TASKS LIST SKELETON
// ============================================================================
export function TasksListSkeleton({ rowCount = 8 }) {
  return (
    <div
      aria-busy
      className="flex-1 overflow-y-auto custom-scrollbar flex flex-col pb-16 min-h-0 divide-y divide-separator-border motion-reduce:animate-none"
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <Skeleton className="size-3.5 rounded-sm shrink-0" />
        <Skeleton shape="text" className="w-24 h-3.5" />
        <Skeleton shape="circle" className="w-5 h-3" />
      </div>

      {Array.from({ length: rowCount }).map((_, i) => (
        <div
          key={i}
          className="flex items-center justify-between px-3 py-2.5 h-[40px]"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Skeleton shape="circle" className="size-4 shrink-0" />
            <Skeleton shape="text" className="w-16 h-3 shrink-0" />
            <Skeleton
              shape="text"
              className="h-3.5"
              style={{ width: `${30 + ((i * 17) % 35)}%` }}
            />
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Skeleton shape="circle" className="w-16 h-4" />
            <Skeleton shape="circle" className="size-5 shrink-0" />
            <Skeleton shape="text" className="w-14 h-3" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// 2. TASKS BOARD SKELETON
// ============================================================================
export function TasksBoardSkeleton({ columnCount = 4 }) {
  const columnTitles = ["To Do", "In Progress", "In Review", "Done"];
  return (
    <div
      aria-busy
      className="flex-1 flex gap-4 overflow-x-auto custom-scrollbar pb-6 min-h-0 motion-reduce:animate-none"
    >
      {Array.from({ length: columnCount }).map((_, colIdx) => (
        <div
          key={colIdx}
          className="w-[300px] shrink-0 flex flex-col gap-2.5 bg-background-secondary-default border border-border-button-default rounded-2xl p-3"
        >
          <div className="flex items-center justify-between pb-1">
            <div className="flex items-center gap-2">
              <Skeleton shape="circle" className="size-2.5 shrink-0" />
              <span className="text-caption-1-semibold text-text-tertiary">
                {columnTitles[colIdx] || "Column"}
              </span>
              <Skeleton shape="circle" className="w-4 h-3.5" />
            </div>
            <Skeleton className="size-4 rounded-sm" />
          </div>

          {Array.from({ length: 3 - (colIdx % 2) }).map((__, cardIdx) => (
            <div
              key={cardIdx}
              className="rounded-xl p-3 bg-background-primary-default border border-separator-border flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between">
                <Skeleton shape="text" className="w-14 h-3" />
                <Skeleton shape="circle" className="size-3.5" />
              </div>
              <Skeleton
                shape="text"
                className="h-3.5"
                style={{ width: `${60 + ((cardIdx * 23) % 35)}%` }}
              />
              <div className="flex items-center justify-between pt-1">
                <Skeleton shape="text" className="w-12 h-3" />
                <Skeleton shape="circle" className="size-5" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// 3. PROJECTS LIST SKELETON
// ============================================================================
export function ProjectsListSkeleton({ rowCount = 6 }) {
  return (
    <div
      aria-busy
      className="flex-1 overflow-y-auto custom-scrollbar flex flex-col pb-16 min-h-0 divide-y divide-separator-border motion-reduce:animate-none"
    >
      {Array.from({ length: rowCount }).map((_, i) => (
        <div
          key={i}
          className="flex items-center justify-between px-3 py-3 h-[48px]"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <Skeleton className="size-4 rounded-sm shrink-0" />
            <Skeleton shape="text" className="w-14 h-3.5 shrink-0" />
            <Skeleton
              shape="text"
              className="h-4"
              style={{ width: `${35 + ((i * 19) % 30)}%` }}
            />
          </div>
          <div className="flex items-center gap-5 shrink-0">
            <Skeleton shape="circle" className="w-16 h-5" />
            <Skeleton shape="circle" className="size-5 shrink-0" />
            <Skeleton shape="circle" className="w-20 h-2" />
            <Skeleton shape="text" className="w-14 h-3.5" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// 4. PROJECTS BOARD SKELETON
// ============================================================================
export function ProjectsBoardSkeleton({ columnCount = 3 }) {
  const columnTitles = ["Planned", "In Progress", "Completed"];
  return (
    <div
      aria-busy
      className="flex-1 flex gap-4 overflow-x-auto custom-scrollbar pb-6 min-h-0 motion-reduce:animate-none"
    >
      {Array.from({ length: columnCount }).map((_, colIdx) => (
        <div
          key={colIdx}
          className="w-[320px] shrink-0 flex flex-col gap-3 bg-background-secondary-default border border-border-button-default rounded-2xl p-3.5"
        >
          <div className="flex items-center justify-between pb-1">
            <div className="flex items-center gap-2">
              <Skeleton shape="circle" className="size-2.5 shrink-0" />
              <span className="text-caption-1-semibold text-text-tertiary">
                {columnTitles[colIdx]}
              </span>
            </div>
            <Skeleton className="size-4 rounded-sm" />
          </div>

          {Array.from({ length: 3 }).map((__, cardIdx) => (
            <div
              key={cardIdx}
              className="rounded-xl p-3.5 bg-background-primary-default border border-separator-border flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <Skeleton shape="text" className="w-16 h-3" />
                <Skeleton shape="circle" className="size-4" />
              </div>
              <Skeleton
                shape="text"
                className="h-4"
                style={{ width: `${65 + ((cardIdx * 19) % 25)}%` }}
              />
              <Skeleton shape="circle" className="w-full h-1.5" />
              <div className="flex items-center justify-between pt-1">
                <Skeleton shape="text" className="w-14 h-3.5" />
                <Skeleton shape="circle" className="size-5" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

// ============================================================================
// 5. PROJECTS TIMELINE SKELETON (Gantt Scale + Milestone Tracks)
// ============================================================================
export function ProjectsTimelineSkeleton() {
  const months = ["Sep 2026", "Oct 2026", "Nov 2026", "Dec 2026", "Jan 2027"];
  return (
    <div
      aria-busy
      className="flex-1 flex flex-col min-h-0 overflow-hidden relative border-t border-separator-border motion-reduce:animate-none"
    >
      {/* Controls Bar Skeleton */}
      <div className="flex items-center justify-between px-6 py-2.5 bg-background-secondary-default border-b border-separator-border">
        <div className="flex items-center gap-3">
          <Skeleton shape="text" className="w-24 h-3.5" />
          <Skeleton shape="circle" className="size-2" />
          <Skeleton shape="text" className="w-20 h-3" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="w-40 h-7 rounded-2lg" />
          <Skeleton shape="circle" className="w-24 h-7" />
        </div>
      </div>

      {/* Gantt Header Scale */}
      <div className="flex border-b border-separator-border bg-background-secondary-default">
        <div className="w-[240px] shrink-0 px-4 py-2 text-caption-1-medium text-text-tertiary border-r border-separator-border">
          Project
        </div>
        <div className="flex-1 flex divide-x divide-separator-border">
          {months.map((m, i) => (
            <div key={i} className="flex-1 px-3 py-2 text-caption-1-regular text-text-tertiary font-mono">
              {m}
            </div>
          ))}
        </div>
      </div>

      {/* Gantt Rows */}
      <div className="flex-1 overflow-hidden divide-y divide-separator-border">
        {[
          { left: "15%", width: "45%" },
          { left: "25%", width: "35%" },
          { left: "40%", width: "50%" },
          { left: "10%", width: "30%" },
          { left: "30%", width: "40%" },
          { left: "55%", width: "35%" },
        ].map((bar, i) => (
          <div key={i} className="flex items-center h-[52px]">
            <div className="w-[240px] shrink-0 px-4 flex items-center gap-2.5 border-r border-separator-border">
              <Skeleton className="size-4 rounded-sm shrink-0" />
              <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                <Skeleton
                  shape="text"
                  className="h-3.5"
                  style={{ width: `${50 + ((i * 19) % 40)}%` }}
                />
                <Skeleton shape="text" className="w-12 h-2.5" />
              </div>
            </div>

            <div className="flex-1 h-full relative px-4 flex items-center">
              <Skeleton
                className="h-6 rounded-lg"
                style={{ marginLeft: bar.left, width: bar.width }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 6. DASHBOARD SKELETON (12-Column Bento Grid: S1-S4, AN, RE, PR, TM)
// ============================================================================
export function DashboardSkeleton() {
  return (
    <div
      aria-busy
      className="flex flex-col min-h-full relative w-full motion-reduce:animate-none"
    >
      <div className="flex flex-col gap-5 w-full pb-8 md:pb-12">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <Skeleton shape="text" className="w-32 h-7" />
            <Skeleton shape="text" className="w-56 h-3.5" />
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Skeleton className="w-32 h-8 rounded-2lg" />
            <Skeleton shape="circle" className="w-28 h-8" />
          </div>
        </div>

        {/* 12-Column Responsive Bento Grid */}
        <div className="kriri-grid w-full">
          {[
            { cls: "kriri-s1", titleW: "w-24", capW: "w-24" },
            { cls: "kriri-s2", titleW: "w-24", capW: "w-24" },
            { cls: "kriri-s3", titleW: "w-28", capW: "w-24" },
            { cls: "kriri-s4", titleW: "w-28", capW: "w-20" },
          ].map((card) => (
            <div
              key={card.cls}
              className={`${card.cls} kriri-card rounded-2xl bg-[var(--kriri-sunken-bg)] border border-[var(--kriri-card-border,var(--color-border-button-default))] p-[5px] flex flex-col`}
            >
              <div className="flex items-center justify-between px-2.5 pt-1.5 pb-2">
                <Skeleton shape="text" className={`${card.titleW} h-3.5`} />
                <Skeleton shape="circle" className="size-4" />
              </div>
              <div className="rounded-[11px] bg-[var(--kriri-card-bg,var(--color-background-primary-default))] border border-separator-border px-3.5 py-3 flex flex-col gap-3">
                <Skeleton className="w-16 h-7 rounded-md" />
                <Skeleton shape="circle" className="w-full h-2" />
                <Skeleton shape="text" className={`${card.capW} h-3`} />
              </div>
            </div>
          ))}

          {/* Card AN: Delivery Velocity Chart Frame */}
          <div className={`kriri-an kriri-card ${CARD_SHELL} p-5 sm:p-6 flex flex-col justify-between`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex flex-col gap-2">
                <Skeleton shape="text" className="w-40 h-4" />
                <Skeleton shape="text" className="w-56 h-3.5" />
              </div>
              <Skeleton className="w-32 h-8 rounded-lg" />
            </div>
            <Skeleton className="w-full h-[220px] rounded-2xl" />
          </div>

          {/* Card RE: Delivery Cadence */}
          <div className={`kriri-re kriri-card ${CARD_SHELL} p-5 sm:p-6 flex flex-col justify-between gap-4`}>
            <div className="flex items-center justify-between">
              <Skeleton shape="text" className="w-28 h-4" />
              <Skeleton className="w-24 h-6 rounded-lg" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-xl" />
              ))}
            </div>
            <Skeleton className="w-full h-24 rounded-xl" />
          </div>

          {/* Card PR: Project Health */}
          <div className={`kriri-pr kriri-card ${CARD_SHELL} p-5 sm:p-6 flex flex-col justify-between gap-4`}>
            <div className="flex items-center justify-between">
              <Skeleton shape="text" className="w-28 h-4" />
              <div className="flex items-center gap-1.5">
                <Skeleton className="w-24 h-7 rounded-lg" />
                <Skeleton className="size-7 rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-xl border border-separator-border bg-[var(--kriri-sunken-bg)] p-3 flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between">
                    <Skeleton shape="text" className="w-16 h-3" />
                    <Skeleton shape="circle" className="w-14 h-4" />
                  </div>
                  <Skeleton shape="text" className="w-4/5 h-3.5" />
                  <Skeleton shape="circle" className="w-full h-1.5" />
                </div>
              ))}
            </div>
            <Skeleton className="w-full h-8 rounded-lg" />
          </div>

          {/* Card TM: Workflow Funnel */}
          <div className={`kriri-tm kriri-card ${CARD_SHELL} p-5 sm:p-6 flex flex-col justify-between gap-4`}>
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-1.5">
                <Skeleton shape="text" className="w-32 h-4" />
                <Skeleton shape="text" className="w-40 h-3" />
              </div>
              <Skeleton className="w-20 h-6 rounded-lg" />
            </div>
            <div className="flex items-center justify-between gap-6 my-auto">
              <Skeleton shape="circle" className="size-44 shrink-0" />
              <div className="flex-1 flex flex-col gap-3">
                <Skeleton className="w-20 h-8 rounded-md" />
                <SkeletonText lines={2} />
                <Skeleton className="w-36 h-8 rounded-lg" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. INBOX SKELETON (Split-Pane: 320px Notifications List + Detail Preview)
// ============================================================================
export function InboxSkeleton() {
  return (
    <div
      aria-busy
      className="flex h-full w-full bg-[var(--card-bg)] text-foreground motion-reduce:animate-none"
    >
      {/* Left Notifications List (320px) */}
      <div className="w-full md:w-[320px] md:flex-shrink-0 border-r border-separator-border flex flex-col bg-transparent">
        <div className="h-12 flex items-center justify-between px-3 border-b border-separator-border shrink-0">
          <div className="flex items-center gap-2">
            <Skeleton shape="text" className="w-16 h-4" />
            <Skeleton shape="circle" className="w-5 h-4" />
          </div>
          <div className="flex items-center gap-1.5">
            <Skeleton className="size-6 rounded-md" />
            <Skeleton className="size-6 rounded-md" />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-separator-border">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="p-3 flex items-start gap-3">
              <Skeleton shape="circle" className="size-7 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton
                    shape="text"
                    className="h-3.5"
                    style={{ width: `${45 + ((i * 19) % 35)}%` }}
                  />
                  <Skeleton shape="text" className="w-10 h-2.5 shrink-0" />
                </div>
                <Skeleton
                  shape="text"
                  className="h-3"
                  style={{ width: `${60 + ((i * 13) % 30)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Detail Preview Pane */}
      <div className="hidden md:flex flex-1 flex-col bg-transparent overflow-hidden">
        <div className="h-12 flex items-center justify-between px-6 border-b border-separator-border shrink-0">
          <div className="flex items-center gap-2">
            <Skeleton shape="text" className="w-14 h-4" />
            <Skeleton shape="circle" className="size-2" />
            <Skeleton shape="text" className="w-24 h-4" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="size-7 rounded-md" />
            <Skeleton className="size-7 rounded-md" />
          </div>
        </div>

        <div className="flex-1 p-8 flex flex-col gap-6 max-w-2xl">
          <div className="flex items-center gap-3">
            <Skeleton shape="circle" className="size-10 shrink-0" />
            <div className="flex flex-col gap-2">
              <Skeleton shape="text" className="w-32 h-4" />
              <Skeleton shape="text" className="w-20 h-3" />
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-border-button-default bg-background-secondary-default flex flex-col gap-3">
            <Skeleton shape="text" className="w-3/4 h-4" />
            <SkeletonText lines={2} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 8. ANALYTICS SKELETON (4 KPI Cards + Velocity Chart + Flow Breakdown)
// ============================================================================
export function AnalyticsSkeleton() {
  return (
    <div
      aria-busy
      className="w-full flex flex-col min-h-full md:h-full motion-reduce:animate-none"
    >
      <div className="flex items-center justify-between gap-3 mb-4 sm:mb-6 shrink-0 min-h-[38px]">
        <Skeleton shape="text" className="w-28 h-6" />
        <div className="flex items-center gap-2">
          <Skeleton className="w-48 h-8 rounded-2lg" />
          <Skeleton className="size-7 rounded-md" />
        </div>
      </div>

      <div className="w-full md:flex-1 md:overflow-y-auto">
        <div className="flex flex-col gap-5 max-w-6xl mx-auto w-full pb-6 sm:pb-16">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="p-4 sm:p-5 rounded-2xl border border-[var(--kriri-card-border,var(--color-border-button-default))] bg-[var(--kriri-card-bg,var(--color-background-primary-default))] flex flex-col justify-between shadow-xs gap-3"
              >
                <Skeleton shape="text" className="w-28 h-3.5" />
                <Skeleton className="w-16 h-7 rounded-md" />
                <Skeleton shape="circle" className="w-full h-1.5" />
              </div>
            ))}
          </div>

          <div className="p-5 sm:p-6 rounded-2xl border border-[var(--kriri-card-border,var(--color-border-button-default))] bg-[var(--kriri-card-bg,var(--color-background-primary-default))] shadow-xs flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col gap-2">
                <Skeleton shape="text" className="w-40 h-4" />
                <Skeleton shape="text" className="w-56 h-3" />
              </div>
              <Skeleton className="w-64 h-8 rounded-2lg" />
            </div>
            <Skeleton className="w-full h-[220px] rounded-2xl" />
          </div>

          <div className="p-5 sm:p-6 rounded-2xl border border-[var(--kriri-card-border,var(--color-border-button-default))] bg-[var(--kriri-card-bg,var(--color-background-primary-default))] shadow-xs flex flex-col gap-3">
            <Skeleton shape="text" className="w-40 h-4" />
            <div className="divide-y divide-separator-border mt-1">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-4 rounded-sm" />
                    <Skeleton
                      shape="text"
                      className="h-3.5"
                      style={{ width: `${120 + i * 30}px` }}
                    />
                  </div>
                  <div className="flex items-center gap-4">
                    <Skeleton shape="circle" className="w-24 h-2" />
                    <Skeleton shape="text" className="w-10 h-3" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 9. TEAM SKELETON (Workload Card + Members Table)
// ============================================================================
export function TeamSkeleton() {
  return (
    <div
      aria-busy
      className="w-full flex flex-col min-h-full md:h-full relative motion-reduce:animate-none"
    >
      <div className="flex items-center justify-between gap-3 min-h-[38px] mb-2.5">
        <Skeleton shape="text" className="w-40 h-6" />
        <Skeleton shape="circle" className="w-28 h-8" />
      </div>

      <div className="flex items-center justify-between gap-2 mb-4 min-h-[30px]">
        <div className="flex items-center gap-2">
          <Skeleton shape="circle" className="w-16 h-5" />
          <Skeleton shape="text" className="w-48 h-3" />
        </div>
        <Skeleton className="w-44 h-7 rounded-lg" />
      </div>

      <div className="flex flex-col border border-[var(--kriri-card-border,var(--color-border-button-default))] rounded-2xl bg-[var(--kriri-card-bg,var(--color-background-primary-default))] overflow-hidden shadow-xs divide-y divide-separator-border mb-6">
        <div className="px-5 py-3 flex items-center justify-between">
          <Skeleton shape="text" className="w-16 h-3" />
          <div className="flex items-center gap-12">
            <Skeleton shape="text" className="w-14 h-3" />
            <Skeleton shape="text" className="w-16 h-3" />
            <Skeleton shape="text" className="w-6 h-3" />
          </div>
        </div>

        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="px-5 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton shape="circle" className="size-8 shrink-0" />
              <div className="flex flex-col gap-1.5">
                <Skeleton
                  shape="text"
                  className="h-3.5"
                  style={{ width: `${90 + ((i * 23) % 40)}px` }}
                />
                <Skeleton shape="text" className="w-32 h-2.5" />
              </div>
            </div>
            <div className="flex items-center gap-12">
              <Skeleton shape="circle" className="w-16 h-5" />
              <Skeleton shape="text" className="w-20 h-3" />
              <Skeleton className="size-6 rounded-md" />
            </div>
          </div>
        ))}
      </div>

      <div className="w-full p-4 rounded-2xl border border-border-button-default bg-background-secondary-default mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Skeleton className="size-8 rounded-lg" />
          <div className="flex flex-col gap-1.5">
            <Skeleton shape="text" className="w-36 h-3.5" />
            <Skeleton shape="text" className="w-64 h-2.5" />
          </div>
        </div>
        <Skeleton className="w-20 h-7 rounded-lg" />
      </div>
    </div>
  );
}

// ============================================================================
// 10. PROJECT DETAILS SKELETON (Breadcrumbs + Tabs + 2-Column Overview)
// ============================================================================
export function ProjectDetailsSkeleton() {
  return (
    <div
      aria-busy
      className="w-full flex-1 flex flex-col h-full min-h-0 min-w-0 bg-[var(--card-bg)] overflow-hidden text-foreground motion-reduce:animate-none"
    >
      <div className="h-[44px] shrink-0 flex items-center justify-between px-6 border-b border-separator-border bg-[var(--card-bg)]">
        <div className="flex items-center gap-2">
          <Skeleton shape="text" className="w-14 h-3.5" />
          <span className="text-text-tertiary">›</span>
          <Skeleton shape="text" className="w-24 h-3.5" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="size-6 rounded-md" />
          <Skeleton className="size-6 rounded-md" />
          <Skeleton className="size-6 rounded-md" />
        </div>
      </div>

      <div className="h-[42px] shrink-0 flex items-center gap-2 px-6 border-b border-separator-border bg-[var(--card-bg)]">
        {["Overview", "Issues", "Milestones"].map((tab, i) => (
          <Skeleton
            key={tab}
            shape="circle"
            className={i === 0 ? "w-20 h-6" : "w-16 h-6 opacity-60"}
          />
        ))}
      </div>

      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar px-6 sm:px-12 py-8 flex flex-col gap-6">
          <Skeleton className="w-2/3 h-8 rounded-lg" />
          <SkeletonText lines={3} />

          <div className="flex flex-col gap-3 pt-4 border-t border-separator-border">
            <Skeleton shape="text" className="w-24 h-4" />
            <div className="flex flex-col gap-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 rounded-xl bg-background-secondary-default border border-separator-border"
                >
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="size-3.5 rounded-sm" />
                    <Skeleton
                      shape="text"
                      className="h-3.5"
                      style={{ width: `${100 + i * 25}px` }}
                    />
                  </div>
                  <Skeleton shape="text" className="w-16 h-3" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="w-full md:w-[280px] shrink-0 border-t md:border-t-0 md:border-l border-separator-border p-5 flex flex-col gap-4 bg-[var(--card-bg)]">
          <Skeleton shape="text" className="w-20 h-3.5 mb-2" />
          {["Status", "Priority", "Health", "Lead", "Target date", "Teams"].map((prop) => (
            <div key={prop} className="grid grid-cols-[90px_1fr] items-center">
              <span className="text-body-2-regular text-text-tertiary">{prop}</span>
              <div className="flex items-center gap-2">
                <Skeleton shape="circle" className="size-3.5 shrink-0" />
                <Skeleton shape="text" className="w-16 h-3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 11. TASK DETAILS SKELETON (Full Page or Inside Modal)
// ============================================================================
export function TaskDetailsSkeleton({ isModal = false }) {
  return (
    <div
      aria-busy
      className={`w-full flex-1 flex flex-col h-full min-h-0 min-w-0 bg-[var(--card-bg)] overflow-hidden text-foreground motion-reduce:animate-none ${
        isModal ? "p-0" : ""
      }`}
    >
      {!isModal && (
        <div className="h-[44px] shrink-0 flex items-center justify-between px-6 border-b border-separator-border bg-[var(--card-bg)]">
          <div className="flex items-center gap-2">
            <Skeleton shape="text" className="w-12 h-3.5" />
            <span className="text-text-tertiary">›</span>
            <Skeleton shape="text" className="w-16 h-3.5" />
            <span className="text-text-tertiary">›</span>
            <Skeleton shape="text" className="w-20 h-3.5" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="size-6 rounded-md" />
            <Skeleton className="size-6 rounded-md" />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        <div
          className={`flex-1 min-w-0 overflow-y-auto custom-scrollbar flex flex-col gap-6 ${
            isModal ? "px-6 sm:px-10 py-6" : "px-6 sm:px-12 py-8"
          }`}
        >
          <Skeleton className="w-3/4 h-8 rounded-lg" />
          <SkeletonText lines={3} />

          <div className="flex flex-col gap-3 pt-3">
            <Skeleton shape="text" className="w-24 h-4" />
            <div className="flex flex-col gap-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 p-2.5 rounded-xl border border-separator-border bg-background-secondary-default"
                >
                  <Skeleton shape="circle" className="size-3.5 shrink-0" />
                  <Skeleton
                    shape="text"
                    className="h-3"
                    style={{ width: `${140 + i * 40}px` }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-4 border-t border-separator-border mt-4">
            <Skeleton shape="text" className="w-20 h-3.5" />
            <div className="flex items-start gap-3">
              <Skeleton shape="circle" className="size-6 shrink-0" />
              <div className="flex-1 p-3 rounded-xl border border-separator-border bg-background-secondary-default flex flex-col gap-2">
                <Skeleton shape="text" className="w-28 h-3" />
                <Skeleton shape="text" className="w-5/6 h-3" />
              </div>
            </div>
          </div>
        </div>

        <div
          className={`w-full md:w-[280px] shrink-0 border-t md:border-t-0 md:border-l border-separator-border flex flex-col gap-4 bg-[var(--card-bg)] ${
            isModal ? "p-4" : "p-5"
          }`}
        >
          <Skeleton shape="text" className="w-20 h-3.5 mb-1" />
          {["Status", "Assignee", "Priority", "Labels", "Project", "Due date"].map((prop) => (
            <div key={prop} className="grid grid-cols-[85px_1fr] items-center">
              <span className="text-body-2-regular text-text-tertiary">{prop}</span>
              <div className="flex items-center gap-2">
                <Skeleton shape="circle" className="size-3.5 shrink-0" />
                <Skeleton shape="text" className="w-16 h-3" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 12. SETTINGS SKELETON (Floating Sidebar + Unboxed Main Canvas Cards)
// ============================================================================
export function SettingsSkeleton() {
  return (
    <div
      aria-busy
      className="fixed inset-0 w-screen h-screen z-50 flex flex-col md:flex-row bg-background text-foreground select-none overflow-hidden motion-reduce:animate-none"
      style={{ backgroundColor: "var(--background)" }}
    >
      <div className="hidden md:flex shrink-0 p-2 pe-0">
        <div className="w-[248px] h-full rounded-3xl border border-border-button-default bg-background-secondary-default p-4 flex flex-col gap-6 shadow-sidebar">
          <div className="flex items-center justify-between px-1 py-1">
            <Skeleton shape="text" className="w-28 h-4" />
            <Skeleton className="size-6 rounded-md" />
          </div>
          <Skeleton className="w-full h-9 rounded-lg" />
          <div className="flex flex-col gap-4">
            {["Account", "Workspace"].map((cat) => (
              <div key={cat} className="flex flex-col gap-1.5">
                <span className="text-caption-1-semibold text-text-tertiary uppercase tracking-wider px-2">
                  {cat}
                </span>
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-2.5 px-2 py-1.5">
                    <Skeleton className="size-4 rounded-sm shrink-0" />
                    <Skeleton
                      shape="text"
                      className="h-3.5"
                      style={{ width: `${70 + ((i * 19) % 35)}px` }}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      <main className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto px-5 py-6 sm:px-8 sm:py-8 lg:px-10 bg-transparent">
        <div className="flex flex-col gap-2 mb-8">
          <Skeleton className="w-36 h-7 rounded-lg" />
          <Skeleton shape="text" className="w-72 h-3.5" />
        </div>

        <div className="flex flex-col gap-6">
          <div className="p-6 rounded-2xl border border-[var(--kriri-card-border,var(--color-border-button-default))] bg-[var(--kriri-card-bg,var(--color-background-primary-default))] flex flex-col gap-5">
            <div className="flex flex-col gap-1.5 pb-4 border-b border-separator-border">
              <Skeleton shape="text" className="w-32 h-4" />
              <Skeleton shape="text" className="w-64 h-3" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-28 rounded-xl" />
              ))}
            </div>
          </div>

          <div className="p-6 rounded-2xl border border-[var(--kriri-card-border,var(--color-border-button-default))] bg-[var(--kriri-card-bg,var(--color-background-primary-default))] flex flex-col gap-4">
            <Skeleton shape="text" className="w-36 h-4" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Skeleton className="w-full h-10 rounded-lg" />
              <Skeleton className="w-full h-10 rounded-lg" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

// ============================================================================
// 13. AGENT SKELETON (Suggestions + Message Stream + Bottom Prompt Input)
// ============================================================================
export function AgentSkeleton() {
  return (
    <div
      aria-busy
      className="w-full h-full flex flex-col bg-transparent text-foreground overflow-hidden motion-reduce:animate-none"
    >
      <div className="h-12 flex items-center justify-between px-6 border-b border-separator-border shrink-0">
        <div className="flex items-center gap-2.5">
          <Skeleton className="size-5 rounded-md" />
          <Skeleton shape="text" className="w-24 h-4" />
        </div>
        <Skeleton className="w-28 h-7 rounded-lg" />
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-8 max-w-3xl mx-auto w-full flex flex-col gap-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="p-3.5 rounded-2xl border border-border-button-default bg-background-secondary-default flex flex-col gap-2"
            >
              <Skeleton shape="text" className="w-24 h-3.5" />
              <Skeleton shape="text" className="w-full h-3" />
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <div className="p-3.5 rounded-2xl bg-background-secondary-default border border-border-button-default max-w-md w-2/3 flex flex-col gap-2">
            <Skeleton shape="text" className="w-full h-3.5" />
            <Skeleton shape="text" className="w-3/4 h-3.5" />
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Skeleton shape="circle" className="size-7 shrink-0 mt-0.5" />
          <div className="flex-1 p-4 rounded-2xl border border-border-button-default bg-background-secondary-default max-w-xl">
            <SkeletonText lines={4} />
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-separator-border max-w-3xl mx-auto w-full">
        <div className="h-12 rounded-2xl border border-border-button-default bg-background-secondary-default px-4 flex items-center justify-between">
          <Skeleton shape="text" className="w-48 h-3.5" />
          <Skeleton className="size-7 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 14. CONTEXTUAL ROUTE SKELETON DISPATCHER (Intelligent Deferred Threshold)
// ============================================================================
export function ContextualRouteSkeleton({ pathname = "", delayMs = 180 }) {
  const [show, setShow] = React.useState(delayMs <= 0);

  React.useEffect(() => {
    if (delayMs <= 0) {
      setShow(true);
      return;
    }
    const timer = setTimeout(() => {
      setShow(true);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  if (!show) return null;

  const cleanPath = (pathname || "").toLowerCase().split("?")[0].replace(/\/+$/, "");

  if (cleanPath === "/dashboard" || cleanPath === "") {
    return <DashboardSkeleton />;
  }
  if (cleanPath === "/inbox") {
    return <InboxSkeleton />;
  }
  if (cleanPath === "/tasks") {
    return <TasksListSkeleton />;
  }
  if (cleanPath.startsWith("/tasks/")) {
    return <TaskDetailsSkeleton isModal={false} />;
  }
  if (cleanPath === "/projects") {
    return <ProjectsListSkeleton />;
  }
  if (cleanPath.startsWith("/projects/")) {
    return <ProjectDetailsSkeleton />;
  }
  if (cleanPath === "/analytics") {
    return <AnalyticsSkeleton />;
  }
  if (cleanPath === "/team") {
    return <TeamSkeleton />;
  }
  if (cleanPath === "/agent") {
    return <AgentSkeleton />;
  }
  if (cleanPath === "/settings" || cleanPath.startsWith("/settings/")) {
    return <SettingsSkeleton />;
  }

  return (
    <div
      aria-busy
      className="flex-1 flex flex-col p-6 gap-6 motion-reduce:animate-none"
    >
      <Skeleton className="w-36 h-6 rounded-lg" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
