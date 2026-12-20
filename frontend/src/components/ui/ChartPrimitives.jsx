import { cx } from "@/utils/cx";

/**
 * Semantic tone recipes mapped to Kriri CSS tokens (--kriri-positive*,
 * --kriri-negative*, --kriri-warning*, --kriri-accent*, etc.) so status pills,
 * chart fills, and icon containers adapt consistently across Light, Dark, and
 * Custom workspace themes.
 */
export const LOOPO_TONES = {
  emerald: {
    solid: "var(--kriri-positive, #18b170)",
    soft: "var(--kriri-positive-soft, #ebf8f2)",
    border: "var(--kriri-positive-border, rgba(24, 177, 112, 0.22))",
    text: "var(--kriri-positive-text, #0f7d4f)",
    glow: "rgba(24, 177, 112, 0.14)",
  },
  positive: {
    solid: "var(--kriri-positive, #18b170)",
    soft: "var(--kriri-positive-soft, #ebf8f2)",
    border: "var(--kriri-positive-border, rgba(24, 177, 112, 0.22))",
    text: "var(--kriri-positive-text, #0f7d4f)",
    glow: "rgba(24, 177, 112, 0.14)",
  },
  amber: {
    solid: "var(--kriri-warning, #d99a06)",
    soft: "var(--kriri-warning-soft, #fdf6e3)",
    border: "var(--kriri-warning-border, rgba(217, 154, 6, 0.24))",
    text: "var(--kriri-warning-text, #8a6000)",
    glow: "rgba(217, 154, 6, 0.14)",
  },
  warning: {
    solid: "var(--kriri-warning, #d99a06)",
    soft: "var(--kriri-warning-soft, #fdf6e3)",
    border: "var(--kriri-warning-border, rgba(217, 154, 6, 0.24))",
    text: "var(--kriri-warning-text, #8a6000)",
    glow: "rgba(217, 154, 6, 0.14)",
  },
  rose: {
    solid: "var(--kriri-negative, #e5484d)",
    soft: "var(--kriri-negative-soft, #fdeeee)",
    border: "var(--kriri-negative-border, rgba(229, 72, 77, 0.22))",
    text: "var(--kriri-negative-text, #c4282e)",
    glow: "rgba(229, 72, 77, 0.14)",
  },
  negative: {
    solid: "var(--kriri-negative, #e5484d)",
    soft: "var(--kriri-negative-soft, #fdeeee)",
    border: "var(--kriri-negative-border, rgba(229, 72, 77, 0.22))",
    text: "var(--kriri-negative-text, #c4282e)",
    glow: "rgba(229, 72, 77, 0.14)",
  },
  accent: {
    solid: "var(--kriri-accent, #5e6ad2)",
    soft: "var(--kriri-accent-soft)",
    border: "var(--kriri-accent-border)",
    text: "var(--kriri-accent-text, var(--kriri-accent, #5e6ad2))",
    glow: "color-mix(in srgb, var(--kriri-accent, #5e6ad2) 18%, transparent)",
  },
  indigo: {
    solid: "#5e6ad2",
    soft: "color-mix(in srgb, #5e6ad2 12%, var(--kriri-mix, #ffffff))",
    border: "rgba(94, 106, 210, 0.26)",
    text: "var(--kriri-indigo-text, #4338ca)",
    glow: "rgba(94, 106, 210, 0.15)",
  },
  violet: {
    solid: "#8b5cf6",
    soft: "color-mix(in srgb, #8b5cf6 12%, var(--kriri-mix, #ffffff))",
    border: "rgba(139, 92, 246, 0.26)",
    text: "var(--kriri-violet-text, #6d28d9)",
    glow: "rgba(139, 92, 246, 0.14)",
  },
  neutral: {
    solid: "var(--text-muted, #747474)",
    soft: "var(--kriri-track, #f4f4f5)",
    border: "var(--kriri-card-border, rgba(0, 0, 0, 0.08))",
    text: "var(--text-secondary, #52525b)",
    glow: "rgba(120, 120, 130, 0.1)",
  },
};

export function resolveLoopoTone(tone = "accent") {
  return LOOPO_TONES[tone] || LOOPO_TONES.accent;
}

/** Calm tinted icon tile anchored in card/KPI headers. */
export function PanelIconBadge({ icon: Icon, tone = "accent", size = 14, className }) {
  const palette = resolveLoopoTone(tone);
  return (
    <span
      className={cx(
        "inline-flex size-6 items-center justify-center rounded-md border shrink-0 transition-colors",
        className,
      )}
      style={{
        backgroundColor: palette.soft,
        borderColor: palette.border,
        color: palette.text,
      }}
    >
      {Icon && <Icon size={size} strokeWidth={2} />}
    </span>
  );
}

