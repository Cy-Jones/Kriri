import { useEffect, useState } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "motion/react";
import {
  AlertTriangle,
  Check,
  Clock,
  CornerDownRight,
  Filter,
  MessageSquare,
  Plus,
} from "lucide-react";
import { Button } from "@/components/base/buttons/button";
import { Kbd } from "@/components/base/kbd/kbd";
import { cx } from "@/utils/cx";
import { V2ButtonLink, V2CtaBand, v2FeatheredBand, V2_EASE } from "@/components/landing/v2Ui";
import { syncLandingTheme, useTheme } from "@/contexts/ThemeContext";
import { V2Header } from "@/components/landing/V2Header";
import { Footer } from "@/components/landing/Footer";
import { V2HeroTabs } from "@/components/landing/V2HeroTabs";
import { LottieCard } from "@/components/landing/LottieCard";

const EASE = V2_EASE;

const ACTIVITY_FEED = [
  {
    init: "ML",
    title: "Maya Lin moved Refine mobile header spacing to In review",
    meta: "Public Site Launch",
    time: "2m",
    unread: true,
    isTop: true,
  },
  {
    init: "AR",
    title: "Alex Rivera uploaded launch-spec.pdf",
    meta: "Public Site Launch · Resources",
    time: "14m",
    unread: true,
  },
  {
    init: "SP",
    title: "Sam Park completed milestone Beta Polish",
    meta: "Core Workspace",
    time: "1h",
    unread: true,
  },
  {
    init: "ML",
    title: "Maya Lin mentioned you in Sync list and board task drawer",
    meta: "Comment · Needs review",
    time: "1d",
    unread: false,
  },
];

const KANBAN_MOBILE_COLS = [
  {
    name: "In progress",
    count: 2,
    dot: "bg-[#FF6B35]",
    cards: [
      { id: "KRI-08", priority: "Urgent", title: "Sync list and board task drawer", owner: "AR", dragging: true },
      { id: "KRI-14", priority: "High", title: "Refine mobile header spacing", owner: "ML" },
    ],
  },
  {
    name: "In review",
    count: 1,
    dot: "bg-[#D97706]",
    cards: [{ id: "KRI-11", priority: "High", title: "Polish keyboard focus rings", owner: "ML" }],
  },
];

const GANTT_ROWS = [
  {
    init: "ML",
    title: "Public Site Launch",
    dates: "Oct 5 – Oct 23 · 72%",
    status: "On track",
    startPct: 0,
    widthPct: 62,
    progressPct: 72,
    tone: "track",
    diamond: true,
  },
  {
    init: "AR",
    title: "Keyboard & Command Menu",
    dates: "Oct 5 – Oct 14 · 100%",
    status: "Shipped",
    startPct: 0,
    widthPct: 38,
    progressPct: 100,
    tone: "shipped",
    diamond: false,
  },
  {
    init: "ML",
    title: "Mobile Header & Navigation",
    dates: "Oct 12 – Oct 28 · 65%",
    status: "In review",
    startPct: 22,
    widthPct: 50,
    progressPct: 65,
    tone: "track",
    diamond: false,
  },
  {
    init: "SP",
    title: "Milestone Updates & Specs",
    dates: "Oct 19 – Nov 6 · 35%",
    status: "Planned",
    startPct: 48,
    widthPct: 50,
    progressPct: 35,
    tone: "planned",
    diamond: true,
  },
];

const FAQ_ITEMS = [
  {
    q: "Is Kriri really free right now?",
    a: "Yes. Creating a workspace and using every core view costs $0 during the active preview with no credit card required.",
  },
  {
    q: "How does Kriri’s AI assistant work?",
    a: "It lives right inside each project workspace to help summarize updates, highlight open blockers, and draft issues — completely optional and out of your way until you ask.",
  },
  {
    q: "Can I invite teammates with different roles?",
    a: "Yes. Run separate workspaces with Owner, Admin, and Member permissions so each team sees the projects and controls meant for them.",
  },
  {
    q: "Does board movement sync in real time?",
    a: "Yes. Dragging cards across stages, editing issue details, and posting comments update across open workspace sessions immediately.",
  },
  {
    q: "How fast do support replies arrive?",
    a: "Every message goes directly to support@kriri.app, with typical replies within one business day (IST).",
  },
];

