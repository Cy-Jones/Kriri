"use client";

import { cn } from "@/lib/utils";
import { DonutChartCenter } from "./center";
import { DonutContext, useDonutModel } from "./context";
import { DonutChartLegend } from "./legend";
import { DonutChartPlot } from "./plot";

/**
 * Interactive spring-animated Donut Chart (ported cleanly from beui.dev/charts/donut-chart).
 */
export function DonutChart({ className, children, ...props }) {
  const model = useDonutModel(props);
  return (
    <DonutContext.Provider value={model}>
      <div className={cn("w-full", className)}>
        {children ?? (
          <div className="flex flex-col gap-4">
            <DonutChartPlot>
              <DonutChartCenter />
            </DonutChartPlot>
            <DonutChartLegend />
          </div>
        )}
      </div>
    </DonutContext.Provider>
  );
}

export { DonutChartCenter } from "./center";
export { DonutChartLegend } from "./legend";
export { DonutChartPlot } from "./plot";
export { useDonutChart } from "./context";
