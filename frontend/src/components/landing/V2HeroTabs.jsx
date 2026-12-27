import { useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  Circle,
  CircleDot,
  FileText,
  Search,
  Sparkles,
} from "lucide-react";
import { Kbd } from "@/components/base/kbd/kbd";
import { cx } from "@/utils/cx";
import { v2SilkyTopCoralBand } from "@/components/landing/v2Ui";
import { useTheme } from "@/contexts/ThemeContext";

const TABS = ["Issues", "Board", "Milestones", "Activity", "Assistant"];
const EASE = [0.22, 1, 0.36, 1];
const TAB_SPRING = { type: "spring", stiffness: 420, damping: 34 };

const ISSUES_ROWS = [
  { id: "KRI-14", title: "Refine mobile header spacing", priority: "High", status: "In progress", owner: "ML", dot: "progress" },
  { id: "KRI-08", title: "Sync list and board task drawer", priority: "Urgent", status: "In progress", owner: "AR", dot: "progress" },
  { id: "KRI-11", title: "Polish keyboard focus ring contrast", priority: "High", status: "In review", owner: "ML", dot: "review" },
  { id: "KRI-09", title: "Attach launch-spec.pdf to milestone", priority: "Medium", status: "Todo", owner: "AR", dot: "todo" },
  { id: "KRI-02", title: "Live teammate presence indicators", priority: "Medium", status: "Done", owner: "AR", dot: "done" },
  { id: "KRI-05", title: "Workspace role permissions", priority: "Low", status: "Done", owner: "ML", dot: "done" },
];

const BOARD_COLS = [
  {
    name: "Todo",
    count: 2,
    dot: "bg-[#8F857B]",
    cards: [
      { id: "KRI-09", title: "Attach launch-spec.pdf" },
      { id: "KRI-17", title: "Polish changelog dates" },
    ],
  },
  {
    name: "In progress",
    count: 2,
    dot: "bg-[#FF6B35]",
    cards: [
      { id: "KRI-14", title: "Refine mobile header", moving: true },
      { id: "KRI-08", title: "Sync task drawer" },
    ],
  },
  {
    name: "In review",
    count: 1,
    dot: "bg-[#D97706]",
    cards: [{ id: "KRI-11", title: "Polish keyboard focus rings", dropHint: true }],
  },
  {
    name: "Done",
    count: 2,
    dot: "bg-[#0E7A45]",
    cards: [
      { id: "KRI-02", title: "Presence dots live" },
      { id: "KRI-05", title: "Workspace role permissions" },
    ],
  },
];

const MILESTONE_ROWS = [
  { title: "Design tokens locked", meta: "Oct 12, 2026 · Complete", pct: 100, status: "done" },
  { title: "Public pages ready", meta: "Nov 4, 2026 · On track", pct: 72, status: "track" },
  { title: "Production launch checks", meta: "Nov 22, 2026 · In progress", pct: 28, status: "progress" },
];

const ACTIVITY_ROWS = [
  { init: "ML", text: "Maya assigned KRI-14 to you", meta: "Public Site Launch", time: "4m", unread: true },
  { init: "AR", text: "KRI-11 moved to In review", meta: "Core Workspace", time: "28m", unread: true },
  { init: "AR", text: "Alex commented on launch-spec.pdf", meta: "Public Site Launch", time: "2h", unread: true },
  { init: "SP", text: "Milestone Design tokens locked hit 100%", meta: "Foundations", time: "Yesterday", unread: false },
];

