import { useNavigate } from "react-router-dom";
import { ButtonLink } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";

export const V2_EASE = [0.22, 1, 0.36, 1];

// C1-continuous cosine ease (zero slope at both ends — eliminates Mach bands)
function cosineEase(t) {
  return 0.5 - 0.5 * Math.cos(Math.PI * t);
}

/** Faint, seamless top-and-bottom feathered band across dark and light modes. */
export function v2FeatheredBand(isDark) {
  const rgb = isDark ? "255, 118, 66" : "255, 238, 226";
  const peak = isDark ? 0.038 : 0.62;
  const edge = 0.4;
  const steps = 6;
  const stops = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const a = peak * cosineEase(t);
    stops.push(`rgba(${rgb}, ${a.toFixed(4)}) ${(t * edge * 100).toFixed(2)}%`);
  }
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const a = peak * (1 - cosineEase(t));
    stops.push(
      `rgba(${rgb}, ${a.toFixed(4)}) ${((1 - edge + t * edge) * 100).toFixed(2)}%`
    );
  }
  return { background: `linear-gradient(180deg, ${stops.join(", ")})` };
}

/** Faint cosine-eased radial top glow for public page heroes. */
export function v2HeroGlow(isDark, peak = 0.14) {
  const effectivePeak = isDark ? peak * 0.68 : peak * 0.85;
  const steps = 6;
  const stops = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const a = effectivePeak * (1 - cosineEase(t));
    stops.push(`rgba(255, 107, 53, ${a.toFixed(4)}) ${(t * 92).toFixed(2)}%`);
  }
  stops.push("rgba(255, 107, 53, 0) 100%");
  return {
    background: `radial-gradient(ellipse 72% 62% at 50% 0%, ${stops.join(", ")})`,
  };
}

/** Soft cosine-eased centered radial coral glow for auth and 404 canvases. */
export function v2RadialGlow(isDark, radius = 520, position = "50% 48%", peak = 0.16) {
  const effectivePeak = isDark ? peak * 0.65 : peak * 0.8;
  const steps = 6;
  const stops = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const a = effectivePeak * (1 - cosineEase(t));
    stops.push(`rgba(255, 107, 53, ${a.toFixed(4)}) ${(t * 82).toFixed(2)}%`);
  }
  stops.push("rgba(255, 107, 53, 0) 100%");
  return {
    background: `radial-gradient(circle ${radius}px at ${position}, ${stops.join(", ")})`,
  };
}

/** Silky cosine-faded top coral band melting into canvas below (Contact header & Hero pedestal). */
export function v2SilkyTopCoralBand(isDark, solidUntil = 0.24, tone = "cta") {
  const rgb =
    tone === "pedestal"
      ? isDark
        ? "184, 57, 11"
        : "255, 107, 53"
      : isDark
        ? "184, 57, 11"
        : "212, 69, 14";
  const stops = [`rgb(${rgb}) 0%`, `rgb(${rgb}) ${(solidUntil * 100).toFixed(2)}%`];
  const steps = 8;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const a = 1 - cosineEase(t);
    const pct = (solidUntil + t * (1 - solidUntil)) * 100;
    stops.push(`rgba(${rgb}, ${a.toFixed(4)}) ${pct.toFixed(2)}%`);
  }
  return { background: `linear-gradient(180deg, ${stops.join(", ")})` };
}

export function v2SilkyCoralCta(isDark, end = 0.54) {
  const rgb = isDark ? "184, 57, 11" : "212, 69, 14";
  const stops = [];
  for (let i = 0; i <= 8; i += 1) {
    const t = i / 8;
    const a = cosineEase(t);
    stops.push(`rgba(${rgb}, ${a.toFixed(4)}) ${(t * end * 100).toFixed(2)}%`);
  }
  stops.push(`rgb(${rgb}) 100%`);
  return { background: `linear-gradient(180deg, ${stops.join(", ")})` };
}

