"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { DigitSwap } from "@/registry/components/digit-swap/digit-swap";
import { EASE_OUT } from "@/lib/ease";
import { cn } from "@/lib/utils";
import { useDonutChart } from "./context";

export function DonutChartCenter({ children, totalLabel = "Total", className }) {
  const { placed, active, total, formatValue, reduce } = useDonutChart();
  const segment = placed.find((item) => item.id === active) ?? null;
  const value = segment?.value ?? total;

  const [previous, setPrevious] = useState(value);
  const [direction, setDirection] = useState("up");
  if (value !== previous) {
    setPrevious(value);
    setDirection(value > previous ? "up" : "down");
  }

  if (children) {
    return (
      <div aria-live="polite" className={cn("relative max-w-[62%]", className)}>
        {children(segment, total)}
      </div>
    );
  }

  return (
    <div aria-live="polite" className={cn("relative max-w-[62%]", className)}>
      <p className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
        <DigitSwap value={formatValue(value)} direction={direction} />
      </p>
      <div className="relative mt-0.5 h-4 overflow-hidden">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.p
            key={segment?.id ?? "total"}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: "100%" }}
            animate={{ opacity: 1, y: "0%" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: "-100%" }}
            transition={{ duration: reduce ? 0.12 : 0.2, ease: EASE_OUT }}
            className="flex items-center justify-center gap-1.5 whitespace-nowrap text-[11.5px] leading-4 text-zinc-500 dark:text-[#8a8f98]"
          >
            {segment ? (
              <>
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.color }}
                />
                <span className="truncate">{segment.name}</span>
              </>
            ) : (
              totalLabel
            )}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