function Avatar({ initials, online = false, isDark }) {
  return (
    <span
      className={`relative inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9.5px] font-bold ${
        isDark
          ? "bg-[#2A201B] text-[#FF8A5C] ring-1 ring-[#3D2E25]"
          : "bg-[#FFF3EC] text-[#B8390B] ring-1 ring-[#F7D6C4]"
      }`}
    >
      {initials}
      {online && (
        <span
          aria-hidden="true"
          className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#16A34A] ring-2 ${
            isDark ? "ring-[#151311]" : "ring-white"
          }`}
        />
      )}
    </span>
  );
}

function StatusIcon({ dot, isDark }) {
  if (dot === "done") return <CheckCircle2 size={14} className={isDark ? "text-[#4ADE80]" : "text-[#0E7A45]"} aria-hidden="true" />;
  if (dot === "review") return <CircleDot size={14} className={isDark ? "text-[#FBBF24]" : "text-[#B45309]"} aria-hidden="true" />;
  if (dot === "progress") return <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#FF6B35]" aria-hidden="true" />;
  return <Circle size={14} className={isDark ? "text-[#7D746B]" : "text-[#9A9086]"} aria-hidden="true" />;
}

export function V2HeroTabs() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const reduce = useReducedMotion();
  const tablistId = useId();
  const [active, setActive] = useState("Issues");

  const surface = isDark
    ? "bg-[#151311] border-[#2A2521] text-[#FAF8F5]"
    : "bg-white border-[#EAE2DA] text-[#12100E]";
  const hairline = isDark ? "border-[#2A2521]" : "border-[#EFE8E0]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#6C635B]";
  const subtleBg = isDark ? "bg-[#1C1916]" : "bg-[#FAF7F3]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";

  const onKeyDown = (e) => {
    const idx = TABS.indexOf(active);
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActive(TABS[(idx + 1) % TABS.length]);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActive(TABS[(idx - 1 + TABS.length) % TABS.length]);
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(TABS[0]);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(TABS[TABS.length - 1]);
    }
  };

  function renderPanel(tab) {
    if (tab === "Issues") {
      return (
        <div>
          <div className={`flex items-center justify-between gap-3 border-b px-4 md:px-6 py-3.5 ${hairline}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-[13.5px] md:text-[14.5px] font-bold truncate">Product Launch</span>
              <span className={`hidden sm:inline text-[12px] ${muted}`}>6 active issues</span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <span
                className={`hidden sm:inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11.5px] ${hairline} ${subtleBg} ${muted}`}
              >
                <Search size={12} aria-hidden="true" />
                <span>Jump</span>
                <Kbd
                  className={cx(
                    "rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                    hairline,
                    isDark ? "!bg-[#151311] !text-[#FAF8F5]" : "!bg-white !text-[#12100E]"
                  )}
                >
                  Cmd+K
                </Kbd>
              </span>
              <div className="flex -space-x-1.5">
                <Avatar initials="ML" online isDark={isDark} />
                <Avatar initials="AR" online isDark={isDark} />
              </div>
            </div>
          </div>

          <ul className={`divide-y ${isDark ? "divide-[#24201C]" : "divide-[#F1EAE2]"}`}>
            {ISSUES_ROWS.map((row) => (
              <li
                key={row.id}
                className={`flex items-center justify-between gap-3 px-4 md:px-6 py-3 text-[12.5px] md:text-[13px] transition-colors ${
                  isDark ? "hover:bg-[#1A1714]" : "hover:bg-[#FCF9F6]"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="shrink-0 w-4 flex justify-center">
                    <StatusIcon dot={row.dot} isDark={isDark} />
                  </span>
                  <span className={`hidden sm:inline shrink-0 font-mono text-[11.5px] ${muted}`}>
                    {row.id}
                  </span>
                  <span className="font-medium truncate">{row.title}</span>
                </div>
                <div className="hidden sm:flex items-center gap-4 shrink-0 text-[11.5px]">
                  <span
                    className={
                      row.priority === "Urgent"
                        ? `font-semibold ${coralText}`
                        : muted
                    }
                  >
                    {row.priority}
                  </span>
                  <span className={`w-[72px] text-right ${muted}`}>{row.status}</span>
                  <Avatar initials={row.owner} isDark={isDark} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    if (tab === "Board") {
      return (
        <div>
          <div className={`flex items-center justify-between gap-3 border-b px-4 md:px-6 py-3.5 ${hairline}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-[13.5px] md:text-[14.5px] font-bold">Sprint Board</span>
              <span className={`hidden sm:inline text-[12px] ${muted}`}>4 columns · live sync</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex -space-x-1.5">
                <Avatar initials="ML" online isDark={isDark} />
                <Avatar initials="AR" online isDark={isDark} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 md:p-5">
            {BOARD_COLS.map((col) => (
              <div
                key={col.name}
                className={`rounded-xl border p-3 ${hairline} ${subtleBg}`}
              >
                <div className="mb-2.5 flex items-center gap-2 text-[12px] font-semibold">
                  <span className={`h-2 w-2 rounded-full ${col.dot}`} aria-hidden="true" />
                  <span>{col.name}</span>
                  <span className={`text-[11px] font-medium ${muted}`}>{col.count}</span>
                </div>
                <div className="flex flex-col gap-2">
                  {col.cards.map((card) => (
                    <div
                      key={card.id}
                      className={`rounded-lg border p-2.5 text-[12px] ${
                        card.moving
                          ? isDark
                            ? "border-[#FF6B35] bg-[#221712]"
                            : "border-[#FF6B35] bg-[#FFF8F4]"
                          : isDark
                            ? "border-[#2A2521] bg-[#151311]"
                            : "border-[#EAE2DA] bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`font-mono text-[10.5px] ${muted}`}>{card.id}</span>
                        {card.moving && (
                          <span className={`text-[10px] font-semibold ${coralText}`}>Moving</span>
                        )}
                      </div>
                      <p className="font-medium leading-snug">{card.title}</p>
                      {card.dropHint && (
                        <p className={`mt-1.5 rounded border border-dashed px-2 py-1 text-[10px] ${hairline} ${muted}`}>
                          Drop KRI-14 here
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (tab === "Milestones") {
      return (
        <div>
          <div className={`flex items-center justify-between gap-3 border-b px-4 md:px-6 py-3.5 ${hairline}`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-[13.5px] md:text-[14.5px] font-bold">Project Milestones</span>
              <span className={`hidden sm:inline text-[12px] ${muted}`}>Public Site Launch</span>
            </div>
            <div className="flex -space-x-1.5">
              <Avatar initials="ML" online isDark={isDark} />
              <Avatar initials="AR" online isDark={isDark} />
            </div>
          </div>

          <div className="p-4 md:p-6 flex flex-col gap-3.5">
            {MILESTONE_ROWS.map((m) => (
              <div
                key={m.title}
                className={`rounded-xl border p-3.5 ${hairline} ${subtleBg}`}
              >
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div>
                    <p className="text-[13px] font-semibold">{m.title}</p>
                    <p className={`text-[11.5px] ${muted}`}>{m.meta}</p>
                  </div>
                  <span className={`text-[12px] font-bold ${m.pct === 100 ? (isDark ? "text-[#4ADE80]" : "text-[#0E7A45]") : coralText}`}>
                    {m.pct}%
                  </span>
                </div>
                <div className={`h-1.5 w-full rounded-full overflow-hidden ${isDark ? "bg-[#2A2521]" : "bg-[#EAE2DA]"}`}>
                  <div
                    className={`h-full rounded-full ${m.pct === 100 ? (isDark ? "bg-[#4ADE80]" : "bg-[#0E7A45]") : "bg-[#D4450E]"}`}
                    style={{ width: `${m.pct}%` }}
                  />
                </div>
              </div>
            ))}

            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { name: "launch-spec.pdf", kind: "PDF" },
                { name: "architecture.md", kind: "Markdown" },
              ].map((file) => (
                <span
                  key={file.name}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[11.5px] font-medium ${hairline} ${
                    isDark ? "bg-[#1C1916]" : "bg-[#FAF7F3]"
                  }`}
                >
                  <FileText size={13} className="text-[#FF6B35]" aria-hidden="true" />
                  <span>{file.name}</span>
                  <span className={`text-[10.5px] ${muted}`}>{file.kind}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (tab === "Activity") {
      return (
        <div>
          <div className={`flex items-center justify-between gap-3 border-b px-4 md:px-6 py-3.5 ${hairline}`}>
            <div className="flex items-center gap-2.5">
              <span className="text-[13.5px] md:text-[14.5px] font-bold">Activity Center</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                  isDark ? "bg-[#2A1C15] text-[#FF8A5C]" : "bg-[#FFF3EC] text-[#B8390B]"
                }`}
              >
                3 unread
              </span>
            </div>
            <div className="flex -space-x-1.5">
              <Avatar initials="ML" online isDark={isDark} />
              <Avatar initials="AR" online isDark={isDark} />
            </div>
          </div>

          <ul className={`divide-y ${isDark ? "divide-[#24201C]" : "divide-[#F1EAE2]"}`}>
            {ACTIVITY_ROWS.map((item) => (
              <li
                key={item.text}
                className="flex items-center justify-between gap-3 px-4 md:px-6 py-3.5 text-[12.5px] md:text-[13px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar initials={item.init} isDark={isDark} />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{item.text}</p>
                    <p className={`text-[11.5px] ${muted}`}>{item.meta}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[11.5px] ${muted}`}>{item.time}</span>
                  {item.unread && <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B35]" aria-hidden="true" />}
                </div>
              </li>
            ))}
          </ul>
        </div>
      );
    }

    // Assistant tab
    return (
      <div>
        <div className={`flex items-center justify-between gap-3 border-b px-4 md:px-6 py-3.5 ${hairline}`}>
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles size={14} className="text-[#FF6B35] shrink-0" aria-hidden="true" />
            <span className="text-[13.5px] md:text-[14.5px] font-bold truncate">Workspace Assistant</span>
            <span className={`hidden sm:inline text-[12px] ${muted}`}>Public Site Launch</span>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold shrink-0 ${
              isDark ? "bg-[#0E2417] text-[#4ADE80]" : "bg-[#EAF7F0] text-[#0E7A45]"
            }`}
          >
            On track
          </span>
        </div>

        <div className="p-4 md:p-6 flex flex-col gap-4">
          <div className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${hairline} ${subtleBg}`}>
            <span className="text-[12.5px] md:text-[13px] font-medium truncate">
              Summarize Public Site Launch before Friday’s milestone
            </span>
            <span className="rounded-full bg-[#D4450E] px-3 py-1 text-[11px] font-semibold text-white shrink-0">
              Ask
            </span>
          </div>

          <p className={`text-[12.5px] md:text-[13.5px] leading-relaxed ${muted}`}>
            Most public pages and responsive checks are complete. Two issues stay open:{" "}
            <strong className={isDark ? "text-[#FAF8F5]" : "text-[#12100E]"}>KRI-08</strong> is Urgent
            and needs review before closing the Friday milestone, and{" "}
            <strong className={isDark ? "text-[#FAF8F5]" : "text-[#12100E]"}>KRI-14</strong> covers
            final mobile header spacing.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              { id: "KRI-08", title: "Sync list and board task drawer", meta: "Urgent · In progress" },
              { id: "KRI-14", title: "Refine mobile header spacing", meta: "High · In progress" },
            ].map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border px-3.5 py-2.5 ${hairline} ${subtleBg}`}
              >
                <div className="flex items-center gap-2 text-[11.5px]">
                  <span className={`font-mono font-semibold ${coralText}`}>{item.id}</span>
                  <span className={muted}>{item.meta}</span>
                </div>
                <p className="mt-0.5 text-[12.5px] font-medium">{item.title}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {["Draft weekly update", "List overdue items", "Share summary"].map((chip) => (
              <span
                key={chip}
                className={`rounded-full border px-3 py-1 text-[11.5px] font-medium ${hairline} ${muted}`}
              >
                {chip}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Tab switcher — centered row across mobile, tablet, and desktop */}
      <div
        role="tablist"
        aria-label="Workspace preview views"
        onKeyDown={onKeyDown}
        className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-4 sm:gap-8 px-4 pt-6 md:pt-8"
      >
        {TABS.map((tab) => {
          const isActive = active === tab;
          return (
            <button
              key={tab}
              id={`${tablistId}-tab-${tab}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`${tablistId}-panel`}
              tabIndex={isActive ? 0 : -1}
              onClick={() => setActive(tab)}
              className={`relative shrink-0 pb-3 text-[12px] sm:text-[13px] md:text-[13.5px] transition-colors bg-transparent border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] rounded-sm ${
                isActive
                  ? isDark
                    ? "font-bold text-[#FAF8F5]"
                    : "font-bold text-[#12100E]"
                  : isDark
                    ? "font-medium text-[#A8A097] hover:text-[#FAF8F5]"
                    : "font-medium text-[#6C635B] hover:text-[#12100E]"
              }`}
            >
              {tab}
              {isActive && (
                <motion.span
                  layoutId="hero-tab-underline"
                  transition={reduce ? { duration: 0 } : TAB_SPRING}
                  aria-hidden="true"
                  className="absolute left-0 right-0 bottom-0 h-[2.5px] rounded-full bg-[#FF6B35]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Coral Stage Pedestal — full viewport width end-to-end, smoothly fades into canvas below */}
      <div className="relative w-full">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[84%] md:h-[88%] rounded-t-[18px]"
          style={v2SilkyTopCoralBand(isDark, 0.16, "pedestal")}
        />

        <div className="relative mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] pt-4 md:pt-7 pb-10 md:pb-14">
          <div
            className={`mx-auto w-full overflow-hidden rounded-[18px] border ${surface}`}
            style={{
              boxShadow: isDark
                ? "0 20px 50px rgba(0, 0, 0, 0.48)"
                : "0 18px 46px rgba(18, 16, 14, 0.08)",
            }}
          >
            {/* Reserved min-height prevents CLS when switching tabs */}
            <div className="min-h-[348px] md:min-h-[364px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active}
                  id={`${tablistId}-panel`}
                  role="tabpanel"
                  aria-labelledby={`${tablistId}-tab-${active}`}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.14 } }}
                  transition={{ duration: reduce ? 0 : 0.22, ease: EASE }}
                >
                  {renderPanel(active)}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default V2HeroTabs;