/**
 * Router-aware wrapper around BoardUI's ButtonLink so every public CTA uses
 * the real BoardUI button primitive with valid anchor semantics.
 */
export function V2ButtonLink({
  to,
  href,
  tone = "primary",
  size = "medium",
  isDark = false,
  className,
  onClick,
  children,
  leadingIcon,
  trailingIcon,
  ...props
}) {
  const navigate = useNavigate();
  const target = href || to || "/";
  const isExternal = target.startsWith("http") || target.startsWith("mailto:");

  // Native BoardUI variants powered by syncLandingTheme's Warm Coral AA ramp (#D4450E).
  const variant =
    tone === "secondary" || tone === "outline" || tone === "onCoral"
      ? "secondary"
      : tone === "ghost"
        ? "ghost"
        : "primary";

  const toneClass =
    tone === "primary"
      ? "rounded-full px-5 lg:px-6 focus-visible:ring-[#FF6B35]"
      : tone === "onCoral"
        ? "rounded-full !bg-white hover:!bg-[#FFF3EC] active:!bg-[#FFE6D7] !text-[#B8390B] !border-0 !shadow-none px-6 focus-visible:ring-white focus-visible:ring-offset-[#D4450E]"
        : tone === "outline"
          ? cx(
              "rounded-full !shadow-none px-5 focus-visible:ring-[#FF6B35]",
              isDark
                ? "!bg-transparent !border-[#3B342E] !text-[#FAF8F5] hover:!bg-[#1C1916]"
                : "!bg-transparent !border-[#D8CFC4] !text-[#12100E] hover:!bg-[#FAF7F3]"
            )
          : tone === "ghost"
            ? cx(
                "rounded-full !bg-transparent !shadow-none px-3 focus-visible:ring-[#FF6B35]",
                isDark
                  ? "!text-[#A8A097] hover:!text-[#FAF8F5] hover:!bg-[#1C1916]"
                  : "!text-[#6C635B] hover:!text-[#12100E] hover:!bg-[#FAF7F3]"
              )
            : "rounded-full px-5 focus-visible:ring-[#FF6B35]";

  const handleClick = (e) => {
    onClick?.(e);
    if (e.defaultPrevented || isExternal) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(target);
  };

  return (
    <ButtonLink
      data-boardui=""
      href={target}
      variant={variant}
      size={size}
      leadingIcon={leadingIcon}
      trailingIcon={trailingIcon}
      onClick={handleClick}
      className={cx(toneClass, className)}
      {...props}
    >
      {children}
    </ButtonLink>
  );
}

/** Shared static silky cosine-faded bottom coral CTA band (Home, Features, About). */
export function V2CtaBand({
  isDark,
  title,
  description,
  ctaLabel,
  ctaTo = "/register",
}) {
  return (
    <section
      className="w-full pt-28 md:pt-32 lg:pt-[200px] pb-10 md:pb-12 lg:pb-20 px-4 md:px-6 text-center text-white"
      style={v2SilkyCoralCta(isDark)}
    >
      <div className="mx-auto max-w-[680px]">
        <h2 className="text-[24px] md:text-[30px] lg:text-[46px] font-extrabold leading-[1.12] tracking-[-0.03em] text-balance">
          {title}
        </h2>
        {description ? (
          <p className="mx-auto mt-3 md:mt-4 max-w-[480px] text-[12.5px] md:text-[14px] lg:text-[15.5px] leading-[1.6] text-white/95">
            {description}
          </p>
        ) : null}
        <div className="mt-6 md:mt-7">
          <V2ButtonLink
            to={ctaTo}
            tone="onCoral"
            size="medium"
            isDark={isDark}
            className="h-10 lg:h-[44px] text-[13px] lg:text-[14px] font-semibold"
          >
            {ctaLabel}
          </V2ButtonLink>
        </div>
      </div>
    </section>
  );
}
