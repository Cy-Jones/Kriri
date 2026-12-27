import { motion, useReducedMotion } from "motion/react";
import { cx } from "@/utils/cx";
import { useTheme } from "@/contexts/ThemeContext";
import { LottieCard } from "@/components/landing/LottieCard";
import {
  V2CtaBand,
  V2_EASE,
  v2FeatheredBand,
  v2HeroGlow,
} from "@/components/landing/v2Ui";

const CHAPTERS = [
  {
    num: "01",
    label: "Why we built it",
    title: "Less chasing, more shipping",
    body: "Most trackers bury simple work under nested menus, stale docs, and manual status meetings. Kriri keeps issues, boards, timelines, specs, and live updates in one fast space that stays out of your way.",
  },
  {
    num: "02",
    label: "How it is built",
    title: "Focused, independent, and fast",
    body: "Built as an independent product focused on speed, clarity, and calm daily execution. Every workflow, view, and interaction is shaped by real use rather than enterprise checklists.",
  },
  {
    num: "03",
    label: "What matters most",
    title: "Direct access, honest progress",
    body: "All core views — List, Board, Timeline, and Analytics — stay open free during preview. Bug reports, workflow ideas, and questions go straight to support@kriri.app and are answered personally.",
  },
];

export default function About() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const reduce = useReducedMotion();

  const hairline = isDark ? "border-[#2A2521]" : "border-[#EAE4DC]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const faint = isDark ? "text-[#8F857B]" : "text-[#7A7066]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";

  return (
    <div className="w-full">
      {/* 1 / Centered Crest Hero — static headline for LCP, preserved Orbit Mark emblem */}
      <section
        className="w-full pt-10 md:pt-14 lg:pt-[76px] pb-9 md:pb-12 lg:pb-16 px-4 md:px-6 lg:px-[112px] text-center"
        style={v2HeroGlow(isDark, isDark ? 0.18 : 0.14)}
      >
        <div className="mx-auto flex max-w-[780px] flex-col items-center gap-5 md:gap-7">
          {/* Orbit mark inside concentric hairline rings */}
          <div className="relative flex h-[96px] w-[96px] md:h-[150px] md:w-[150px] lg:h-[210px] lg:w-[210px] shrink-0 items-center justify-center">
            <span
              aria-hidden="true"
              className={cx("absolute inset-0 rounded-full border", hairline)}
            />
            <span
              aria-hidden="true"
              className="absolute inset-[11%] rounded-full border border-[#FF6B35]/25"
            />
            <div className="relative h-[58%] w-[58%] translate-y-[2%]">
              <LottieCard
                lightSrc="/animations/orbit-mark.json"
                darkSrc="/animations/orbit-mark-dark.json"
                aspectRatio="256 / 256"
                loop={true}
                restingFrame={0}
                label="Kriri orbit mark motif"
                fallback={
                  <img
                    src={isDark ? "/brand/kriri-mark-dark.svg" : "/brand/kriri-mark-light.svg"}
                    alt="Kriri mark"
                    className="h-full w-full object-contain"
                  />
                }
              />
            </div>
          </div>

          <div className="flex flex-col items-center gap-3 md:gap-4">
            <h1 className="text-[28px] sm:text-[38px] lg:text-[56px] font-extrabold leading-[1.09] tracking-[-0.035em] text-balance">
              Work moves further when
              <br className="hidden sm:block" /> everyone pulls together.
            </h1>
            <p className={cx("max-w-[610px] text-[13px] md:text-[14.5px] lg:text-[17px] leading-[1.6] text-pretty", muted)}>
              Kriri is an independent project built from India — a calm, live workbench for teams that care how they plan and ship.
            </p>
          </div>
        </div>
      </section>

      {/* 2 / Origin Essay — feathered peach/espresso band, calm play-once scroll-in */}
      <section className="w-full py-11 md:py-16 lg:py-[88px]" style={v2FeatheredBand(isDark)}>
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: reduce ? 0 : 0.35, ease: V2_EASE }}
          className="mx-auto grid w-full max-w-[1440px] grid-cols-1 md:grid-cols-[220px_1fr] lg:grid-cols-[340px_1fr] gap-5 md:gap-9 lg:gap-[72px] px-4 md:px-6 lg:px-[112px] items-start"
        >
          <div className="flex flex-col gap-1.5">
            <p className={cx("text-[10.5px] font-bold uppercase tracking-[0.12em]", coralText)}>
              The name
            </p>
            <div className="flex items-baseline gap-3">
              <span className="text-[40px] md:text-[48px] lg:text-[68px] font-extrabold leading-none tracking-[-0.035em]">
                kriri
              </span>
              <span className={cx("text-[16px] md:text-[18px] lg:text-[22px] font-medium", faint)}>
                /krii/
              </span>
            </div>
            <p className={cx("text-[12.5px]", faint)}>Kpelle · Liberia &amp; Guinea · Noun</p>
            <span aria-hidden="true" className="mt-1.5 h-[2px] w-10 bg-[#FF6B35]" />
          </div>

          <div className="flex flex-col gap-4">
            <p className="text-[19px] md:text-[21px] lg:text-[28px] font-semibold leading-[1.39] tracking-[-0.018em] text-left md:text-justify">
              “Coming together to work the same field so every person shares in what they grow.”
            </p>
            <p className={cx("text-[13px] md:text-[13.5px] lg:text-[15.5px] leading-[1.62] text-left md:text-justify", muted)}>
              That is the whole philosophy behind Kriri: shared effort, clear ownership, and one calm space where a team turns small daily moves into finished work.
            </p>
          </div>
        </motion.div>
      </section>

      {/* 3 / Story Chapters — hairline-divided editorial rows, calm staggered reveal */}
      <section className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] pt-7 md:pt-11 lg:pt-16 pb-3 md:pb-5 lg:pb-7">
        <div className={cx("border-t", hairline)}>
          {CHAPTERS.map((ch, i) => (
            <motion.div
              key={ch.num}
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: reduce ? 0 : 0.35,
                delay: reduce ? 0 : i * 0.08,
                ease: V2_EASE,
              }}
              className={cx(
                "grid grid-cols-1 md:grid-cols-[220px_1fr] lg:grid-cols-[340px_1fr] gap-2.5 md:gap-8 lg:gap-[72px] border-b py-6 md:py-7 lg:py-9 items-start",
                hairline
              )}
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.1em]">
                  <span className={coralText}>{ch.num}</span>
                  <span className={cx("uppercase", faint)}>{ch.label}</span>
                </div>
                <h2 className="text-[18px] md:text-[19px] lg:text-[24px] font-bold leading-[1.25] tracking-[-0.02em]">
                  {ch.title}
                </h2>
              </div>
              <p className={cx("text-[13px] md:text-[13.5px] lg:text-[15.5px] leading-[1.65] text-left md:text-justify", muted)}>
                {ch.body}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* 4 / Silky Cosine-Faded Coral CTA */}
      <V2CtaBand
        isDark={isDark}
        title="Have thoughts or feedback?"
        description="We’d love to hear how your team manages work and what Kriri should build next."
        ctaLabel="Get in touch"
        ctaTo="/contact"
      />
    </div>
  );
}
