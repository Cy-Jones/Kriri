"use client";

import { motion } from "motion/react";
import { SPRING_LAYOUT } from "@/lib/ease";
import { cn } from "@/lib/utils";
import { useDonutChart } from "./context";

export function DonutChartLegend({ renderDetail, renderValue, className }) {
  const {
    placed,
    active,
    setActive,
    onSelect,
    selectedId,
    formatValue,
    reduce,
    canHover,
  } = useDonutChart();

  return (
    <ul className={cn("space-y-1", className)}>
      {placed.map((segment, index) => {
        const focused = active === segment.id;
        return (
          <li key={segment.id}>
            <button
              type="button"
              data-donut-legend
              aria-pressed={onSelect ? selectedId === segment.id : undefined}
              onClick={() => onSelect?.(segment.id)}
              onPointerEnter={canHover ? () => setActive(segment.id) : undefined}
              onPointerLeave={canHover ? () => setActive(null) : undefined}
              onFocus={() => setActive(segment.id)}
              onBlur={() => setActive(null)}
              onKeyDown={(event) => {
                const step =
                  event.key === "ArrowDown"
                    ? 1
                    : event.key === "ArrowUp"
                      ? -1
                      : 0;
                if (!step) return;
                event.preventDefault();
                const rows = event.currentTarget
                  .closest("ul")
                  ?.querySelectorAll("[data-donut-legend]");
                rows?.[(index + step + placed.length) % placed.length]?.focus();
              }}
              className={cn(
                "w-full rounded-xl px-2.5 py-2 text-left outline-none transition-colors duration-150 cursor-pointer",
                "focus-visible:ring-2 focus-visible:ring-[#5e6ad2]/50",
                focused
                  ? "bg-black/[0.045] dark:bg-white/[0.06]"
                  : "hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
                selectedId === segment.id &&
                  "ring-1 ring-black/10 dark:ring-white/15",
              )}
            >
              <span className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.color }}
                />
                <span className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-foreground">
                  {segment.name}
                </span>
                <span className="shrink-0 text-right text-[12px] tabular-nums">
                  {renderValue ? (
                    renderValue(segment)
                  ) : (
                    <>
                      <span className="font-medium text-foreground">
                        {(segment.share * 100).toFixed(0)}%
                      </span>
                      <span className="ml-1.5 font-mono text-zinc-500 dark:text-[#8a8f98]">
                        {formatValue(segment.value)}
                      </span>
                    </>
                  )}
                </span>
              </span>
              {renderDetail ? (
                <span className="mt-0.5 block pl-4.5 text-[11px] text-zinc-500 dark:text-[#8a8f98]">
                  {renderDetail(segment)}
                </span>
              ) : null}
              <span
                aria-hidden="true"
                className="mt-1.5 ml-4.5 block h-1 overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.07]"
              >
                <motion.span
                  className="block h-full origin-left rounded-full"
                  style={{ backgroundColor: segment.color }}
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: segment.share }}
                  transition={
                    reduce
                      ? { duration: 0 }
                      : { ...SPRING_LAYOUT, delay: 0.15 + index * 0.05 }
                  }
                />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