/* ------------------------------------------------------------------ */
/* Resting fallback vector cards for Lottie (reduced motion / fallback) */
/* ------------------------------------------------------------------ */
function AnalyticsFallback({ isDark }) {
  const card = isDark ? "bg-[#151311] border-[#2A2521]" : "bg-white border-[#EAE2DA]";
  const cell = isDark ? "bg-[#1C1916] border-[#2A2521]" : "bg-[#FAF7F3] border-[#EFE8E0]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#6C635B]";
  const bars = [
    { day: "Mon", h: 32, active: false },
    { day: "Tue", h: 48, active: false },
    { day: "Wed", h: 38, active: false },
    { day: "Thu", h: 72, active: true },
    { day: "Fri", h: 58, active: true },
    { day: "Sat", h: 24, active: false },
  ];
  return (
    <div className={`rounded-[16px] border p-4 md:p-5 ${card}`} style={{ aspectRatio: "1800 / 1320" }}>
      <div className="flex h-full flex-col justify-between gap-3">
        <div className="flex items-center justify-between">
          <span className="text-[13.5px] font-bold">Workspace Analytics</span>
          <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${cell} ${muted}`}>
            This week
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {[
            { label: "Completed", val: "14", cls: isDark ? "text-[#4ADE80]" : "text-[#0E7A45]" },
            { label: "In review", val: "4", cls: isDark ? "text-[#FF8A5C]" : "text-[#B8390B]" },
            { label: "Open", val: "6", cls: isDark ? "text-[#FAF8F5]" : "text-[#12100E]" },
          ].map((stat) => (
            <div key={stat.label} className={`rounded-xl border p-3 ${cell}`}>
              <p className={`text-[11px] ${muted}`}>{stat.label}</p>
              <p className={`mt-1 text-[18px] font-bold ${stat.cls}`}>{stat.val}</p>
            </div>
          ))}
        </div>

        <div>
          <p className={`mb-2 text-[11.5px] ${muted}`}>Issues closed per day</p>
          <div className="grid grid-cols-6 items-end gap-2 h-[82px]">
            {bars.map((b) => (
              <div key={b.day} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div
                  className={`w-full rounded-t-md ${
                    b.active
                      ? "bg-[#FF6B35]"
                      : isDark
                        ? "bg-[#3A271E]"
                        : "bg-[#FFD7C6]"
                  }`}
                  style={{ height: `${b.h}%` }}
                />
                <span className={`text-[10.5px] ${muted}`}>{b.day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={`flex items-center justify-between border-t pt-2.5 text-[11.5px] ${isDark ? "border-[#2A2521]" : "border-[#EFE8E0]"}`}>
          <span className={muted}>Balanced workload across 3 members</span>
          <span className={`font-semibold ${isDark ? "text-[#4ADE80]" : "text-[#0E7A45]"}`}>70% done</span>
        </div>
      </div>
    </div>
  );
}

function IssueDrawerFallback({ isDark }) {
  const card = isDark ? "bg-[#151311] border-[#2A2521]" : "bg-white border-[#EAE2DA]";
  const cell = isDark ? "bg-[#1C1916] border-[#2A2521]" : "bg-[#FAF7F3] border-[#EFE8E0]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#6C635B]";
  const coral = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  return (
    <div className={`rounded-[16px] border p-4 md:p-5 flex flex-col justify-between gap-3 ${card}`} style={{ aspectRatio: "1920 / 1320" }}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2 w-2 rounded-full bg-[#FF6B35] shrink-0" aria-hidden="true" />
          <span className={`font-mono text-[11.5px] ${muted}`}>KRI-08</span>
          <span className="text-[13px] font-bold truncate">Sync list and board task drawer</span>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold shrink-0 ${isDark ? "bg-[#2A1C15] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"}`}>
          Urgent
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-[12px] ${cell}`}>
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle size={13} className={`${coral} shrink-0`} aria-hidden="true" />
            <span className={`font-semibold shrink-0 ${coral}`}>Blocked by</span>
            <span className={`font-mono shrink-0 ${muted}`}>KRI-05</span>
            <span className="truncate font-medium">Status transition hook</span>
          </div>
          <span className={`shrink-0 text-[11px] ${muted}`}>In review</span>
        </div>

        <div className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-[12px] ${cell}`}>
          <div className="flex items-center gap-2 min-w-0">
            <CornerDownRight size={13} className={`${coral} shrink-0`} aria-hidden="true" />
            <span className={`font-semibold shrink-0 ${coral}`}>Blocking</span>
            <span className={`font-mono shrink-0 ${muted}`}>KRI-14</span>
            <span className="truncate font-medium">Refine mobile header spacing</span>
          </div>
          <span className={`shrink-0 text-[11px] ${muted}`}>Waiting</span>
        </div>
      </div>

      <div className={`rounded-xl border p-3 ${cell}`}>
        <div className="flex items-center gap-2 mb-1">
          <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${isDark ? "bg-[#2A201B] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"}`}>
            ML
          </span>
          <span className={`text-[11.5px] font-semibold ${isDark ? "text-[#FAF8F5]" : "text-[#12100E]"}`}>Maya Lin</span>
          <span className={`text-[11px] ${muted}`}>· 12m ago</span>
        </div>
        <p className={`text-[12px] ${muted}`}>
          <span className={`font-medium ${coral}`}>@alex</span> hook is ready — moving KRI-05 to review now.
        </p>
      </div>

      <div className={`flex items-center justify-between border-t pt-2.5 text-[11.5px] ${isDark ? "border-[#2A2521]" : "border-[#EFE8E0]"}`}>
        <span className={`inline-flex items-center gap-1.5 ${muted}`}>
          <Clock size={12} aria-hidden="true" />
          4.5h logged · Est. 6h
        </span>
        <span className="font-semibold">Due Oct 23</span>
      </div>
    </div>
  );
}

function BulkTriageFallback({ isDark }) {
  const card = isDark ? "bg-[#151311] border-[#2A2521]" : "bg-white border-[#EAE2DA]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#6C635B]";
  const coral = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  const rows = [
    { id: "KRI-14", title: "Refine mobile header spacing", priority: "High" },
    { id: "KRI-11", title: "Polish keyboard focus rings", priority: "High" },
    { id: "KRI-08", title: "Sync list and board task drawer", priority: "Urgent" },
  ];
  return (
    <div className={`rounded-[16px] border p-4 md:p-5 flex flex-col justify-between gap-3 ${card}`} style={{ aspectRatio: "1920 / 1260" }}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${isDark ? "border-[#FF6B35]/60 bg-[#2A1C15] text-[#FF8A5C]" : "border-[#FF6B35] bg-[#FFF3EC] text-[#B8390B]"}`}>
          Priority: High, Urgent
        </span>
        <span className={`rounded-full border px-3 py-1 text-[11px] font-medium ${isDark ? "border-[#2A2521] bg-[#1C1916]" : "border-[#EAE2DA] bg-[#FAF7F3]"}`}>
          Assignee: Maya Lin
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] ${isDark ? "border-[#2A2521] text-[#A8A097]" : "border-[#EAE2DA] text-[#6C635B]"}`}>
          <Filter size={11} aria-hidden="true" />
          Filter
        </span>
      </div>

      <ul className={`divide-y ${isDark ? "divide-[#24201C]" : "divide-[#F1EAE2]"}`}>
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2.5 py-2.5 text-[12.5px]">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#D4450E] text-white">
                <Check size={11} strokeWidth={3} aria-hidden="true" />
              </span>
              <span className={`font-mono text-[11px] shrink-0 ${muted}`}>{r.id}</span>
              <span className="font-medium truncate">{r.title}</span>
            </div>
            <span className={`shrink-0 text-[11.5px] ${r.priority === "Urgent" ? `font-semibold ${coral}` : muted}`}>
              {r.priority}
            </span>
          </li>
        ))}
      </ul>

      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 ${isDark ? "bg-[#FAF8F5] text-[#12100E]" : "bg-[#12100E] text-white"}`}>
        <span className="text-[12px] font-bold">3 selected</span>
        <div className="flex items-center gap-1.5">
          {["Set status", "Assign", "Move"].map((act) => (
            <span
              key={act}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                isDark ? "bg-[#12100E]/10" : "bg-white/15"
              }`}
            >
              {act}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function KanbanDesktopFallback({ isDark }) {
  const cols = [
    {
      name: "Todo",
      count: 2,
      dot: "bg-[#8F857B]",
      cards: [
        { id: "KRI-19", pri: "Low", title: "Write release notes for v1.4", owner: "SP" },
        { id: "KRI-09", pri: "Medium", title: "Attach launch-spec.pdf to milestone", owner: "AR" },
      ],
    },
    {
      name: "In progress",
      count: 2,
      dot: "bg-[#FF6B35]",
      cards: [
        { id: "KRI-08", pri: "Urgent", title: "Sync list and board task drawer", owner: "AR", dragging: true },
        { id: "KRI-14", pri: "High", title: "Refine mobile header spacing", owner: "ML" },
      ],
    },
    {
      name: "In review",
      count: 1,
      dot: "bg-[#D97706]",
      cards: [{ id: "KRI-11", pri: "High", title: "Polish keyboard focus rings", owner: "ML" }],
    },
    {
      name: "Done",
      count: 2,
      dot: "bg-[#0E7A45]",
      cards: [
        { id: "KRI-02", pri: "Medium", title: "Live teammate presence dots", owner: "AR" },
        { id: "KRI-05", pri: "Low", title: "Workspace role permissions", owner: "ML" },
      ],
    },
  ];
  const muted = isDark ? "text-[#A8A097]" : "text-[#6C635B]";
  const coral = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      {cols.map((col) => (
        <div
          key={col.name}
          className={`rounded-2xl border p-3.5 ${
            isDark ? "border-[#2A2521] bg-[#151311]" : "border-[#EAE2DA] bg-[#FAF7F3]"
          }`}
        >
          <div className="mb-3 flex items-center justify-between text-[12.5px] font-semibold">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${col.dot}`} aria-hidden="true" />
              <span>{col.name}</span>
              <span className={`text-[11.5px] font-normal ${muted}`}>{col.count}</span>
            </div>
            <Plus size={13} className={muted} aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-2.5">
            {col.cards.map((c) => (
              <div
                key={c.id}
                className={`rounded-xl border p-3 ${
                  c.dragging
                    ? isDark
                      ? "border-[#FF6B35] bg-[#221712]"
                      : "border-[#FF6B35] bg-white shadow-sm"
                    : isDark
                      ? "border-[#2A2521] bg-[#1C1916]"
                      : "border-[#EAE2DA] bg-white"
                }`}
              >
                <div className="flex items-center justify-between text-[11px] mb-1.5">
                  <span className={`font-mono ${muted}`}>{c.id}</span>
                  <span className={c.pri === "Urgent" ? `font-semibold ${coral}` : muted}>{c.pri}</span>
                </div>
                <p className="text-[12.5px] font-semibold leading-snug mb-2.5">{c.title}</p>
                <div className="flex items-center justify-between">
                  <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${isDark ? "bg-[#2A201B] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"}`}>
                    {c.owner}
                  </span>
                  {c.dragging && (
                    <span className={`text-[10.5px] font-semibold ${coral}`}>Dragging · Space</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main Version 2 Landing Page                                         */
/* ------------------------------------------------------------------ */
export default function Landing() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const reduce = useReducedMotion();

  const [activityArrived, setActivityArrived] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    syncLandingTheme();
  }, []);

  const muted = isDark ? "text-[#A8A097]" : "text-[#6C635B]";
  const hairline = isDark ? "border-[#2A2521]" : "border-[#EAE2DA]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  const cardSurface = isDark
    ? "bg-[#151311] border-[#2A2521]"
    : "bg-white border-[#EAE2DA]";

  // Feathered top+bottom peach (Light) / espresso (Dark) band gradients
  const featheredBandStyle = v2FeatheredBand(isDark);

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`min-h-screen w-full overflow-x-clip font-sans selection:bg-[#FF6B35]/20 flex flex-col ${
          isDark ? "bg-[#0C0B0A] text-[#FAF8F5]" : "bg-white text-[#12100E]"
        }`}
        style={{ colorScheme: isDark ? "dark" : "light" }}
      >
        <V2Header />

        <main className="flex-1 w-full">
          {/* 1 / HERO — headline static for fast LCP */}
          <section className="w-full pt-7 md:pt-10 lg:pt-[52px]">
            <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] text-center">
              <h1 className="mx-auto max-w-[820px] text-[28px] sm:text-[34px] lg:text-[64px] font-extrabold leading-[1.08] tracking-[-0.035em] text-balance">
                Plan, move, and ship
                <br className="hidden sm:block" /> in one live space
              </h1>
              <p className={`mx-auto mt-3.5 md:mt-5 max-w-[600px] text-[13px] md:text-[14.5px] lg:text-[17px] leading-[1.55] text-pretty ${muted}`}>
                Track tasks, hit deadlines, and keep your whole team moving in sync — without chasing updates across five tools.
              </p>

              <div className="mt-5 md:mt-7 flex flex-wrap items-center justify-center gap-4 md:gap-5">
                <V2ButtonLink
                  to="/register"
                  tone="primary"
                  size="medium"
                  isDark={isDark}
                  className="h-10 lg:h-[44px] px-5 lg:px-6 text-[13px] lg:text-[14px] font-semibold"
                >
                  Open free workspace
                </V2ButtonLink>
                <V2ButtonLink
                  to="/changelog"
                  tone="ghost"
                  size="medium"
                  isDark={isDark}
                  className={cx(
                    "h-10 lg:h-[44px] px-2 text-[13px] lg:text-[14px] font-semibold underline underline-offset-4 hover:!bg-transparent",
                    isDark
                      ? "!text-[#FAF8F5] decoration-[#5A524A] hover:decoration-[#FF6B35]"
                      : "!text-[#12100E] decoration-[#D4C9BE] hover:decoration-[#FF6B35]"
                  )}
                >
                  See changelog
                </V2ButtonLink>
              </div>
            </div>

            {/* In-place hero tab switcher + coral stage pedestal */}
            <V2HeroTabs />
          </section>

          {/* 3 / BUILT FOR TEAMS THAT SHIP TOGETHER — 3 alternating rows with Lottie */}
          <section className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] py-12 md:py-16 lg:py-[92px]">
            <div className="mx-auto max-w-[680px] text-center mb-10 md:mb-12 lg:mb-16">
              <h2 className="text-[22px] md:text-[26px] lg:text-[42px] font-extrabold leading-[1.12] tracking-[-0.03em] text-balance">
                Built for teams that ship together
              </h2>
              <p className={`mt-2.5 md:mt-3 text-[13px] md:text-[14px] lg:text-[15.5px] leading-[1.55] ${muted}`}>
                Real tools for analytics, issue dependencies, and backlog triage — all inside one workspace.
              </p>
            </div>

            <div className="flex flex-col gap-10 md:gap-12 lg:gap-16">
              {/* Row 1: Workspace Analytics (loop: false, play once on scroll-in) */}
              <div className="grid grid-cols-1 md:grid-cols-[55%_1fr] lg:grid-cols-[632px_1fr] items-center gap-5 md:gap-7 lg:gap-16">
                <div className="order-2 md:order-1">
                  <LottieCard
                    lightSrc="/animations/analytics-card.json"
                    darkSrc="/animations/analytics-card-dark.json"
                    aspectRatio="1800 / 1320"
                    loop={false}
                    restingFrame={143}
                    label="Workspace analytics showing completed, in review, and open issues with daily close bars"
                    fallback={<AnalyticsFallback isDark={isDark} />}
                  />
                </div>
                <div className="order-1 md:order-2 flex flex-col gap-2.5">
                  <h3 className="text-[18px] md:text-[20px] lg:text-[32px] font-extrabold leading-[1.16] tracking-[-0.025em]">
                    Spot bottlenecks before deadlines slip
                  </h3>
                  <p className={`text-[12.5px] md:text-[13px] lg:text-[15px] leading-[1.6] ${muted}`}>
                    Track completion velocity, open issues, and workload across teammates — updated live as work moves through every project.
                  </p>
                </div>
              </div>

              {/* Row 2: Dependencies, @mentions & Time Logging (loop: true) */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_55%] lg:grid-cols-[1fr_632px] items-center gap-5 md:gap-7 lg:gap-16">
                <div className="flex flex-col gap-2.5">
                  <h3 className="text-[18px] md:text-[20px] lg:text-[32px] font-extrabold leading-[1.16] tracking-[-0.025em]">
                    See what blocks what before work stalls
                  </h3>
                  <p className={`text-[12.5px] md:text-[13px] lg:text-[15px] leading-[1.6] ${muted}`}>
                    Link blocking dependencies, tag teammates with @mentions, and log hours directly inside every issue drawer — no follow-up threads required.
                  </p>
                </div>
                <div>
                  <LottieCard
                    lightSrc="/animations/issue-drawer.json"
                    darkSrc="/animations/issue-drawer-dark.json"
                    aspectRatio="1920 / 1320"
                    loop={true}
                    restingFrame={200}
                    label="Issue drawer showing blocking dependencies, teammate mentions, and logged hours"
                    fallback={<IssueDrawerFallback isDark={isDark} />}
                  />
                </div>
              </div>

              {/* Row 3: Smart Filters & Bulk Actions (loop: true) */}
              <div className="grid grid-cols-1 md:grid-cols-[55%_1fr] lg:grid-cols-[632px_1fr] items-center gap-5 md:gap-7 lg:gap-16">
                <div className="order-2 md:order-1">
                  <LottieCard
                    lightSrc="/animations/bulk-triage.json"
                    darkSrc="/animations/bulk-triage-dark.json"
                    aspectRatio="1920 / 1260"
                    loop={true}
                    restingFrame={210}
                    label="Smart filters and bulk selection toolbar updating status, owner, and project in one click"
                    fallback={<BulkTriageFallback isDark={isDark} />}
                  />
                </div>
                <div className="order-1 md:order-2 flex flex-col gap-2.5">
                  <h3 className="text-[18px] md:text-[20px] lg:text-[32px] font-extrabold leading-[1.16] tracking-[-0.025em]">
                    Triage a whole backlog in seconds
                  </h3>
                  <p className={`text-[12.5px] md:text-[13px] lg:text-[15px] leading-[1.6] ${muted}`}>
                    Filter by priority, label, assignee, or date — then select multiple issues to update status, reassign owners, or move projects in one click.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 4 / LIVE ACTIVITY & TEAM MOMENTUM — feathered peach/espresso band */}
          <section className="w-full py-12 md:py-16 lg:py-[88px]" style={featheredBandStyle}>
            <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px]">
              <div className="mx-auto max-w-[660px] text-center mb-8 md:mb-10 lg:mb-12">
                <h2 className="text-[22px] md:text-[26px] lg:text-[42px] font-extrabold leading-[1.12] tracking-[-0.03em] text-balance">
                  Stay aligned without
                  <br className="hidden sm:block" /> another status meeting
                </h2>
                <p className={`mt-2.5 md:mt-3 text-[13px] md:text-[14px] lg:text-[15.5px] leading-[1.55] ${muted}`}>
                  Every move, file upload, and weekly update lands in one live feed — so your team sees momentum the second it happens.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-[1.55fr_1fr] gap-4 md:gap-5 items-stretch">
                {/* Live Activity feed card */}
                <div className={`rounded-[16px] border overflow-hidden flex flex-col ${cardSurface}`}>
                  <div className={`flex items-center justify-between gap-2 border-b px-4 md:px-5 py-3.5 ${hairline}`}>
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-bold">Activity</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                          isDark ? "bg-[#2A1C15] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"
                        }`}
                      >
                        {activityArrived || reduce ? "3 new" : "2 new"}
                      </span>
                    </div>
                    <span className={`text-[11.5px] font-medium ${muted}`}>Mark all read</span>
                  </div>

                  <motion.ul
                    initial="hidden"
                    whileInView="show"
                    viewport={{ once: true, amount: 0.35 }}
                    onViewportEnter={() => setActivityArrived(true)}
                    variants={{ show: { transition: { staggerChildren: reduce ? 0 : 0.06 } } }}
                    className={`divide-y flex-1 ${isDark ? "divide-[#24201C]" : "divide-[#F1EAE2]"}`}
                  >
                    {ACTIVITY_FEED.map((row) => (
                      <motion.li
                        key={row.title}
                        variants={{
                          hidden: reduce ? { opacity: 1 } : { opacity: 0, y: row.isTop ? -8 : 8 },
                          show: {
                            opacity: 1,
                            y: 0,
                            transition: { duration: reduce ? 0 : 0.42, ease: EASE },
                          },
                        }}
                        className="flex items-center justify-between gap-3 px-4 md:px-5 py-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                              isDark ? "bg-[#2A201B] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"
                            }`}
                          >
                            {row.init}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[12.5px] md:text-[13px] font-medium leading-snug">{row.title}</p>
                            <p className={`text-[11.5px] mt-0.5 ${muted}`}>{row.meta}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[11.5px] ${muted}`}>{row.time}</span>
                          {row.unread && (
                            <span className="relative inline-flex h-2 w-2 items-center justify-center">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B35]" aria-hidden="true" />
                              {row.isTop && !reduce && (
                                <motion.span
                                  aria-hidden="true"
                                  initial={{ scale: 1, opacity: 0.55 }}
                                  whileInView={{ scale: [1, 1.4, 1], opacity: [0.55, 0.25, 0] }}
                                  viewport={{ once: true }}
                                  transition={{ delay: 0.52, duration: 0.9, ease: EASE }}
                                  className="absolute inset-0 rounded-full bg-[#FF6B35]"
                                />
                              )}
                            </span>
                          )}
                        </div>
                      </motion.li>
                    ))}
                  </motion.ul>
                </div>

                {/* Right stack: Weekly update + New issue from anywhere (bottom-edge aligned on Desktop) */}
                <div className="flex flex-col gap-4 md:gap-5 justify-between">
                  <div className={`flex-1 rounded-[16px] border p-4 md:p-5 flex flex-col justify-between gap-4 ${cardSurface}`}>
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[13.5px] font-bold">Public Site Launch</span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                            isDark ? "bg-[#0E2417] text-[#4ADE80]" : "bg-[#EAF7F0] text-[#0E7A45]"
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${isDark ? "bg-[#4ADE80]" : "bg-[#0E7A45]"}`} aria-hidden="true" />
                          On track
                        </span>
                      </div>
                      <p className={`text-[12.5px] md:text-[13px] leading-[1.6] ${muted}`}>
                        Navigation, dark mode, and mobile spacing are ready for final pass. Two items remain before Friday’s launch.
                      </p>
                    </div>

                    <div className={`flex items-center justify-between border-t pt-3 ${hairline}`}>
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[9.5px] font-bold ${isDark ? "bg-[#2A201B] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"}`}>
                          ML
                        </span>
                        <span className={`text-[11.5px] ${muted}`}>Maya Lin · 2h ago</span>
                      </div>
                      <span className={`inline-flex items-center gap-1 text-[11.5px] ${muted}`}>
                        <MessageSquare size={12} aria-hidden="true" />2
                      </span>
                    </div>
                  </div>

                  <div className={`rounded-[16px] border px-4 md:px-5 py-4 flex items-center justify-between gap-3 ${cardSurface}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#D4450E] text-white">
                        <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold truncate">New issue from anywhere</p>
                        <p className={`text-[11.5px] truncate ${muted}`}>Assign priority, date, and owner fast.</p>
                      </div>
                    </div>

                    <motion.span
                      aria-hidden="true"
                      whileHover={reduce ? undefined : { y: 1 }}
                      whileTap={reduce ? undefined : { y: 2, scale: 0.96 }}
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      className="inline-flex shrink-0"
                    >
                      <Kbd
                        className={cx(
                          "h-7 w-7 rounded-md border border-b-2 text-[12px] font-bold select-none",
                          isDark
                            ? "!border-[#3A332C] !bg-[#1C1916] !text-[#FAF8F5]"
                            : "!border-[#DDD3C8] !bg-white !text-[#12100E] shadow-xs"
                        )}
                      >
                        C
                      </Kbd>
                    </motion.span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 5 / VISUAL KANBAN BOARD — Lottie on tablet/desktop, readable stacked cards on mobile */}
          <section className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] py-12 md:py-16 lg:py-[88px]">
            <div className="mx-auto max-w-[660px] text-center mb-8 md:mb-10 lg:mb-12">
              <h2 className="text-[22px] md:text-[26px] lg:text-[42px] font-extrabold leading-[1.12] tracking-[-0.03em] text-balance">
                Move work from idea to shipped
              </h2>
              <p className={`mt-2.5 md:mt-3 text-[13px] md:text-[14px] lg:text-[15.5px] leading-[1.55] ${muted}`}>
                Drag cards across stages or move them with Space and Arrow keys. Every column stays in sync across the team.
              </p>
            </div>

            {/* Desktop / Tablet: 3x 3840x1560 kanban-drag.json (SVG renderer, maxWidth ~1100) */}
            <div className="hidden sm:block mx-auto max-w-[1100px]">
              <LottieCard
                lightSrc="/animations/kanban-drag.json"
                darkSrc="/animations/kanban-drag-dark.json"
                aspectRatio="3840 / 1560"
                loop={true}
                restingFrame={220}
                label="Interactive Kanban board showing Todo, In progress, In review, and Done columns with card drag"
                fallback={<KanbanDesktopFallback isDark={isDark} />}
              />
            </div>

            {/* Narrow Mobile: crisp stacked static Kanban cards */}
            <div className="flex flex-col gap-3 sm:hidden">
              {KANBAN_MOBILE_COLS.map((col) => (
                <div
                  key={col.name}
                  className={`rounded-2xl border p-3.5 ${
                    isDark ? "border-[#2A2521] bg-[#151311]" : "border-[#EAE2DA] bg-[#FAF7F3]"
                  }`}
                >
                  <div className="mb-2.5 flex items-center justify-between text-[12.5px] font-semibold">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${col.dot}`} aria-hidden="true" />
                      <span>{col.name}</span>
                      <span className={`text-[11px] font-normal ${muted}`}>{col.count}</span>
                    </div>
                    <Plus size={13} className={muted} aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-2">
                    {col.cards.map((c) => (
                      <div
                        key={c.id}
                        className={`rounded-xl border p-3 ${
                          c.dragging
                            ? isDark
                              ? "border-[#FF6B35] bg-[#221712]"
                              : "border-[#FF6B35] bg-white"
                            : isDark
                              ? "border-[#2A2521] bg-[#1C1916]"
                              : "border-[#EAE2DA] bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] mb-1">
                          <span className={`font-mono ${muted}`}>{c.id}</span>
                          <span className={c.priority === "Urgent" ? `font-semibold ${coralText}` : muted}>
                            {c.priority}
                          </span>
                        </div>
                        <p className="text-[12.5px] font-semibold mb-2">{c.title}</p>
                        <div className="flex items-center justify-between">
                          <span className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${isDark ? "bg-[#2A201B] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"}`}>
                            {c.owner}
                          </span>
                          {c.dragging && (
                            <span className={`text-[10.5px] font-semibold ${coralText}`}>Dragging · Space</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 6 / GANTT TIMELINE & MILESTONES — feathered peach/espresso band */}
          <section className="w-full py-12 md:py-16 lg:py-[88px]" style={featheredBandStyle}>
            <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px]">
              <div className="mx-auto max-w-[660px] text-center mb-8 md:mb-10 lg:mb-12">
                <h2 className="text-[22px] md:text-[26px] lg:text-[42px] font-extrabold leading-[1.12] tracking-[-0.03em] text-balance">
                  See how every milestone connects
                </h2>
                <p className={`mt-2.5 md:mt-3 text-[13px] md:text-[14px] lg:text-[15.5px] leading-[1.55] ${muted}`}>
                  Plan target dates, track progress, and spot dependencies on a clean horizontal roadmap without spreadsheet clutter.
                </p>
              </div>

              {/* Desktop / Tablet Horizontal Gantt */}
              <div className={`hidden sm:block rounded-[18px] border p-5 lg:p-6 ${cardSurface}`}>
                <div className={`grid grid-cols-[220px_1fr] lg:grid-cols-[250px_1fr] items-center border-b pb-3 text-[11.5px] font-medium ${hairline} ${muted}`}>
                  <span>Project / Milestone</span>
                  <div className="grid grid-cols-5">
                    <span>Oct 5</span>
                    <span>Oct 12</span>
                    <span className={`font-semibold ${coralText}`}>Oct 19</span>
                    <span>Oct 26</span>
                    <span className="text-right">Nov 2</span>
                  </div>
                </div>

                <div className="relative">
                  {/* Static Today hairline BEHIND bars, aligned to Oct 19 */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 grid grid-cols-[220px_1fr] lg:grid-cols-[250px_1fr]"
                  >
                    <div />
                    <div className="relative">
                      <div
                        className={`absolute top-0 bottom-0 left-[44%] w-px ${
                          isDark ? "bg-[#FF8A5C]/45" : "bg-[#D4450E]/40"
                        }`}
                      />
                    </div>
                  </div>

                  {GANTT_ROWS.map((row, idx) => {
                    const barTrackBg = isDark ? "bg-[#24201C]" : "bg-[#F3ECE4]";
                    const barFill =
                      row.tone === "shipped"
                        ? isDark
                          ? "bg-[#4ADE80] text-[#0C1D13]"
                          : "bg-[#0E7A45] text-white"
                        : row.tone === "planned"
                          ? isDark
                            ? "bg-[#8F857B] text-[#12100E]"
                            : "bg-[#5D544C] text-white"
                          : "bg-[#D4450E] text-white";

                    return (
                      <div
                        key={row.title}
                        className={`relative z-10 grid grid-cols-[220px_1fr] lg:grid-cols-[250px_1fr] items-center py-4 border-b last:border-b-0 ${hairline}`}
                      >
                        <div className="flex items-center gap-2.5 pr-3 min-w-0">
                          <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold ${isDark ? "bg-[#2A201B] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"}`}>
                            {row.init}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[12.5px] lg:text-[13px] font-semibold truncate">{row.title}</p>
                            <p className={`text-[11px] truncate ${muted}`}>{row.dates}</p>
                          </div>
                        </div>

                        <div className="relative h-7 flex items-center">
                          <div
                            className={`relative h-[22px] rounded-full overflow-hidden flex items-center ${barTrackBg}`}
                            style={{ marginLeft: `${row.startPct}%`, width: `${row.widthPct}%` }}
                          >
                            <motion.div
                              initial={{ scaleX: reduce ? 1 : 0 }}
                              whileInView={{ scaleX: 1 }}
                              viewport={{ once: true, amount: 0.35 }}
                              transition={{
                                delay: reduce ? 0 : idx * 0.09,
                                duration: reduce ? 0 : 0.7,
                                ease: EASE,
                              }}
                              className={`h-full rounded-full origin-left ${barFill}`}
                              style={{ width: `${row.progressPct}%` }}
                            />
                            <span
                              className={`absolute left-2.5 text-[10.5px] font-semibold whitespace-nowrap ${
                                row.tone === "shipped"
                                  ? isDark ? "text-[#0C1D13]" : "text-white"
                                  : row.tone === "planned"
                                    ? isDark ? "text-[#12100E]" : "text-white"
                                    : "text-white"
                              }`}
                            >
                              {row.status}
                            </span>
                          </div>

                          {row.diamond && (
                            <motion.span
                              aria-hidden="true"
                              initial={
                                reduce
                                  ? { opacity: 1, scale: 1, rotate: 45 }
                                  : { opacity: 0, scale: 0.6, rotate: 45 }
                              }
                              whileInView={{ opacity: 1, scale: 1, rotate: 45 }}
                              viewport={{ once: true, amount: 0.35 }}
                              transition={{
                                delay: reduce ? 0 : idx * 0.09 + 0.55,
                                duration: reduce ? 0 : 0.35,
                                ease: EASE,
                              }}
                              className="ml-2 inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] bg-[#FF6B35]"
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mobile: compact stacked roadmap cards */}
              <div className={`sm:hidden rounded-[16px] border p-4 flex flex-col gap-3.5 ${cardSurface}`}>
                <div className={`flex items-center justify-between border-b pb-2.5 text-[11.5px] ${hairline}`}>
                  <span className="font-bold">Q4 Roadmap</span>
                  <span className={muted}>Oct – Nov</span>
                </div>
                {GANTT_ROWS.map((row, idx) => (
                  <div key={row.title} className={`flex flex-col gap-2 pb-3 border-b last:border-b-0 last:pb-0 ${hairline}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${isDark ? "bg-[#2A201B] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"}`}>
                          {row.init}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold truncate">{row.title}</p>
                          <p className={`text-[10.5px] ${muted}`}>{row.dates}</p>
                        </div>
                      </div>
                      <span
                        className={`text-[10.5px] font-semibold shrink-0 ${
                          row.tone === "shipped"
                            ? isDark ? "text-[#4ADE80]" : "text-[#0E7A45]"
                            : row.tone === "planned"
                              ? muted
                              : coralText
                        }`}
                      >
                        {row.status}
                      </span>
                    </div>
                    <div className={`h-2 w-full rounded-full overflow-hidden ${isDark ? "bg-[#24201C]" : "bg-[#EFE8E0]"}`}>
                      <motion.div
                        initial={{ scaleX: reduce ? 1 : 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true, amount: 0.35 }}
                        transition={{ delay: reduce ? 0 : idx * 0.09, duration: reduce ? 0 : 0.7, ease: EASE }}
                        className={`h-full rounded-full origin-left ${
                          row.tone === "shipped"
                            ? isDark ? "bg-[#4ADE80]" : "bg-[#0E7A45]"
                            : row.tone === "planned"
                              ? isDark ? "bg-[#8F857B]" : "bg-[#5D544C]"
                              : "bg-[#D4450E]"
                        }`}
                        style={{ width: `${row.progressPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 7 / COMMON QUESTIONS — hairline FAQ accordion */}
          <section className="mx-auto w-full max-w-[760px] px-4 md:px-6 pt-12 md:pt-16 lg:pt-[88px] pb-4 md:pb-6 lg:pb-8">
            <h2 className="text-center text-[22px] md:text-[26px] lg:text-[40px] font-extrabold tracking-[-0.03em] mb-7 md:mb-9">
              Common questions
            </h2>

            <div className={`border-t ${hairline}`}>
              {FAQ_ITEMS.map((item, i) => {
                const isOpen = openFaq === i;
                return (
                  <div key={item.q} className={`border-b ${hairline}`}>
                    <Button
                      variant="ghost"
                      size="medium"
                      aria-expanded={isOpen}
                      aria-controls={`home-faq-panel-${i}`}
                      onClick={() => setOpenFaq(isOpen ? null : i)}
                      className={cx(
                        "w-full !h-auto !justify-between !whitespace-normal !rounded-sm !px-0 !py-5 md:!py-6 !bg-transparent hover:!bg-transparent active:!bg-transparent !shadow-none text-left text-[14px] md:text-[15.5px] font-semibold focus-visible:ring-[#FF6B35] [&>span]:w-full [&>span]:shrink [&>span]:justify-between [&>span]:gap-4 [&>span]:px-0 [&>span]:whitespace-normal [&>span]:text-left",
                        isDark
                          ? "!text-[#FAF8F5] hover:!text-[#FAF8F5] active:!text-[#FAF8F5]"
                          : "!text-[#12100E] hover:!text-[#12100E] active:!text-[#12100E]"
                      )}
                    >
                      <span>{item.q}</span>
                      <motion.span
                        aria-hidden="true"
                        animate={{ rotate: isOpen ? 45 : 0 }}
                        transition={{ duration: reduce ? 0 : 0.24, ease: EASE }}
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center ${coralText}`}
                      >
                        <Plus size={18} strokeWidth={2.2} />
                      </motion.span>
                    </Button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          id={`home-faq-panel-${i}`}
                          role="region"
                          initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                          animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                          exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                          transition={{ duration: reduce ? 0 : 0.24, ease: EASE }}
                          className="overflow-hidden"
                        >
                          <p className={`pb-5 pr-8 text-[13px] md:text-[14px] leading-[1.6] ${muted}`}>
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

          {/* 8 / FINAL AA CORAL CTA — static silky cosine-faded background */}
          <V2CtaBand
            isDark={isDark}
            title="Start organizing your work today"
            ctaLabel="Open free workspace"
            ctaTo="/register"
          />
        </main>

        <Footer />
      </div>
    </MotionConfig>
  );
}
