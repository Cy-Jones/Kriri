import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Sparkles, ListFilter, Search, X } from "lucide-react";
import { useOrganization } from "@clerk/react";
import { RiFilter3Line } from "@remixicon/react";
import TokenField, {
  attachTriggerIcons,
  useWorkspaceTokenSources,
} from "./ui/TokenField";
import {
  buildMentionSuggestions,
  getFilterSlashCommands,
  hasNonEmptyTokenContent,
} from "../lib/tokenInputs";
import { useWorkspaceRole } from "../hooks/useWorkspaceRole";

/**
 * Trigger row for opening the dedicated AI Filter popover from inside any Filter menu.
 */
export function AiFilterMenuButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-between px-2.5 py-1.5 text-[12.5px] font-medium text-zinc-700 hover:text-zinc-900 dark:text-[#e8e8e8] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] rounded-lg w-full transition-colors cursor-pointer group"
    >
      <span className="flex items-center gap-2">
        <Sparkles
          size={14}
          className="shrink-0 text-zinc-500 dark:text-[#8a8f98] group-hover:text-zinc-900 dark:group-hover:text-white transition-colors"
        />
        <span>AI filter</span>
      </span>
    </button>
  );
}

function AdvancedFilterPanel({
  value,
  onApply,
  onClear,
  onClose,
  placeholder,
  examples,
  flyoutSide,
}) {
  const [draft, setDraft] = React.useState(value || "");

  const handleSubmit = () => {
    onApply(draft.trim());
    onClose?.();
  };

  const flyoutPosition =
    flyoutSide === "right"
      ? "top-0 left-0 md:left-[calc(100%+8px)]"
      : "top-0 right-0 md:right-[calc(100%+8px)]";
  const originClass =
    flyoutSide === "right" ? "origin-top-left" : "origin-top-right";

  return (
    <motion.div
      onClick={(e) => e.stopPropagation()}
      initial={{ opacity: 0, scale: 0.97, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.99, y: -4, transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] } }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      style={{ transformOrigin: flyoutSide === "right" ? "top left" : "top right" }}
      className={`md:absolute ${flyoutPosition} ${originClass} mt-1 md:mt-0 w-full md:w-[280px] max-w-[calc(100vw-32px)] bg-white dark:bg-[#1c1c1e] border border-black/[0.08] dark:border-white/10 rounded-xl shadow-2xl p-3 z-[60] flex flex-col gap-2.5`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] text-zinc-900 dark:text-white font-medium">
          Advanced filter
        </span>
        {value?.trim() && onClear && (
          <button
            type="button"
            onClick={() => {
              setDraft("");
              onClear();
              onClose?.();
            }}
            className="text-[11px] text-rose-500 hover:text-rose-600 font-medium cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder || "e.g. is:open priority:high"}
        autoFocus
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleSubmit();
          } else if (e.key === "Escape") {
            e.stopPropagation();
            onClose?.();
          }
        }}
        className="w-full bg-zinc-50 dark:bg-[#18191c] border border-[#3b82f6] rounded-md px-2.5 py-1.5 text-[12.5px] text-zinc-900 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-[#8a8f98] outline-none focus:ring-1 focus:ring-[#3b82f6] shadow-sm transition-shadow"
      />
      {examples.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() =>
                setDraft((prev) => (prev.trim() ? `${prev.trim()} ${ex}` : ex))
              }
              className="px-1.5 py-0.5 rounded bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.1] text-[10.5px] font-mono text-zinc-600 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>
      )}
      <div className="flex justify-end gap-2 pt-0.5">
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-1 text-[12px] text-zinc-600 dark:text-[#e8e8e8] hover:bg-black/5 dark:hover:bg-white/5 rounded-md transition-colors cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          className="px-3 py-1 text-[12px] font-medium text-white bg-[#3b82f6] hover:bg-[#3b82f6]/90 rounded-md transition-colors cursor-pointer"
        >
          Apply
        </button>
      </div>
    </motion.div>
  );
}

/**
 * Trigger row + flyout/accordion for Advanced structured filter (`key:value` syntax).
 */
