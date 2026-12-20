import { useState, useEffect } from "react";
import { Sparkles, AlertTriangle, RefreshCw, ChevronDown } from "lucide-react";
import { api } from "../../lib/api";
import { Chip } from "@/components/base/badges/chip";
import { cx } from "@/utils/cx";
import FormattedAIMessage from "./FormattedAIMessage";

export default function ProjectHealthCard({ projectId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const fetchHealth = async () => {
    if (!projectId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/ai/projects/${projectId}/health`);
      setData(res);
    } catch (err) {
      console.error("Failed to load project health:", err);
      setError(err.message || "Unable to compute health score.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, [projectId]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-3 text-caption-1-medium text-text-tertiary border-y border-separator-border mb-6">
        <RefreshCw size={13} className="animate-spin text-accent-500" />
        <span>Calculating project health & risk signals...</span>
      </div>
    );
  }

  if (error || !data) {
    return null;
  }

  const score = Number(data.healthScore ?? 80);
  const chipColor =
    score >= 80 ? "green" : score >= 60 ? "amber" : "rose";
  const barColor =
    score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-amber-500" : "bg-rose-500";
  const riskColor =
    score >= 80 ? "text-emerald-600 dark:text-emerald-400" : score >= 60 ? "text-amber-600 dark:text-amber-400" : "text-rose-500";

  return (
    <div className="flex flex-col gap-3 py-4 border-y border-separator-border mb-6">
      {/* Header Row — clean, flat, directly on main background */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-accent-500 shrink-0" />
          <span className="text-body-2-semibold text-text-primary">
            AI Project Health
          </span>
          <Chip variant="subtle" color={chipColor} size="sm">
            {data.healthStatus}
          </Chip>
        </div>

        <div className="flex items-center gap-2">
          {data.explanation && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-caption-1-medium text-text-secondary hover:bg-dropdown-item-hover-background hover:text-text-primary transition-colors cursor-pointer"
            >
              <span>{expanded ? "Hide analysis" : "View analysis"}</span>
              <ChevronDown
                size={13}
                className={cx("transition-transform duration-150", expanded && "rotate-180")}
              />
            </button>
          )}
          <button
            type="button"
            onClick={fetchHealth}
            className="size-7 flex items-center justify-center rounded-lg text-foreground-icon-tertiary hover:text-text-primary hover:bg-dropdown-item-hover-background transition-colors cursor-pointer"
            title="Re-run health evaluation"
            aria-label="Re-run health evaluation"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Inline Metric Strip — zero nested boxes */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-end">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-text-tertiary">Health score</span>
          <div className="flex items-baseline gap-1">
            <span className="text-[22px] font-semibold tracking-tight text-text-primary tabular-nums leading-none">
              {score}
            </span>
            <span className="text-caption-1-medium text-text-tertiary">/100</span>
          </div>
          <div className="h-1 w-full max-w-[120px] rounded-full bg-background-secondary-default overflow-hidden mt-0.5">
            <div
              className={cx("h-full rounded-full transition-[width] duration-300", barColor)}
              style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-medium text-text-tertiary">Completion</span>
          <span className="text-[16px] font-semibold text-text-primary tabular-nums">
            {data.metrics?.completionRate ?? 0}%
          </span>
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-medium text-text-tertiary">Overdue issues</span>
          <span
            className={cx(
              "text-[16px] font-semibold tabular-nums",
              (data.metrics?.overdueTasks ?? 0) > 0 ? "text-rose-500" : "text-text-primary",
            )}
          >
            {data.metrics?.overdueTasks ?? 0}
          </span>
        </div>

        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-medium text-text-tertiary">Risk level</span>
          <span className={cx("text-[15px] font-semibold", riskColor)}>
            {data.riskLevel}
          </span>
        </div>
      </div>

      {/* Compact inline risks */}
      {data.risks && data.risks.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {data.risks.map((r, i) => (
            <div
              key={i}
              className="inline-flex items-center gap-1.5 text-caption-1-medium text-amber-600 dark:text-amber-400"
            >
              <AlertTriangle size={12} className="shrink-0" />
              <span>{r.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Collapsible Executive Summary — keeps Overview clean & scannable */}
      {expanded && data.explanation && (
        <div className="pt-2 border-t border-separator-border text-body-2-regular text-text-secondary">
          <FormattedAIMessage content={data.explanation} className="text-text-secondary" />
        </div>
      )}
    </div>
  );
}
