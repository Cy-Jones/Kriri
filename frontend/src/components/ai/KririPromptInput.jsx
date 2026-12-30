import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plus, ArrowUp, Paperclip, AtSign, PenLine, Eye, ChevronDown, Check } from "lucide-react";
import { useOrganization } from "@clerk/react";
import { RiTerminalLine } from "@remixicon/react";
import TokenField, {
  attachTriggerIcons,
  useWorkspaceTokenSources,
} from "../ui/TokenField";
import { ActionMenu, ActionMenuItem } from "../ActionMenu";
import { cx } from "@/utils/cx";
import {
  AGENT_SLASH_COMMANDS,
  buildMentionSuggestions,
  hasNonEmptyTokenContent,
  stripTokenMarkup,
} from "../../lib/tokenInputs";
import { useWorkspaceRole } from "../../hooks/useWorkspaceRole";

const VoiceDictationButton = lazy(() => import("./VoiceDictationButton"));
const VoiceLanguageMenu = lazy(() => import("./VoiceLanguageMenu"));

const VOICE_PACK_KEY = "kriri-voice-pack";
const VOICE_LANG_KEY = "kriri-voice-lang";
const VOICE_AUTODETECT_KEY = "kriri-voice-autodetect";

function readVoicePrefs() {
  if (typeof window === "undefined") {
    return { pack: "en-ru-uk.tzf.gz", lang: "en", autoDetect: false };
  }
  try {
    return {
      pack: localStorage.getItem(VOICE_PACK_KEY) || "en-ru-uk.tzf.gz",
      lang: localStorage.getItem(VOICE_LANG_KEY) || "en",
      autoDetect: localStorage.getItem(VOICE_AUTODETECT_KEY) === "true",
    };
  } catch {
    return { pack: "en-ru-uk.tzf.gz", lang: "en", autoDetect: false };
  }
}