/** WCAG-paired soft pill badge with optional directional triangle trend glyph. */
export function SoftToneBadge({
  tone = "neutral",
  trend,
  icon: Icon,
  children,
  className,
  pill = true,
}) {
  const palette = resolveLoopoTone(tone);
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 border px-2 py-0.5 text-[11px] font-medium tabular-nums whitespace-nowrap",
        pill ? "rounded-full" : "rounded-md",
        className,
      )}
      style={{
        backgroundColor: palette.soft,
        borderColor: palette.border,
        color: palette.text,
      }}
    >
      {trend && (
        <svg
          width="7"
          height="7"
          viewBox="0 0 8 8"
          aria-hidden="true"
          className={trend === "down" ? "rotate-180 shrink-0" : "shrink-0"}
        >
          <path d="M4 1.2 L7.2 6.4 H0.8 Z" fill="currentColor" />
        </svg>
      )}
      {Icon && <Icon size={11} className="shrink-0" />}
      <span>{children}</span>
    </span>
  );
}

/** Loopo-inspired vertical micro-tick meter with specular highlight on filled ticks. */
export function PillMeter({
  value = 0,
  max = 100,
  pills = 6,
  tone = "emerald",
  className,
  tickClassName = "w-[4px] h-[13px]",
  ariaLabel,
}) {
  const palette = resolveLoopoTone(tone);
  const ratio = max > 0 ? Math.min(1, Math.max(0, Number(value) / max)) : 0;
  const filled = Math.round(ratio * pills);
  const emptyBg = `color-mix(in srgb, ${palette.solid} 14%, var(--kriri-track, #f4f4f5))`;
  const fillBg = `linear-gradient(180deg, color-mix(in srgb, ${palette.solid} 84%, #ffffff), ${palette.solid})`;
  const fillShadow = `inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 0 0 1px color-mix(in srgb, ${palette.solid} 78%, #000000)`;

  return (
    <div
      className={cx("inline-flex items-center gap-[3px]", className)}
      role="meter"
      aria-valuenow={Math.round(Number(value) || 0)}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-label={ariaLabel || `${Math.round(ratio * 100)}%`}
    >
      {Array.from({ length: pills }, (_, idx) => (
        <span
          key={idx}
          className={cx("rounded-full transition-[background,opacity] duration-150", tickClassName)}
          style={
            idx < filled
              ? { background: fillBg, boxShadow: fillShadow }
              : { background: emptyBg }
          }
        />
      ))}
    </div>
  );
}

/** Hatched diagonal baseline track paired with a glossy gradient progress bar. */
export function HatchProgressTrack({
  pct = 0,
  secondaryPct,
  tone = "accent",
  color,
  heightClass = "h-2",
  className,
}) {
  const palette = resolveLoopoTone(tone);
  const fillColor = color || palette.solid;
  const safePct = Math.min(100, Math.max(0, Number(pct) || 0));
  const safeSecondary =
    secondaryPct !== undefined ? Math.min(100, Math.max(0, Number(secondaryPct) || 0)) : null;

  const hatchTrack = `repeating-linear-gradient(135deg, color-mix(in srgb, ${fillColor} 14%, var(--kriri-mix, #ffffff)) 0 1.4px, color-mix(in srgb, ${fillColor} 6%, var(--kriri-mix, #ffffff)) 1.4px 5px)`;
  const barBackground = `linear-gradient(90deg, color-mix(in srgb, ${fillColor} 84%, #ffffff), ${fillColor})`;
  const barShadow = `inset 0 1px 0 rgba(255, 255, 255, 0.35), inset 0 0 0 1px color-mix(in srgb, ${fillColor} 78%, #000000)`;

  return (
    <div
      className={cx("relative w-full rounded-full overflow-hidden", heightClass, className)}
      style={{ background: hatchTrack }}
    >
      {safeSecondary !== null && safeSecondary > 0 && (
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-black/[0.1] dark:bg-white/[0.14]"
          style={{ width: `${safeSecondary}%` }}
        />
      )}
      {safePct > 0 && (
        <div
          className="relative h-full rounded-full transition-[width] duration-300"
          style={{
            width: `${Math.max(safePct, 3)}%`,
            background: barBackground,
            boxShadow: barShadow,
          }}
        />
      )}
    </div>
  );
}
