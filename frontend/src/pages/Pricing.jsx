import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Plus } from "lucide-react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { useTheme } from "@/contexts/ThemeContext";
import {
  V2ButtonLink,
  V2CtaBand,
  V2_EASE,
  v2FeatheredBand,
  v2HeroGlow,
} from "@/components/landing/v2Ui";

const KEY_LIMITS = [
  ["Max file upload", "5 MB / file"],
  ["Access roles included", "5 roles (Owner to Guest)"],
  ["Team separation", "Dedicated workspaces"],
];

const ALLOWANCE_PILLARS = [
  {
    num: "01",
    metric: "250 MB / user",
    title: "Storage & File Uploads",
    items: [
      "250 MB preview storage assigned per user",
      "Up to 5 MB per PDF, Markdown, or image file",
      "Attached directly inside each project",
    ],
  },
  {
    num: "02",
    metric: "Built-in",
    title: "AI Project Assistant",
    items: [
      "Break rough notes into scoped issues",
      "Filter tasks and inbox in plain English",
      "Summarize project status before check-ins",
    ],
  },
  {
    num: "03",
    metric: "5 roles",
    title: "Access Control & Workspaces",
    items: [
      "Owner, Admin, Member, Viewer, and Guest",
      "Guests only see assigned projects",
      "Separate workspaces per team or client",
    ],
  },
  {
    num: "04",
    metric: "All 4 views",
    title: "Workflow, Sync & Speed",
    items: [
      "List, Kanban Board, Gantt Timeline & Analytics",
      "Dependencies, subtasks & logged hours",
      "Live presence, Cmd+K & bulk triage",
    ],
  },
];

const MATRIX_GROUPS = [
  {
    label: "STORAGE & UPLOADS",
    rows: [
      ["Storage allocation per user", "250 MB (preview)"],
      ["Max size per project resource", "5 MB / file"],
      ["Unsafe upload blocking (HTML & SVG)", "Included"],
    ],
  },
  {
    label: "AI & WORKFLOW",
    rows: [
      ["Draft scoped issues from notes", "Included"],
      ["Smart filters, saved views & bulk triage", "Included"],
      ["Activity Inbox, @mentions & updates", "Included"],
    ],
  },
  {
    label: "GOVERNANCE & SUPPORT",
    rows: [
      ["Role-based access (Owner to Guest)", "All 5 roles"],
      ["Scoped Guest project isolation", "Included"],
      ["Multiple separate workspaces", "Included"],
      ["Direct support (support@kriri.app)", "1 business day"],
    ],
  },
];

const COMMITMENTS = [
  {
    title: "01  Advance notice",
    body: "Early workspaces get at least 30 days written notice before any future paid plan applies — never surprise bills.",
  },
  {
    title: "02  Predictable storage",
    body: "Future paid tiers expand storage per user cleanly without locking core views or team roles behind upsells.",
  },
  {
    title: "03  No lock-in",
    body: "Your projects, files, milestones, and logged hours stay accessible whenever plans evolve.",
  },
];

const PRICING_FAQS = [
  {
    q: "How is the 250 MB per-user storage counted?",
    a: "Uploaded project resources (PDF, Markdown, documents, spreadsheets, and images up to 5 MB each) count toward your assigned 250 MB allowance. Issues, comments, and milestones stay fast and lightweight.",
  },
  {
    q: "What happens if someone reaches their storage allowance?",
    a: "Existing projects and files stay completely intact. New file uploads pause until you remove unused attachments to free space — or move to expanded storage when paid plans launch.",
  },
  {
    q: "Why does Kriri publish limits instead of saying unlimited?",
    a: "Honest published allowances keep performance predictable and avoid sudden policy changes once teams rely on Kriri every day.",
  },
  {
    q: "Are Viewer and Guest roles free during preview?",
    a: "Yes. All five roles — Owner, Admin, Member, Viewer, and Guest — are included at $0 during active preview, and Guests only see projects explicitly assigned to them.",
  },
  {
    q: "What happens when paid plans launch?",
    a: "Early workspaces receive at least 30 days written notice before any pricing applies — zero surprise charges or locked data.",
  },
];

