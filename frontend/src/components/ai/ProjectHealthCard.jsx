import { useState, useEffect, useMemo } from "react";
import { AlertTriangle, RefreshCw, ChevronDown, CheckCircle2 } from "lucide-react";
import { api } from "../../lib/api";
import { cx } from "@/utils/cx";
import FormattedAIMessage from "./FormattedAIMessage";
import MissingApiKeyCard, { isMissingApiKeyMessage } from "./MissingApiKeyCard";
import { KririAgentIcon } from "./KririAgentIcon";

/** Parse an AI health explanation into structured summary + numbered recommendations. */
function parseHealthExplanation(raw) {
  if (!raw || typeof raw !== "string") return { summary: "", recommendations: [] };
  const text = raw.replace(/\*\*/g, "").trim();

  const recMatch = text.match(/Recommendations?\s*:\s*([\s\S]*)$/i);
  const summaryPart = recMatch
    ? text.slice(0, recMatch.index).trim()
    : text;

  const summary = summaryPart
    .replace(/\bExecutive\s+Summary\s*:\s*/gi, "")
    .trim();

  let recommendations = [];
  if (recMatch && recMatch[1]) {
    const rawRec = recMatch[1].trim();
    // Split on "(1) ... (2) ..." or "1. ... 2. ..." or newline bullets
    const parenParts = rawRec.split(/\s*\(\d+\)\s*/).map((s) => s.trim()).filter(Boolean);
    if (parenParts.length > 1) {
      recommendations = parenParts;
    } else {
      const numParts = rawRec
        .split(/(?:^|\n|\s+)\d+\.\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (numParts.length > 1) {
        recommendations = numParts;
      } else {
        const lineParts = rawRec
          .split(/\n+/)
          .map((s) => s.replace(/^[-•*]\s*/, "").trim())
          .filter(Boolean);
        recommendations = lineParts.length > 0 ? lineParts : [rawRec];
      }
    }
  }

  return { summary, recommendations };
}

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

  const isMissingKey = Boolean(
    data?.missing_api_key || isMissingApiKeyMessage(data?.explanation),
  );

  const parsed = useMemo(
    () => (isMissingKey ? { summary: "", recommendations: [] } : parseHealthExplanation(data?.explanation)),
    [data?.explanation, isMissingKey],
  );

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-3 text-caption-1-medium text-text-tertiary border-y border-separator-border mb-6">
        <RefreshCw size={13} className="animate-spin text-accent-500" />
        <span>Calculating project health &amp; risk signals...</span>
      </div>
    );
  }

  if (error || !data) {
    return null;
  }

  const score = Number(data.healthScore ?? 80);
  const statusPillStyle =
    score >= 80
      ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-400"
      : score >= 60
        ? "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-400"
        : "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-400";
  const statusDotColor =
    score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-amber-500" : "bg-rose-500";
  const barColor =
    score >= 80 ? "bg-emerald-500" : score >= 60 ? "bg-amber-500" : "bg-rose-500";
  const riskColor =
    score >= 80
      ? "text-emerald-600 dark:text-emerald-400"
      : score >= 60
        ? "text-amber-600 dark:text-amber-400"
        : "text-rose-500";

  return (
    <div className="flex flex-col gap-3.5 rounded-2xl border border-separator-border bg-background-secondary-default/40 p-4 mb-6">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-6 items-center justify-center rounded-lg bg-accent-500/12 text-accent-500 shrink-0">
            <KririAgentIcon size={14} strokeWidth={1.9} />
          </span>
          <span className="text-body-2-semibold text-text-primary">
            AI Project Health
          </span>
          <span
            className={cx(
              "inline-flex items-center gap-1.5 h-5 rounded-full border px-2 text-[11px] font-medium leading-none shrink-0",
              statusPillStyle,
            )}
          >
            <span className={cx("size-1.5 rounded-full shrink-0", statusDotColor)} />
            <span>{data.healthStatus}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {data.explanation && !isMissingKey && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-border-button-default bg-background-inner-default px-2.5 py-1 text-caption-1-medium text-text-secondary hover:text-text-primary hover:bg-dropdown-item-hover-background transition-colors cursor-pointer"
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
            className="size-7 flex items-center justify-center rounded-lg border border-border-button-default bg-background-inner-default text-foreground-icon-tertiary hover:text-text-primary hover:bg-dropdown-item-hover-background transition-colors cursor-pointer"
            title="Re-run health evaluation"
            aria-label="Re-run health evaluation"
          >
            <RefreshCw size={12.5} />
          </button>
        </div>
      </div>

      {/* 4-Column BoardUI Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="flex flex-col gap-1.5 rounded-xl bg-background-inner-default px-3.5 py-2.5 border border-separator-border/70">
          <span className="text-[11px] font-medium text-text-tertiary">Health score</span>
          <div className="flex items-baseline gap-1">
            <span className="text-[20px] font-semibold tracking-tight text-text-primary tabular-nums leading-none">
              {score}
            </span>
            <span className="text-[11px] font-medium text-text-tertiary">/100</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-background-secondary-default overflow-hidden">
            <div
              className={cx("h-full rounded-full transition-[width] duration-300", barColor)}
              style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
            />
          </div>
        </div>

        <div className="flex flex-col justify-between gap-1 rounded-xl bg-background-inner-default px-3.5 py-2.5 border border-separator-border/70">
          <span className="text-[11px] font-medium text-text-tertiary">Completion</span>
          <span className="text-[18px] font-semibold text-text-primary tabular-nums leading-none">
            {data.metrics?.completionRate ?? 0}%
          </span>
        </div>

        <div className="flex flex-col justify-between gap-1 rounded-xl bg-background-inner-default px-3.5 py-2.5 border border-separator-border/70">
          <span className="text-[11px] font-medium text-text-tertiary">Overdue issues</span>
          <span
            className={cx(
              "text-[18px] font-semibold tabular-nums leading-none",
              (data.metrics?.overdueTasks ?? 0) > 0 ? "text-rose-500" : "text-text-primary",
            )}
          >
            {data.metrics?.overdueTasks ?? 0}
          </span>
        </div>

        <div className="flex flex-col justify-between gap-1 rounded-xl bg-background-inner-default px-3.5 py-2.5 border border-separator-border/70">
          <span className="text-[11px] font-medium text-text-tertiary">Risk level</span>
          <span className={cx("text-[16px] font-semibold leading-none", riskColor)}>
            {data.riskLevel}
          </span>
        </div>
      </div>

      {/* Subtle risk signal banners */}
      {data.risks && data.risks.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {data.risks.map((r, i) => (
            <div
              key={i}
              className="flex items-center gap-2 rounded-lg bg-amber-500/8 border border-amber-500/20 px-3 py-1.5 text-caption-1-medium text-amber-700 dark:text-amber-300"
            >
              <AlertTriangle size={13} className="shrink-0 text-amber-500" />
              <span>{r.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Direct BoardUI setup CTA when workspace OpenRouter key is not configured */}
      {isMissingKey && <MissingApiKeyCard compact />}

      {/* Structured Analysis Drawer (clean Executive Summary + Recommendations cards) */}
      {expanded && !isMissingKey && data.explanation && (
        <div className="flex flex-col gap-3 pt-2 border-t border-separator-border">
          {parsed.summary || parsed.recommendations.length > 0 ? (
            <>
              {parsed.summary && (
                <div className="rounded-xl bg-background-inner-default border border-separator-border/70 p-3.5 flex flex-col gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-text-tertiary">
                    Executive Summary
                  </span>
                  <p className="text-body-2-regular text-text-secondary leading-relaxed">
                    {parsed.summary}
                  </p>
                </div>
              )}

              {parsed.recommendations.length > 0 && (
                <div className="rounded-xl bg-background-inner-default border border-separator-border/70 p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="text-accent-500 shrink-0" />
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-text-tertiary">
                      Recommended Actions
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {parsed.recommendations.map((rec, idx) => (
                      <div key={idx} className="flex items-start gap-2.5">
                        <span className="mt-0.5 inline-flex size-5 items-center justify-center rounded-md bg-background-secondary-default border border-separator-border font-mono text-[11px] font-semibold text-text-secondary shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <p className="text-body-2-regular text-text-primary leading-relaxed">
                          {rec}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-xl bg-background-inner-default border border-separator-border/70 p-3.5 text-body-2-regular text-text-secondary">
              <FormattedAIMessage content={data.explanation} className="text-text-secondary" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
