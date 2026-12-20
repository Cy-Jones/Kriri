import { useMemo, useRef } from "react";
import { AtSign, Send } from "lucide-react";
import { useOrganization } from "@clerk/react";
import { Button } from "@/components/base/buttons/button";
import TokenField, {
  attachTriggerIcons,
  useWorkspaceTokenSources,
} from "./TokenField";
import {
  buildMentionSuggestions,
  hasNonEmptyTokenContent,
} from "../../lib/tokenInputs";
import { useWorkspaceRole } from "../../hooks/useWorkspaceRole";

/**
 * Shared `@` mention-enabled comment composer built on BoardUI `TokenInput`.
 * Supports teammate, issue, and project references in both issue comment cards
 * and Inbox reply composers.
 */
export default function CommentTokenComposer({
  value = "",
  onChange,
  onSubmit,
  disabled = false,
  submitting = false,
  placeholder = "Leave a comment... Type @ to mention",
  variant = "card", // 'card' (TaskDetails / Modal) | 'inbox' (Inbox Reply)
  members: propMembers = null,
  projects: propProjects = null,
  tasks: propTasks = null,
  inputRef = null,
}) {
  const { organization } = useOrganization();
  const { canViewTeam } = useWorkspaceRole();
  const localRef = useRef(null);
  const resolvedRef = inputRef || localRef;

  const { members, projects, tasks, ensureLoaded } = useWorkspaceTokenSources({
    organizationId: organization?.id,
    canViewTeam,
    initialMembers: propMembers,
    initialProjects: propProjects,
    initialTasks: propTasks,
    includeMembers: true,
    includeProjects: true,
    includeTasks: true,
    lazy: true,
  });

  const mentionItems = useMemo(
    () =>
      attachTriggerIcons(
        buildMentionSuggestions({
          members,
          projects,
          tasks,
          includeMembers: true,
          includeProjects: true,
          includeTasks: true,
        }),
      ),
    [members, projects, tasks],
  );

  const triggers = useMemo(
    () => [
      {
        char: "@",
        type: "mention",
        title: "Teammates, issues & projects",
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
    ],
    [mentionItems],
  );

  const canSend = hasNonEmptyTokenContent(value) && !disabled && !submitting;

  const handleTriggerSubmit = (submittedText) => {
    const nextText = typeof submittedText === "string" ? submittedText : value;
    if (!hasNonEmptyTokenContent(nextText) || disabled || submitting) return;
    onSubmit?.(nextText);
  };

  if (variant === "inbox") {
    return (
      <div className="flex-1 min-w-0 flex items-end gap-2 rounded-xl bg-white dark:bg-[#141519] border border-black/[0.09] dark:border-white/[0.09] focus-within:border-[#5e6ad2]/60 dark:focus-within:border-[#5e6ad2]/70 focus-within:ring-2 focus-within:ring-[#5e6ad2]/15 transition-[border-color,box-shadow] shadow-xs px-3 py-2">
        <TokenField
          ref={resolvedRef}
          value={value}
          onChange={onChange}
          onSubmit={handleTriggerSubmit}
          submitShortcut="mod+enter"
          multiline
          triggers={triggers}
          placeholder={placeholder}
          ariaLabel="Reply comment"
          isDisabled={disabled}
          onActivateSources={ensureLoaded}
          menuClassName="w-80 sm:w-96"
          className="flex-1 min-h-[42px] max-h-[160px] text-[13px] leading-relaxed py-0.5 text-zinc-900 dark:text-[#e8e8e8]"
        />
        <div className="flex items-center gap-1.5 shrink-0 mb-0.5">
          <button
            type="button"
            disabled={disabled}
            onClick={() => resolvedRef.current?.openTrigger("@")}
            className="w-7 h-7 rounded-lg text-zinc-400 hover:text-zinc-700 dark:text-[#8a8f98] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer"
            title="Mention teammate, issue, or project (@)"
            aria-label="Mention teammate, issue, or project"
          >
            <AtSign size={14} />
          </button>
          <Button
            variant="primary"
            size="small"
            disabled={!canSend}
            loading={submitting}
            onClick={() => handleTriggerSubmit()}
            className="h-7 text-[12px] px-3 rounded-lg flex-shrink-0"
          >
            <Send size={12} />
            <span>Reply</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleTriggerSubmit();
      }}
      className="relative mt-2 w-full bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.08] dark:border-white/[0.08] focus-within:border-black/20 dark:focus-within:border-white/20 rounded-xl p-3 pb-10 transition-colors"
    >
      <TokenField
        ref={resolvedRef}
        value={value}
        onChange={onChange}
        onSubmit={handleTriggerSubmit}
        submitShortcut="mod+enter"
        multiline
        triggers={triggers}
        placeholder={placeholder}
        ariaLabel="Leave a comment"
        isDisabled={disabled}
        onActivateSources={ensureLoaded}
        menuClassName="w-80 sm:w-96"
        className="w-full min-h-[54px] max-h-[180px] text-[13px] leading-relaxed text-zinc-900 dark:text-white"
      />
      <div className="absolute right-2.5 bottom-2 left-3 flex items-center justify-between gap-2 pointer-events-none">
        <button
          type="button"
          disabled={disabled}
          onClick={() => resolvedRef.current?.openTrigger("@")}
          className="pointer-events-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 dark:text-[#8a8f98] dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors disabled:opacity-30 cursor-pointer"
          title="Mention teammate, issue, or project (@)"
        >
          <AtSign size={12} />
          <span>Mention</span>
        </button>
        <div className="pointer-events-auto flex items-center gap-2">
          <span className="text-[10.5px] text-zinc-400 dark:text-[#6e737d] hidden sm:inline">
            ⌘↵ to send
          </span>
          <button
            type="submit"
            disabled={!canSend}
            className="w-6 h-6 rounded-md bg-zinc-800 hover:bg-zinc-700 text-white flex items-center justify-center transition-colors disabled:opacity-30 cursor-pointer"
            title="Send comment (⌘ + Enter)"
            aria-label="Send comment"
          >
            <Send size={11} />
          </button>
        </div>
      </div>
    </form>
  );
}