export default function KririPromptInput({
  value = "",
  onChange,
  onSubmit,
  loading = false,
  placeholder,
  variant = "default", // 'default' (main page) | 'compact' (modal)
  onAttachFile,
  onMention,
  accessMode = "read_write", // 'read_write' | 'read_only'
  onAccessModeChange,
  disableWriteMode = false,
  projects: propProjects = null,
  tasks: propTasks = null,
  members: propMembers = null,
  autoFocus = false,
}) {
  const isCompact = variant === "compact";
  const { organization } = useOrganization();
  const { canViewTeam, canUseAIWrite } = useWorkspaceRole();

  const effectiveCanWrite =
    canUseAIWrite && !disableWriteMode && accessMode === "read_write";
  const displayPlaceholder =
    placeholder ||
    (isCompact
      ? "Ask Kriri — @ mention, / command"
      : "Ask Kriri — @ to mention, / for commands");

  // Compute displayed text length (excluding [@label](type:value) serialization overhead)
  const isMultiline = Boolean(
    value &&
      (value.includes("\n") ||
        stripTokenMarkup(value).length > (isCompact ? 34 : 52)),
  );

  const tokenFieldRef = useRef(null);
  const fileInputRef = useRef(null);
  const voiceControlRef = useRef(null);
  const [voicePrefs, setVoicePrefs] = useState(readVoicePrefs);
  const [voicePickerOpen, setVoicePickerOpen] = useState(false);

  useEffect(() => {
    const sync = () => setVoicePrefs(readVoicePrefs());
    window.addEventListener("kriri-voice-prefs-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("kriri-voice-prefs-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const handleVoiceLanguageChange = useCallback((pack, lang) => {
    try {
      localStorage.setItem(VOICE_PACK_KEY, pack);
      localStorage.setItem(VOICE_LANG_KEY, lang);
    } catch {}
    setVoicePrefs((prev) => ({ ...prev, pack, lang }));
    window.dispatchEvent(new CustomEvent("kriri-voice-prefs-changed"));
  }, []);

  const handleVoiceAutoDetectChange = useCallback((enabled) => {
    try {
      localStorage.setItem(VOICE_AUTODETECT_KEY, String(Boolean(enabled)));
    } catch {}
    setVoicePrefs((prev) => ({ ...prev, autoDetect: Boolean(enabled) }));
    window.dispatchEvent(new CustomEvent("kriri-voice-prefs-changed"));
  }, []);

  const { members, projects, tasks } = useWorkspaceTokenSources({
    organizationId: organization?.id,
    canViewTeam,
    initialMembers: propMembers,
    initialProjects: propProjects,
    initialTasks: propTasks,
    lazy: false,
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

  const slashItems = useMemo(
    () =>
      AGENT_SLASH_COMMANDS.filter((cmd) => !cmd.requiresWrite || effectiveCanWrite).map(
        (cmd) => ({
          id: cmd.id,
          label: cmd.label,
          description: cmd.description,
          icon: RiTerminalLine,
          keywords: cmd.keywords,
        }),
      ),
    [effectiveCanWrite],
  );

  const triggers = useMemo(
    () => [
      {
        char: "@",
        type: "mention",
        title: "Projects, issues & teammates",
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
        type: "command",
        title: "Agent commands",
        boundary: "start",
        tone: "accent",
        items: slashItems,
      },
    ],
    [mentionItems, slashItems],
  );

  const canSubmit = hasNonEmptyTokenContent(value) && !loading;

  const handleSubmit = (submittedText) => {
    const target = typeof submittedText === "string" ? submittedText : value;
    if (!hasNonEmptyTokenContent(target) || loading) return;
    voiceControlRef.current?.stopAndRelease?.();
    onSubmit?.(target);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onAttachFile?.(file);
      tokenFieldRef.current?.focus();
    }
    e.target.value = "";
  };

  const handleMentionClick = () => {
    const opened = tokenFieldRef.current?.openTrigger("@");
    if (!opened) {
      onMention?.();
      tokenFieldRef.current?.focus();
    }
  };

  const renderAccessModeDropdown = () => (
    <ActionMenu
      side="top"
      align="end"
      sideOffset={8}
      className="min-w-[220px]"
      trigger={
        <button
          type="button"
          className={cx(
            "inline-flex items-center gap-1.5 rounded-full font-medium transition-colors duration-150 cursor-pointer select-none shrink-0 border outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-button-default",
            isCompact ? "h-6 px-2.5 text-[11px]" : "h-7 px-3 text-[12px]",
            accessMode === "read_write"
              ? "bg-background-secondary-default hover:bg-background-secondary-hover border-border-button-default text-text-secondary hover:text-text-primary"
              : "bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/25 text-amber-700 dark:text-amber-300",
          )}
          title="Change AI access permissions"
          aria-label="Change AI access permissions"
        >
          {accessMode === "read_write" ? (
            <PenLine
              size={isCompact ? 11 : 12}
              className="text-foreground-icon-secondary shrink-0"
            />
          ) : (
            <Eye
              size={isCompact ? 11 : 12}
              className="text-amber-500 shrink-0"
            />
          )}
          <span className="whitespace-nowrap">
            {disableWriteMode
              ? "Read only (Viewer)"
              : accessMode === "read_write"
                ? "Read & write"
                : "Read only"}
          </span>
          <ChevronDown size={11} className="opacity-60 shrink-0" />
        </button>
      }
    >
      <div className="px-2.5 py-1.5 text-[10.5px] font-semibold tracking-wider uppercase text-text-tertiary">
        Access mode
      </div>

      {!disableWriteMode ? (
        <ActionMenuItem
          onClick={() => onAccessModeChange?.("read_write")}
          className={cx(
            "justify-between gap-3",
            accessMode === "read_write" && "bg-dropdown-item-hover-background font-semibold",
          )}
        >
          <span className="flex items-center gap-2 min-w-0">
            <PenLine size={14} strokeWidth={1.85} className="text-foreground-icon-secondary shrink-0" />
            <span className="whitespace-nowrap">Read &amp; write</span>
          </span>
          {accessMode === "read_write" && (
            <Check size={14} strokeWidth={2.25} className="text-text-primary shrink-0" />
          )}
        </ActionMenuItem>
      ) : (
        <div className="px-2.5 py-2 rounded-lg text-[11.5px] text-text-tertiary bg-background-secondary-default/50 cursor-not-allowed">
          Read &amp; write is restricted for Viewers
        </div>
      )}

      <ActionMenuItem
        onClick={() => onAccessModeChange?.("read_only")}
        className={cx(
          "justify-between gap-3",
          accessMode === "read_only" && "bg-dropdown-item-hover-background font-semibold",
        )}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Eye size={14} strokeWidth={1.85} className="text-amber-500 shrink-0" />
          <span className="whitespace-nowrap">Read only</span>
        </span>
        {accessMode === "read_only" && (
          <Check size={14} strokeWidth={2.25} className="text-text-primary shrink-0" />
        )}
      </ActionMenuItem>
    </ActionMenu>
  );

  return (
    <div
      className={cx(
        "w-full bg-background-inner-default border border-border-button-default focus-within:border-text-tertiary/40 transition-colors select-none shadow-card",
        isCompact ? "rounded-[22px]" : "rounded-[26px]",
        isMultiline
          ? isCompact
            ? "p-2.5 sm:p-3 grid grid-cols-[auto_1fr] items-center gap-y-2.5"
            : "p-3 sm:p-3.5 grid grid-cols-[auto_1fr] items-center gap-y-3"
          : isCompact
            ? "px-3 py-2 grid grid-cols-[auto_1fr_auto] items-center gap-x-2"
            : "p-3 sm:px-4 sm:py-3 grid grid-cols-[auto_1fr] gap-y-2.5 sm:grid-cols-[auto_1fr_auto] items-center sm:gap-x-3 sm:gap-y-0",
      )}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Left + Button with BoardUI ActionMenu */}
      <div
        className={cx(
          "relative shrink-0",
          isMultiline
            ? "order-2 row-start-2 justify-self-start"
            : isCompact
              ? "order-1"
              : "order-2 row-start-2 justify-self-start sm:order-1 sm:row-start-1",
        )}
      >
        <ActionMenu
          side="top"
          align="start"
          sideOffset={10}
          className="w-[276px] max-w-[calc(100vw-32px)]"
          onOpenChange={(open) => {
            if (!open) setVoicePickerOpen(false);
          }}
          trigger={
            <button
              type="button"
              className={cx(
                "rounded-full flex items-center justify-center text-foreground-icon-secondary hover:text-text-primary hover:bg-background-secondary-hover transition-colors cursor-pointer shrink-0 outline-none focus:outline-none focus-visible:outline-none",
                isCompact ? "size-7" : "size-8",
              )}
              title="Attach & options"
              aria-label="Attach and options"
            >
              <Plus size={isCompact ? 16 : 18} strokeWidth={2} />
            </button>
          }
        >
          {!voicePickerOpen && (
            <>
              <ActionMenuItem
                onClick={() => {
                  fileInputRef.current?.click();
                }}
                className="gap-2.5"
              >
                <Paperclip
                  size={14}
                  strokeWidth={1.85}
                  className="text-foreground-icon-secondary shrink-0"
                />
                <span className="whitespace-nowrap">Attach file or document</span>
              </ActionMenuItem>

              <ActionMenuItem onClick={handleMentionClick} className="gap-2.5">
                <AtSign
                  size={14}
                  strokeWidth={1.85}
                  className="text-foreground-icon-secondary shrink-0"
                />
                <span className="whitespace-nowrap">Mention project, issue, or member</span>
              </ActionMenuItem>
            </>
          )}

          <Suspense fallback={null}>
            <VoiceLanguageMenu
              voicePack={voicePrefs.pack}
              voiceLang={voicePrefs.lang}
              autoDetect={voicePrefs.autoDetect}
              isPickerOpen={voicePickerOpen}
              onPickerOpenChange={setVoicePickerOpen}
              onLanguageChange={handleVoiceLanguageChange}
              onAutoDetectChange={handleVoiceAutoDetectChange}
            />
          </Suspense>
        </ActionMenu>
      </div>

      {/* BoardUI TokenInput Prompt Field */}
      <div
        className={cx(
          "min-w-0",
          isMultiline
            ? "order-1 col-span-full row-start-1 w-full px-1.5 pt-0.5"
            : isCompact
              ? "order-2 w-full"
              : "order-1 col-span-full row-start-1 w-full px-1 sm:order-2 sm:col-span-1 sm:px-0",
        )}
      >
        <TokenField
          ref={tokenFieldRef}
          value={value}
          onChange={onChange}
          onSubmit={handleSubmit}
          submitShortcut="enter"
          multiline
          triggers={triggers}
          placeholder={displayPlaceholder}
          ariaLabel={displayPlaceholder}
          autoFocus={autoFocus}
          menuClassName="w-80 sm:w-96"
          className={cx(
            "w-full bg-transparent text-text-primary custom-scrollbar leading-relaxed",
            isMultiline
              ? isCompact
                ? "min-h-[44px] max-h-[160px] text-[16px] sm:text-[13.5px]"
                : "min-h-[52px] max-h-[200px] text-[16px] sm:text-[15px]"
              : isCompact
                ? "min-h-[22px] max-h-[160px] py-0.5 text-[16px] sm:text-[13.5px]"
                : "min-h-[24px] max-h-[200px] py-0.5 text-[16px] sm:text-[15px]",
          )}
        />
      </div>

      {/* Right Controls: Access Mode (BoardUI ActionMenu) + Send */}
      <div
        className={cx(
          "flex items-center shrink-0",
          isCompact ? "gap-1.5" : "gap-1.5 sm:gap-2",
          isMultiline
            ? "order-3 col-start-2 row-start-2 justify-self-end"
            : isCompact
              ? "order-3"
              : "order-3 col-start-2 row-start-2 justify-self-end sm:col-start-auto sm:row-start-1",
        )}
      >
        {renderAccessModeDropdown()}

        <Suspense fallback={null}>
          <VoiceDictationButton
            value={value}
            onChange={onChange}
            compact={isCompact}
            disabled={loading}
            voicePack={voicePrefs.pack}
            voiceLang={voicePrefs.lang}
            autoDetect={voicePrefs.autoDetect}
            onLanguageChange={handleVoiceLanguageChange}
            controlRef={voiceControlRef}
          />
        </Suspense>

        <button
          type="button"
          onClick={() => handleSubmit()}
          disabled={!canSubmit}
          aria-label="Send message"
          className={cx(
            "rounded-full bg-text-primary text-background-full flex items-center justify-center hover:opacity-90 disabled:opacity-30 transition-opacity cursor-pointer shadow-xs shrink-0 outline-none focus:outline-none focus-visible:outline-none",
            isCompact ? "size-7" : "size-8 sm:size-9",
          )}
          title="Send message"
        >
          <ArrowUp size={isCompact ? 14 : 16} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}
