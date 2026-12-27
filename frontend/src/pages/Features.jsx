import { motion, useReducedMotion } from "motion/react";
import { cx } from "@/utils/cx";
import { useTheme } from "@/contexts/ThemeContext";
import { LottieCard } from "@/components/landing/LottieCard";
import {
  V2ButtonLink,
  V2CtaBand,
  V2_EASE,
  v2FeatheredBand,
  v2HeroGlow,
} from "@/components/landing/v2Ui";

const INDEX_ITEMS = [
  {
    title: "Specs & File Attachments",
    body: "Attach PDF and Markdown specs directly to projects and milestones so context stays beside the work.",
  },
  {
    title: "Issue Dependencies",
    body: "Link what blocks what across tasks and surface downstream delays before a deadline slips.",
  },
  {
    title: "Time Tracking & Estimates",
    body: "Log actual hours against estimates inside every issue drawer for clear sprint pacing.",
  },
  {
    title: "Live Sync & Presence",
    body: "Every column move, edit, and comment updates immediately with active teammate indicators.",
  },
  {
    title: "Keyboard-First Navigation",
    body: "Jump anywhere with Cmd+K, move through lists with J/K, and rebind defaults for your setup.",
  },
  {
    title: "Weekly Project Updates",
    body: "Post structured status updates right inside each project to keep stakeholders aligned asynchronously.",
  },
];

const SPRINT_STEPS = [
  {
    num: "01",
    stage: "Capture",
    title: "Turn ideas into ready issues",
    body: "Press C to log an issue in seconds or let the Assistant break a rough note into scoped tasks with owners and priorities.",
    chips: ["Draft with AI", "Assign owner"],
  },
  {
    num: "02",
    stage: "Plan & unblock",
    title: "Map blockers before work starts",
    body: "Attach specs, link blocking issues, set milestone target dates, and switch seamlessly across List, Board, and Timeline.",
    chips: ["Specs attached", "Blockers linked"],
  },
  {
    num: "03",
    stage: "Ship & align",
    title: "Keep everyone in sync live",
    body: "Board moves, @mentions, and milestone hits flow straight into Activity Inbox — paired with weekly updates and Analytics.",
    chips: ["Inbox alert", "Weekly update"],
  },
];

