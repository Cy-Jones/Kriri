"use client";

import { motion, useInView } from "motion/react";
import { useRef, useState } from "react";
import { EASE_OUT, SPRING_LAYOUT } from "@/lib/ease";
import { cn } from "@/lib/utils";
import { useDonutChart } from "./context";
import { DONUT_SIZE } from "./model";

const CENTER = DONUT_SIZE / 2;
const RING_ORIGIN = {
  transformBox: "view-box",
  transformOrigin: `${CENTER}px ${CENTER}px`,
};

export function DonutChartPlot({ children, className }) {
  const { placed, radius, thickness, active, setActive, label, reduce, canHover } =
    useDonutChart();
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const shown = reduce || inView;
  const [entered, setEntered] = useState(false);

  return (
    <div
      ref={ref}
      className={cn("relative mx-auto aspect-square w-full max-w-[172px]", className)}
    >
      <svg
        viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
        role="img"
        aria-label={label}
        className="size-full overflow-visible"
      >
        <circle
          cx={CENTER}
          cy={CENTER}
          r={radius}
          fill="none"
          strokeWidth={thickness}
          className="stroke-black/[0.06] dark:stroke-white/[0.07]"
        />
        <motion.g
          style={RING_ORIGIN}
          initial={reduce ? false : { rotate: -90, scale: 0.88, opacity: 0 }}
          animate={shown ? { rotate: 0, scale: 1, opacity: 1 } : undefined}
          transition={{ duration: 0.75, ease: EASE_OUT }}
          onAnimationComplete={() => setEntered(true)}
        >
          {placed.map((segment, index) => {
            const focused = active === segment.id;
            const dimmed = active !== null && !focused;
            return (
              <motion.path
                key={segment.id}
                d={segment.path}
                fill="none"
                stroke={segment.color}
                strokeWidth={thickness}
                strokeLinecap="round"
                style={RING_ORIGIN}
                initial={reduce ? false : { opacity: 0 }}
                animate={
                  shown
                    ? { opacity: dimmed ? 0.3 : 1, scale: focused ? 1.05 : 1 }
                    : undefined
                }
                transition={
                  reduce
                    ? { duration: 0 }
                    : {
                        opacity: {
                          duration: 0.35,
                          ease: EASE_OUT,
                          delay: entered ? 0 : 0.1 + index * 0.05,
                        },
                        scale: SPRING_LAYOUT,
                      }
                }
                pointerEvents="none"
                aria-hidden="true"
              />
            );
          })}
        </motion.g>
        <g>
          {placed.map((segment) => (
            <path
              key={segment.id}
              d={segment.path}
              fill="none"
              stroke="transparent"
              strokeWidth={thickness + 8}
              strokeLinecap="round"
              pointerEvents={shown ? "stroke" : "none"}
              className="cursor-pointer"
              onPointerEnter={canHover ? () => setActive(segment.id) : undefined}
              onPointerLeave={canHover ? () => setActive(null) : undefined}
              onClick={() => setActive(active === segment.id ? null : segment.id)}
            />
          ))}
        </g>
      </svg>
      {children ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-center">
          {children}
        </div>
      ) : null}
    </div>
  );
}