export default function Pricing() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const reduce = useReducedMotion();
  const [openFaq, setOpenFaq] = useState(0);

  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const faint = isDark ? "text-[#8F857B]" : "text-[#7A7066]";
  const hairline = isDark ? "border-[#2A2521]" : "border-[#EAE4DC]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  const coralBg = isDark ? "bg-[#2A1C15]" : "bg-[#FFF3EC]";
  const elev = isDark
    ? "bg-[#151311] border-[#2A2521]"
    : "bg-white border-[#EAE4DC]";
  const bento = isDark
    ? "bg-[#171412] border-[#2A2521]"
    : "bg-[#FAF8F5] border-[#EAE4DC]";
  const trackBg = isDark ? "bg-[#24201C]" : "bg-[#EFE8E0]";

  const handleCompareClick = (e) => {
    const target = document.getElementById("limits-matrix");
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  return (
    <div className="w-full">
      {/* 1 / Split Hero & Per-User Allowance Card */}
      <section
        className="w-full pt-9 md:pt-12 lg:pt-[72px] pb-9 md:pb-12 lg:pb-[72px] px-4 md:px-6 lg:px-[112px]"
        style={v2HeroGlow(isDark, isDark ? 0.16 : 0.13)}
      >
        <div className="mx-auto grid w-full max-w-[1216px] grid-cols-1 lg:grid-cols-[1fr_520px] gap-6 md:gap-8 lg:gap-16 items-center">
          {/* Left value copy */}
          <div className="flex flex-col items-start gap-3.5 md:gap-5">
            <h1 className="text-[30px] sm:text-[40px] lg:text-[56px] font-extrabold leading-[1.08] tracking-[-0.032em] text-balance">
              Honest pricing
              <br />
              for active teams
            </h1>
            <p className={cx("max-w-[530px] text-[13.5px] md:text-[15px] lg:text-[17px] leading-[1.58] text-pretty", muted)}>
              Every workspace starts free during active preview with published storage per user and clear file limits — no credit card and no surprise tiers.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 md:gap-3 pt-1">
              <V2ButtonLink
                to="/register"
                tone="primary"
                size="medium"
                isDark={isDark}
                className="h-10 lg:h-[46px] px-[18px] lg:px-6 text-[13px] lg:text-[14px] font-semibold"
              >
                Open free workspace
              </V2ButtonLink>
              <V2ButtonLink
                href="#limits-matrix"
                onClick={handleCompareClick}
                tone="outline"
                size="medium"
                isDark={isDark}
                className="h-10 lg:h-[46px] px-4 lg:px-[22px] text-[13px] lg:text-[14px] font-medium"
              >
                Compare limits
              </V2ButtonLink>
            </div>
            <p className={cx("text-[12px] md:text-[12.5px] font-medium leading-[1.45]", faint)}>
              No card required · Direct support at support@kriri.app · Notice before paid plans
            </p>
          </div>

          {/* Right Preview Allowance Card */}
          <div
            className={cx("w-full rounded-[16px] lg:rounded-[20px] border p-5 sm:p-6 lg:p-7 flex flex-col gap-4 lg:gap-5", elev)}
            style={{
              boxShadow: isDark
                ? "0 18px 44px rgba(0, 0, 0, 0.42)"
                : "0 18px 44px rgba(18, 16, 14, 0.06)",
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <Chip
                color="lime"
                variant="caption"
                className={cx(
                  "rounded-full px-3 py-1 text-[11.5px] font-semibold inline-flex items-center gap-1.5",
                  isDark ? "!bg-[#0E2417] !text-[#4ADE80]" : "!bg-[#EAF7F0] !text-[#0E7A45]"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cx("h-1.5 w-1.5 rounded-full", isDark ? "bg-[#4ADE80]" : "bg-[#0E7A45]")}
                />
                Active Preview
              </Chip>
              <span className={cx("hidden sm:inline text-[12px] font-medium", faint)}>
                All core views included
              </span>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="text-[42px] lg:text-[52px] font-extrabold leading-none tracking-[-0.035em] tabular-nums">
                $0
              </span>
              <span className={cx("text-[13.5px] lg:text-[14px] font-medium", muted)}>
                / user · month
              </span>
            </div>

            {/* Visual Per-User Storage Meter */}
            <div className={cx("rounded-[12px] border p-3.5 lg:p-4 flex flex-col gap-2.5", bento)}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-semibold">Storage per user</span>
                <div className="flex items-baseline gap-1.5 tabular-nums">
                  <span className={cx("text-[15px] font-extrabold", coralText)}>250 MB</span>
                  <span className={cx("text-[11px] font-medium", faint)}>preview</span>
                </div>
              </div>
              <div
                aria-hidden="true"
                className={cx("h-2.5 w-full rounded-full overflow-hidden", trackBg)}
              >
                <motion.div
                  initial={reduce ? { scaleX: 1 } : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: reduce ? 0 : 0.7, ease: V2_EASE }}
                  style={{ transformOrigin: "left" }}
                  className="h-full w-[44%] rounded-full bg-[#FF6B35]"
                />
              </div>
              <p className={cx("text-[11.5px] font-medium leading-[1.4]", muted)}>
                Up to 5 MB per file · PDF, Markdown, docs, sheets &amp; images
              </p>
            </div>

            {/* Key Limits */}
            <dl className="flex flex-col">
              {KEY_LIMITS.map(([label, value], i) => (
                <div
                  key={label}
                  className={cx(
                    "flex items-center justify-between gap-4 py-2.5 text-[12.5px] lg:text-[13px]",
                    i < KEY_LIMITS.length - 1 && cx("border-b", hairline)
                  )}
                >
                  <dt className={muted}>{label}</dt>
                  <dd className="font-semibold text-right tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>

            <V2ButtonLink
              to="/register"
              tone="primary"
              size="medium"
              isDark={isDark}
              className="h-[42px] lg:h-[44px] w-full text-[13.5px] lg:text-[14px] font-semibold"
            >
              Open free workspace
            </V2ButtonLink>
          </div>
        </div>
      </section>

      {/* 2 / Allowances & Limits — faint feathered band + 2×2 grid */}
      <section className="w-full py-11 md:py-[52px] lg:py-[76px]" style={v2FeatheredBand(isDark)}>
        <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px]">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 lg:gap-8 mb-6 lg:mb-9">
            <div>
              <p className={cx("text-[11px] font-bold uppercase tracking-[0.09em]", coralText)}>
                Allowances &amp; limits
              </p>
              <h2 className="mt-1.5 text-[22px] md:text-[26px] lg:text-[32px] font-bold tracking-[-0.022em]">
                What every user receives
              </h2>
            </div>
            <p className={cx("text-[13px] lg:text-[14px] max-w-[420px] leading-[1.55]", muted)}>
              Published allowances instead of vague unlimited claims — so every team knows how files, AI, and roles behave.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:gap-[18px]">
            {ALLOWANCE_PILLARS.map((p, i) => (
              <motion.div
                key={p.num}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: reduce ? 0 : 0.35,
                  delay: reduce ? 0 : i * 0.06,
                  ease: V2_EASE,
                }}
                className={cx("rounded-[16px] border p-5 lg:p-6 flex flex-col gap-3", elev)}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className={cx("rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums", coralBg, coralText)}>
                    {p.num}
                  </span>
                  <span className="text-[13.5px] font-bold tabular-nums">{p.metric}</span>
                </div>
                <h3 className="text-[16px] lg:text-[18px] font-bold tracking-[-0.011em]">
                  {p.title}
                </h3>
                <div className={cx("border-t pt-3 flex flex-col gap-2", hairline)}>
                  {p.items.map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-[13px] leading-[1.45]">
                      <Check
                        size={14}
                        strokeWidth={2.4}
                        className={cx("mt-0.5 shrink-0", coralText)}
                        aria-hidden="true"
                      />
                      <span className={muted}>{item}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 / Full Preview Allowance Breakdown — grouped hairline ledger */}
      <section
        id="limits-matrix"
        className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] pt-10 md:pt-12 lg:pt-[72px] pb-8 md:pb-9 lg:pb-12 scroll-mt-20"
      >
        <h2 className="text-[21px] md:text-[24px] lg:text-[30px] font-bold tracking-[-0.02em] mb-[18px] lg:mb-[26px]">
          Full preview allowance breakdown
        </h2>

        <div className={cx("overflow-hidden rounded-[16px] border", elev)}>
          <div className={cx("flex items-center justify-between gap-4 px-4 lg:px-6 py-3 border-b", bento, hairline)}>
            <span className={cx("text-[10.5px] font-bold uppercase tracking-[0.08em]", faint)}>
              Capability or limit
            </span>
            <span className={cx("text-[10.5px] font-bold uppercase tracking-[0.08em]", coralText)}>
              Preview ($0)
            </span>
          </div>

          {MATRIX_GROUPS.map((group) => (
            <div key={group.label}>
              <div className={cx("px-4 lg:px-6 pt-3 pb-2 border-b", hairline)}>
                <span className={cx("text-[10px] font-bold uppercase tracking-[0.08em]", faint)}>
                  {group.label}
                </span>
              </div>
              {group.rows.map(([label, value], idx) => (
                <div
                  key={label}
                  className={cx(
                    "flex items-center justify-between gap-4 px-4 lg:px-6 py-3 lg:py-3.5",
                    !(group === MATRIX_GROUPS[MATRIX_GROUPS.length - 1] && idx === group.rows.length - 1) &&
                      cx("border-b", hairline)
                  )}
                >
                  <span className="text-[12.5px] lg:text-[14px] font-medium leading-[1.35]">
                    {label}
                  </span>
                  <span
                    className={cx(
                      "text-[12px] lg:text-[13.5px] shrink-0 text-right tabular-nums",
                      value === "Included" ? cx("font-semibold", coralText) : "font-bold"
                    )}
                  >
                    {value}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* 4 / Three Preview Commitments */}
      <section className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] pt-4 lg:pt-7 pb-10 lg:pb-[60px]">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-9">
          {COMMITMENTS.map((c) => (
            <div key={c.title} className={cx("border-t pt-4 flex flex-col gap-2", hairline)}>
              <h2 className="text-[14px] font-bold tracking-[-0.01em]">{c.title}</h2>
              <p className={cx("text-[13px] leading-[1.58]", muted)}>{c.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5 / Questions About Pricing & Storage */}
      <section className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] pt-3 lg:pt-5 pb-12 lg:pb-[84px]">
        <h2 className="text-center text-[22px] md:text-[26px] lg:text-[32px] font-extrabold tracking-[-0.022em] mb-5 lg:mb-7">
          Questions about pricing &amp; storage
        </h2>

        <div className={cx("mx-auto max-w-[780px] border-t", hairline)}>
          {PRICING_FAQS.map((item, i) => {
            const isOpen = openFaq === i;
            return (
              <div key={item.q} className={cx("border-b", hairline)}>
                <Button
                  data-boardui=""
                  variant="ghost"
                  size="medium"
                  aria-expanded={isOpen}
                  aria-controls={`pricing-faq-${i}`}
                  onClick={() => setOpenFaq(isOpen ? null : i)}
                  className={cx(
                    "w-full !h-auto !justify-between !whitespace-normal !rounded-sm !px-0 !py-5 lg:!py-6 !bg-transparent hover:!bg-transparent active:!bg-transparent !shadow-none text-left text-[14px] lg:text-[15.5px] font-semibold focus-visible:ring-[#FF6B35] [&>span]:w-full [&>span]:shrink [&>span]:justify-between [&>span]:gap-4 [&>span]:px-0 [&>span]:whitespace-normal [&>span]:text-left",
                    isDark
                      ? "!text-[#FAF8F5] hover:!text-[#FAF8F5] active:!text-[#FAF8F5]"
                      : "!text-[#12100E] hover:!text-[#12100E] active:!text-[#12100E]"
                  )}
                >
                  <span>{item.q}</span>
                  <motion.span
                    aria-hidden="true"
                    animate={{ rotate: isOpen ? 45 : 0 }}
                    transition={{ duration: reduce ? 0 : 0.24, ease: V2_EASE }}
                    className={cx("inline-flex h-6 w-6 shrink-0 items-center justify-center", coralText)}
                  >
                    <Plus size={18} strokeWidth={2.2} />
                  </motion.span>
                </Button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`pricing-faq-${i}`}
                      role="region"
                      initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                      exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: reduce ? 0 : 0.24, ease: V2_EASE }}
                      className="overflow-hidden"
                    >
                      <p className={cx("pb-5 pr-8 text-[13px] lg:text-[14px] leading-[1.6]", muted)}>
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6 / Final Coral CTA Band */}
      <V2CtaBand
        isDark={isDark}
        title="Start with 250 MB free today"
        ctaLabel="Open free workspace"
        ctaTo="/register"
      />
    </div>
  );
}