function AiAssistantFallback({ isDark }) {
  const elev = isDark ? "bg-[#1B1815] border-[#2A2521]" : "bg-white border-[#EAE4DC]";
  const subtle = isDark ? "bg-[#141210]" : "bg-[#F6F2EC]";
  const hair = isDark ? "border-[#2A2521]" : "border-[#EAE4DC]";
  const div = isDark ? "divide-[#26211D]" : "divide-[#F0E9E1]";
  const coralBg = isDark ? "bg-[#261710]" : "bg-[#FFF1EA]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const faint = isDark ? "text-[#9E958B]" : "text-[#665D54]";

  return (
    <div
      className={cx("flex h-full w-full flex-col justify-between overflow-hidden rounded-[12px] border", elev)}
      style={{ aspectRatio: "1998 / 618" }}
    >
      <div className={cx("flex items-center gap-2 border-b px-3 py-2", hair)}>
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#FF6B35]" aria-hidden="true" />
        <span className="flex-1 truncate text-[11px] sm:text-[12px] font-medium">
          Break down Q1 mobile launch into issues
        </span>
        <span className="rounded-full bg-[#D4450E] px-2.5 py-0.5 text-[10px] font-semibold text-white shrink-0">
          Generate
        </span>
      </div>
      <div className={cx("flex-1 divide-y text-[10.5px] sm:text-[11.5px]", div)}>
        {[
          { id: "KRI-21", title: "Audit responsive breakpoints", pri: "High", active: true },
          { id: "KRI-22", title: "Verify keyboard nav & focus rings", pri: "High" },
          { id: "KRI-23", title: "Draft launch changelog notes", pri: "Medium" },
        ].map((r) => (
          <div key={r.id} className={cx("flex items-center gap-2 px-3 py-1.5", r.active && coralBg)}>
            <span className={cx("hidden sm:inline font-mono text-[10px] font-semibold", r.active ? coralText : faint)}>
              {r.id}
            </span>
            <span className={cx("flex-1 truncate", r.active ? "font-semibold" : "font-medium")}>{r.title}</span>
            <span className={cx("text-[10px] font-semibold shrink-0", r.pri === "High" ? coralText : faint)}>
              {r.pri}
            </span>
          </div>
        ))}
      </div>
      <div className={cx("flex items-center gap-1.5 px-3 py-1.5 text-[9.5px] font-semibold", subtle)}>
        <span className={cx("rounded-full border px-2 py-0.5", elev)}>Add 3 issues</span>
        <span className={cx("rounded-full border px-2 py-0.5", elev, muted)}>Summarize status</span>
      </div>
    </div>
  );
}

function WorkspacesFallback({ isDark }) {
  const elev = isDark ? "bg-[#1B1815] border-[#2A2521]" : "bg-white border-[#EAE4DC]";
  const subtle = isDark ? "bg-[#141210]" : "bg-[#F6F2EC]";
  const hair = isDark ? "border-[#2A2521]" : "border-[#EAE4DC]";
  const coralBg = isDark ? "bg-[#261710]" : "bg-[#FFF1EA]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const faint = isDark ? "text-[#9E958B]" : "text-[#665D54]";

  return (
    <div
      className={cx("flex h-full w-full flex-col justify-between rounded-[12px] border p-3", elev)}
      style={{ aspectRatio: "1398 / 702" }}
    >
      <div className="flex items-center gap-1.5 text-[9.5px] font-semibold">
        <span className={cx("rounded-full px-2.5 py-0.5", isDark ? "bg-[#FAF8F5] text-[#0C0B0A]" : "bg-[#12100E] text-white")}>
          Engineering
        </span>
        <span className={cx("rounded-full px-2.5 py-0.5", subtle, muted)}>Product</span>
        <span className={cx("rounded-full px-2.5 py-0.5", subtle, muted)}>Design</span>
      </div>
      <div className="flex flex-col gap-1.5 my-1.5">
        {[
          { init: "ML", name: "Maya Lin", perm: "Full access", role: "Owner", owner: true },
          { init: "AR", name: "Alex Rivera", perm: "Projects & roles", role: "Admin" },
          { init: "SP", name: "Sam Park", perm: "Create & edit", role: "Member" },
        ].map((m) => (
          <div key={m.name} className={cx("flex items-center gap-2 rounded-lg px-2 py-1.5", subtle)}>
            <span className={cx("inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[8.5px] font-bold", coralBg, coralText)}>
              {m.init}
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[10.5px] font-semibold">{m.name}</p>
              <p className={cx("truncate text-[9px]", faint)}>{m.perm}</p>
            </div>
            <span
              className={cx(
                "rounded-full px-2 py-0.5 text-[9px] font-semibold shrink-0",
                m.owner ? cx(coralBg, coralText) : cx("border", elev, muted)
              )}
            >
              {m.role}
            </span>
          </div>
        ))}
      </div>
      <div className={cx("flex items-center gap-1.5 border-t pt-1.5 text-[10px]", hair, muted)}>
        <span className={cx("h-1.5 w-1.5 rounded-full", isDark ? "bg-[#4ADE80]" : "bg-[#0E7A45]")} aria-hidden="true" />
        <span>Scoped permissions per workspace</span>
      </div>
    </div>
  );
}

function InboxFallback({ isDark }) {
  const elev = isDark ? "bg-[#1B1815] border-[#2A2521]" : "bg-white border-[#EAE4DC]";
  const subtle = isDark ? "bg-[#141210]" : "bg-[#F6F2EC]";
  const div = isDark ? "divide-[#26211D]" : "divide-[#F0E9E1]";
  const coralBg = isDark ? "bg-[#261710]" : "bg-[#FFF1EA]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const faint = isDark ? "text-[#9E958B]" : "text-[#665D54]";

  return (
    <div
      className={cx("flex h-full w-full flex-col justify-between rounded-[16px] border p-4", elev)}
      style={{ aspectRatio: "1920 / 732" }}
    >
      <div className="flex items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold">
          <span className={cx("rounded-full px-2.5 py-0.5", isDark ? "bg-[#FAF8F5] text-[#0C0B0A]" : "bg-[#12100E] text-white")}>
            Unread · 3
          </span>
          <span className={cx("rounded-full px-2.5 py-0.5", subtle, muted)}>@mentions</span>
          <span className={cx("hidden sm:inline rounded-full px-2.5 py-0.5", subtle, muted)}>All</span>
        </div>
        <span className={cx("hidden sm:inline text-[10.5px] font-semibold", coralText)}>Mark all read</span>
      </div>
      <div className={cx("divide-y", div)}>
        {[
          { init: "ML", title: "Maya assigned KRI-14 to you", sub: "Mobile Launch · 2m ago", unread: true },
          { init: "AR", title: "Alex @mentioned you in KRI-08", sub: "“Hook is merged — ready to review” · 18m", unread: true },
          { init: "SP", title: "Milestone Beta Release hit 100%", sub: "Core App · 1h ago", unread: false },
        ].map((item) => (
          <div key={item.title} className="flex items-center gap-2.5 py-2">
            <span className={cx("inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-bold", coralBg, coralText)}>
              {item.init}
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className={cx("truncate text-[11.5px]", item.unread ? "font-semibold" : "font-medium")}>{item.title}</p>
              <p className={cx("truncate text-[10px]", faint)}>{item.sub}</p>
            </div>
            {item.unread && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF6B35]" aria-hidden="true" />}
          </div>
        ))}
      </div>
    </div>
  );
}

function SearchFallback({ isDark }) {
  const elev = isDark ? "bg-[#1B1815] border-[#2A2521]" : "bg-white border-[#EAE4DC]";
  const subtle = isDark ? "bg-[#141210]" : "bg-[#F6F2EC]";
  const hair = isDark ? "border-[#2A2521]" : "border-[#EAE4DC]";
  const div = isDark ? "divide-[#26211D]" : "divide-[#F0E9E1]";
  const coralBg = isDark ? "bg-[#261710]" : "bg-[#FFF1EA]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const faint = isDark ? "text-[#9E958B]" : "text-[#665D54]";

  return (
    <div
      className={cx("flex h-full w-full flex-col justify-between rounded-[16px] border p-4", elev)}
      style={{ aspectRatio: "1920 / 819" }}
    >
      <div className={cx("flex items-center justify-between gap-2 rounded-[10px] border px-2.5 py-1.5", subtle, hair)}>
        <span className="truncate text-[10.5px] sm:text-[11px] font-medium">
          status:in-review priority:urgent owner:maya
        </span>
        <span className={cx("rounded-full border px-2 py-0.5 text-[9.5px] font-semibold shrink-0", elev, muted)}>
          Cmd+K
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 py-2 text-[9.5px] font-semibold">
        <span className={cx("rounded-full border border-[#FF6B35] px-2.5 py-0.5", coralBg, coralText)}>
          Priority: Urgent
        </span>
        <span className={cx("rounded-full border px-2.5 py-0.5", subtle, hair)}>Status: In review</span>
        <span className={cx("hidden sm:inline rounded-full border px-2.5 py-0.5", subtle, hair, muted)}>
          Due: This week
        </span>
      </div>
      <div className={cx("divide-y text-[11px]", div)}>
        {[
          { id: "KRI-08", title: "Sync list & board task drawer", pri: "Urgent" },
          { id: "KRI-14", title: "Refine mobile header spacing", pri: "High" },
          { id: "KRI-19", title: "Audit workspace permissions", pri: "High" },
        ].map((m) => (
          <div key={m.id} className="flex items-center gap-2 py-1.5">
            <span className={cx("hidden sm:inline font-mono text-[10px] font-semibold", faint)}>{m.id}</span>
            <span className="flex-1 truncate font-medium">{m.title}</span>
            <span className={cx("text-[10px] font-semibold shrink-0", m.pri === "Urgent" ? coralText : muted)}>
              {m.pri}
            </span>
          </div>
        ))}
      </div>
      <div className={cx("flex items-center justify-between border-t pt-2 text-[10px]", hair)}>
        <span className={faint}>3 matches · Live filtered</span>
        <span className={cx("rounded-full px-2.5 py-0.5 font-semibold", isDark ? "bg-[#FAF8F5] text-[#0C0B0A]" : "bg-[#12100E] text-white")}>
          Bulk select
        </span>
      </div>
    </div>
  );
}

export default function Features() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const reduce = useReducedMotion();

  const surface = isDark
    ? "bg-[#141210] border-[#2A2521]"
    : "bg-[#FAF8F5] border-[#EAE4DC]";
  const elev = isDark
    ? "bg-[#1B1815] border-[#2A2521]"
    : "bg-white border-[#EAE4DC]";
  const subtle = isDark ? "bg-[#141210]" : "bg-[#F6F2EC]";
  const hairline = isDark ? "border-[#2A2521]" : "border-[#EAE4DC]";
  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  const coralBg = isDark ? "bg-[#261710]" : "bg-[#FFF1EA]";

  return (
    <div className="w-full">
      {/* 1 / Hero — static headline for fast LCP, no eyebrow */}
      <section
        className="w-full pt-10 md:pt-14 lg:pt-20 pb-8 md:pb-10 lg:pb-14 px-4 md:px-6 lg:px-[112px] text-center"
        style={v2HeroGlow(isDark, isDark ? 0.16 : 0.13)}
      >
        <div className="mx-auto max-w-[780px]">
          <h1 className="text-[28px] sm:text-[34px] lg:text-[56px] font-extrabold leading-[1.08] tracking-[-0.035em] text-balance">
            Everything inside
            <br className="hidden sm:block" /> the Kriri workbench.
          </h1>
          <p className={cx("mx-auto mt-3.5 max-w-[580px] text-[13px] md:text-[14.5px] lg:text-[16px] leading-[1.6] text-pretty", muted)}>
            AI assistance, role-based workspaces, activity inbox, and advanced search — engineered as one calm workbench.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <V2ButtonLink to="/register" tone="primary" isDark={isDark} className="h-10 lg:h-[42px] text-[13.5px] font-semibold">
              Start free
            </V2ButtonLink>
            <V2ButtonLink to="/pricing" tone="outline" isDark={isDark} className="h-10 lg:h-[42px] text-[13.5px] font-semibold">
              View pricing
            </V2ButtonLink>
          </div>
        </div>
      </section>

      {/* 2 / Workbench Bento (716px + 516px proportions on desktop) */}
      <section className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] pb-10 md:pb-12 lg:pb-16">
        <div className="grid grid-cols-1 md:grid-cols-[1.38fr_1fr] gap-4">
          {/* Card A: AI Project Assistant */}
          <div className={cx("rounded-[18px] border p-4 md:p-5 lg:p-6 flex flex-col justify-between gap-5", surface)}>
            <LottieCard
              lightSrc="/animations/ai-assistant.json"
              darkSrc="/animations/ai-assistant-dark.json"
              aspectRatio="1998 / 618"
              loop={true}
              restingFrame={220}
              label="AI Project Assistant breaking down a launch note into structured issues with priorities and owners"
              className="rounded-[12px]"
              fallback={<AiAssistantFallback isDark={isDark} />}
            />
            <div>
              <h2 className="text-[16px] lg:text-[18px] font-bold tracking-[-0.02em]">
                AI Project Assistant
              </h2>
              <p className={cx("mt-1.5 text-[12px] md:text-[12.5px] lg:text-[13.5px] leading-[1.55]", muted)}>
                Turn rough notes into structured issues, filter tasks in plain English, and summarize project status before your next check-in.
              </p>
            </div>
          </div>

          {/* Card B: Workspaces & Access Control */}
          <div className={cx("rounded-[18px] border p-4 md:p-5 lg:p-6 flex flex-col justify-between gap-5", surface)}>
            <LottieCard
              lightSrc="/animations/workspaces-rbac.json"
              darkSrc="/animations/workspaces-rbac-dark.json"
              aspectRatio="1398 / 702"
              loop={true}
              restingFrame={200}
              label="Workspace switcher showing Engineering, Product, and Design teams with scoped Owner, Admin, and Member roles"
              className="rounded-[12px]"
              fallback={<WorkspacesFallback isDark={isDark} />}
            />
            <div>
              <h2 className="text-[16px] lg:text-[18px] font-bold tracking-[-0.02em]">
                Workspaces &amp; Access Control
              </h2>
              <p className={cx("mt-1.5 text-[12px] md:text-[12.5px] lg:text-[13.5px] leading-[1.55]", muted)}>
                Separate teams into dedicated workspaces with Owner, Admin, Member, Viewer, and Guest permissions built in.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3 / Deep-Dive Mechanics */}
      <section className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] py-8 md:py-12 lg:py-16 flex flex-col gap-10 md:gap-12 lg:gap-[72px]">
        {/* Row 1: Activity Inbox */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_53%] lg:grid-cols-[1fr_640px] items-center gap-6 md:gap-8 lg:gap-14">
          <div>
            <p className={cx("text-[10.5px] font-bold uppercase tracking-[0.1em]", coralText)}>
              Activity inbox
            </p>
            <h2 className="mt-2 text-[20px] md:text-[24px] lg:text-[34px] font-bold leading-[1.15] tracking-[-0.025em]">
              Every assignment, @mention, and blocker in one queue
            </h2>
            <p className={cx("mt-2.5 text-[12.5px] md:text-[13px] lg:text-[15px] leading-[1.6]", muted)}>
              Cut through noisy chat threads. Triage unread assignments, jump straight to @mentions, and see when blocked work clears — without checking five tabs.
            </p>
          </div>

          <LottieCard
            lightSrc="/animations/activity-inbox.json"
            darkSrc="/animations/activity-inbox-dark.json"
            aspectRatio="1920 / 732"
            loop={true}
            restingFrame={180}
            label="Activity Inbox showing unread assignments, @mentions, and completed milestones in one filtered queue"
            fallback={<InboxFallback isDark={isDark} />}
          />
        </div>

        {/* Row 2: Search & Filtering */}
        <div className="grid grid-cols-1 md:grid-cols-[53%_1fr] lg:grid-cols-[640px_1fr] items-center gap-6 md:gap-8 lg:gap-14">
          <div className="order-2 md:order-1">
            <LottieCard
              lightSrc="/animations/search-filtering.json"
              darkSrc="/animations/search-filtering-dark.json"
              aspectRatio="1920 / 819"
              loop={true}
              restingFrame={220}
              label="Structured search query filtering urgent in-review issues with bulk select toolbar"
              fallback={<SearchFallback isDark={isDark} />}
            />
          </div>

          <div className="order-1 md:order-2">
            <p className={cx("text-[10.5px] font-bold uppercase tracking-[0.1em]", coralText)}>
              Search &amp; filtering
            </p>
            <h2 className="mt-2 text-[20px] md:text-[24px] lg:text-[34px] font-bold leading-[1.15] tracking-[-0.025em]">
              Query, slice, and triage across your whole backlog
            </h2>
            <p className={cx("mt-2.5 text-[12.5px] md:text-[13px] lg:text-[15px] leading-[1.6]", muted)}>
              Combine status, priority, owner, label, and plain-text queries — then switch between List, Board, Timeline, and Analytics on the exact same live filtered set.
            </p>
          </div>
        </div>
      </section>

      {/* 4 / Capabilities Index — static, calm */}
      <section className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] py-10 md:py-12 lg:py-14">
        <h2 className="text-[20px] md:text-[24px] lg:text-[30px] font-bold tracking-[-0.025em] mb-6 md:mb-8">
          Also built into every workspace
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-6">
          {INDEX_ITEMS.map((item) => (
            <div key={item.title} className={cx("border-t pt-4", hairline)}>
              <h3 className="text-[14.5px] lg:text-[15.5px] font-bold tracking-[-0.015em]">
                {item.title}
              </h3>
              <p className={cx("mt-1.5 text-[12.5px] lg:text-[13px] leading-[1.55]", muted)}>
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5 / Sprint Workflow — feathered band + play-once staggered reveal */}
      <section className="w-full py-12 md:py-16 lg:py-20" style={v2FeatheredBand(isDark)}>
        <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-2 md:gap-6 mb-7 md:mb-8">
            <div>
              <p className={cx("text-[10.5px] font-bold uppercase tracking-[0.1em]", coralText)}>
                How a sprint moves
              </p>
              <h2 className="mt-1.5 text-[21px] md:text-[24px] lg:text-[32px] font-bold tracking-[-0.025em]">
                From rough idea to shipped
              </h2>
            </div>
            <p className={cx("text-[12.5px] md:text-[13px] max-w-[400px] leading-[1.55]", muted)}>
              Three calm stages that keep every issue, milestone, and teammate moving together.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-3.5 lg:gap-[18px]">
            {SPRINT_STEPS.map((step, i) => (
              <motion.div
                key={step.num}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{
                  duration: reduce ? 0 : 0.42,
                  delay: reduce ? 0 : i * 0.12,
                  ease: V2_EASE,
                }}
                className={cx(
                  "flex flex-col justify-between gap-3 rounded-2xl border p-4 lg:p-[22px]",
                  elev
                )}
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={cx(
                        "rounded-full px-2 py-0.5 text-[10.5px] font-bold shrink-0",
                        coralBg,
                        coralText
                      )}
                    >
                      {step.num}
                    </span>
                    <span className="text-[11.5px] font-bold shrink-0">{step.stage}</span>

                    {/* Connector track: sprint-connector SVG Lottie across mobile, tablet, and desktop */}
                    {i < 2 ? (
                      <div className="flex-1 min-w-[40px]">
                        <LottieCard
                          lightSrc="/animations/sprint-connector.json"
                          darkSrc="/animations/sprint-connector-dark.json"
                          aspectRatio="720 / 48"
                          loop={true}
                          restingFrame={120}
                          label=""
                          className="!rounded-none"
                          fallback={
                            <motion.div
                              aria-hidden="true"
                              initial={{ scaleX: reduce ? 1 : 0 }}
                              whileInView={{ scaleX: 1 }}
                              viewport={{ once: true, amount: 0.25 }}
                              transition={{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : i * 0.12 + 0.15, ease: V2_EASE }}
                              style={{ transformOrigin: "left" }}
                              className="flex items-center gap-1"
                            >
                              <span className="h-[1px] flex-1 bg-[#FF6B35]/45" />
                              <motion.span
                                initial={reduce ? { x: 0 } : { x: -4 }}
                                whileInView={{ x: 0 }}
                                viewport={{ once: true, amount: 0.25 }}
                                transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : i * 0.12 + 0.25, ease: V2_EASE }}
                                className={cx("text-[11px] leading-none", coralText)}
                              >
                                →
                              </motion.span>
                            </motion.div>
                          }
                        />
                      </div>
                    ) : (
                      <span aria-hidden="true" className={cx("h-[1px] flex-1 border-t", hairline)} />
                    )}
                  </div>

                  <h3 className="text-[15.5px] lg:text-[17.5px] font-bold leading-[1.3] tracking-[-0.015em]">
                    {step.title}
                  </h3>
                  <p className={cx("text-[12px] lg:text-[13px] leading-[1.58]", muted)}>
                    {step.body}
                  </p>
                </div>

                <div className={cx("flex flex-wrap items-center gap-1.5 border-t pt-2.5", hairline)}>
                  {step.chips.map((c) => (
                    <span
                      key={c}
                      className={cx("rounded-full px-2.5 py-0.5 text-[10px] font-medium", subtle, muted)}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 6 / Silky Cosine-Faded Coral CTA */}
      <V2CtaBand
        isDark={isDark}
        title="Ready to move faster?"
        description="Free during active preview. No credit card required."
        ctaLabel="Open free workspace"
        ctaTo="/register"
      />
    </div>
  );
}