export function AdvancedFilterMenuItem({
  isOpen,
  onToggleOpen,
  onHoverOpen,
  value,
  onApply,
  onClear,
  onClose,
  placeholder,
  examples = [],
  flyoutSide = "left",
}) {
  const bridgePosition =
    flyoutSide === "right" ? "top-0 -right-2" : "top-0 -left-2";

  return (
    <div className="relative" onMouseEnter={onHoverOpen}>
      {isOpen && (
        <div
          className={`hidden md:block absolute ${bridgePosition} w-2.5 h-full z-[55] pointer-events-auto`}
        />
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleOpen?.();
        }}
        className={`flex items-center justify-between px-2.5 py-1.5 text-[12.5px] font-medium rounded-lg w-full transition-colors cursor-pointer group ${
          isOpen || value?.trim()
            ? "bg-black/[0.05] dark:bg-white/[0.08] text-zinc-900 dark:text-white"
            : "text-zinc-700 hover:text-zinc-900 dark:text-[#e8e8e8] dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
        }`}
      >
        <span className="flex items-center gap-2">
          <ListFilter
            size={14}
            className="shrink-0 text-zinc-500 dark:text-[#8a8f98] group-hover:text-zinc-900 dark:group-hover:text-white transition-colors"
          />
          <span>Advanced filter</span>
        </span>
        {value?.trim() && (
          <span className="w-1.5 h-1.5 rounded-full bg-[#3b82f6] shrink-0" />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <AdvancedFilterPanel
            value={value}
            onApply={onApply}
            onClear={onClear}
            onClose={onClose}
            placeholder={placeholder}
            examples={examples}
            flyoutSide={flyoutSide}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Shared Linear-style AI natural-language filter popover.
 */
export function AiFilterPopover({
  popoverRef,
  inputRef,
  query,
  setQuery,
  placeholder,
  suggestions = [],
  onApply,
  onClose,
  align = "right",
  mode = "tasks",
  projects: propProjects = null,
  members: propMembers = null,
}) {
  const { organization } = useOrganization();
  const { canViewTeam } = useWorkspaceRole();

  const { members, projects, ensureLoaded } = useWorkspaceTokenSources({
    organizationId: organization?.id,
    canViewTeam,
    initialMembers: propMembers,
    initialProjects: propProjects,
    includeMembers: true,
    includeProjects: true,
    includeTasks: false,
    lazy: true,
  });

  const mentionItems = React.useMemo(
    () =>
      attachTriggerIcons(
        buildMentionSuggestions({
          members,
          projects,
          includeMembers: true,
          includeProjects: true,
          includeTasks: false,
        }),
      ),
    [members, projects],
  );

  const slashItems = React.useMemo(
    () =>
      getFilterSlashCommands(mode).map((cmd) => ({
        id: cmd.id,
        label: cmd.label,
        description: cmd.description,
        icon: RiFilter3Line,
        keywords: cmd.keywords,
      })),
    [mode],
  );

  const triggers = React.useMemo(
    () => [
      {
        char: "@",
        type: "mention",
        title: "Members & projects",
        spaces: 3,
        maxLength: 40,
        items: mentionItems,
        toToken: (item) => ({
          type: item.entityType || "member",
          value: String(item.entityId ?? item.id),
          label: item.label,
          data: { icon: item.icon, tone: "neutral", trigger: "@" },
        }),
      },
      {
        char: "/",
        type: "filter",
        title: "Filter presets",
        boundary: "word",
        tone: "accent",
        items: slashItems,
      },
    ],
    [mentionItems, slashItems],
  );

  const alignClass =
    align === "inbox"
      ? "right-0 md:right-auto md:left-0 origin-top-right md:origin-top-left"
      : align === "left"
        ? "left-0 origin-top-left"
        : "right-0 origin-top-right";
  const transformOrigin =
    align === "left" ? "top left" : align === "inbox" ? "top left" : "top right";
  return (
    <motion.div
      ref={popoverRef}
      onClick={(e) => e.stopPropagation()}
      initial={{ opacity: 0, scale: 0.97, y: -4 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.99, y: -4, transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] } }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      style={{ transformOrigin }}
      className={`absolute top-[calc(100%+8px)] ${alignClass} w-[285px] sm:w-[310px] max-w-[calc(100vw-24px)] bg-white dark:bg-[#1a1b1e] border border-black/[0.08] dark:border-white/10 rounded-xl shadow-2xl p-1.5 z-50 flex flex-col gap-1 text-[12.5px] text-zinc-900 dark:text-white overflow-x-hidden`}
    >
      <div className="flex items-center justify-between px-2 py-1 text-[11px] font-medium text-zinc-400 dark:text-[#8a8f98]">
        <span>AI filter</span>
        <span className="text-[10px] opacity-75">@ member/project · / preset</span>
      </div>

      <div className="relative flex items-center px-2 py-1.5 bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.08] dark:border-white/10 rounded-lg gap-1.5">
        <Sparkles
          size={14}
          className="text-zinc-400 dark:text-[#8a8f98] shrink-0"
        />
        <TokenField
          ref={inputRef}
          value={query}
          onChange={setQuery}
          onSubmit={(submittedQuery) => {
            if (hasNonEmptyTokenContent(submittedQuery)) {
              onApply(submittedQuery);
            }
          }}
          submitShortcut="enter"
          multiline={false}
          triggers={triggers}
          placeholder={placeholder || "Ask AI to filter... (@ or /)"}
          ariaLabel={placeholder || "Ask AI to filter"}
          autoFocus
          onActivateSources={ensureLoaded}
          onEscape={(e) => {
            e.stopPropagation();
            onClose();
          }}
          menuClassName="w-72 sm:w-80"
          className="text-[12px] font-medium"
        />
        {hasNonEmptyTokenContent(query) && (
          <button
            type="button"
            onClick={() => setQuery("")}
            className="text-zinc-400 hover:text-zinc-600 dark:hover:text-white p-0.5 rounded cursor-pointer shrink-0"
            aria-label="Clear filter query"
          >
            <X size={11} />
          </button>
        )}
      </div>

      {suggestions.length > 0 && (
        <div className="flex flex-col gap-0.5 pt-0.5">
          {suggestions.map((refPoint) => (
            <button
              key={refPoint.label}
              type="button"
              onClick={() => onApply(refPoint.query)}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-[12px] text-zinc-600 dark:text-[#8a8f98] hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer group"
            >
              <Search
                size={13}
                className="text-zinc-400 dark:text-[#6e737d] group-hover:text-zinc-700 dark:group-hover:text-zinc-300 shrink-0"
              />
              <span className="truncate">{refPoint.label}</span>
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
}
