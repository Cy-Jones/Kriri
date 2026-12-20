import React, { useState, useRef, useEffect, useMemo } from "react";
import { Plus, Mic, ArrowUp, Paperclip, AtSign, PenLine, Eye, ChevronDown, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useOrganization } from "@clerk/react";
import { RiTerminalLine } from "@remixicon/react";
import TokenField, {
  attachTriggerIcons,
  useWorkspaceTokenSources,
} from "../ui/TokenField";
import {
  AGENT_SLASH_COMMANDS,
  buildMentionSuggestions,
  hasNonEmptyTokenContent,
  stripTokenMarkup,
} from "../../lib/tokenInputs";
import { useWorkspaceRole } from "../../hooks/useWorkspaceRole";

export default function KririPromptInput({
  value = "",
  onChange,
  onSubmit,
  isListening = false,
  onVoiceToggle,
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

  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState(false);
  const [isAccessMenuOpen, setIsAccessMenuOpen] = useState(false);

  const tokenFieldRef = useRef(null);
  const plusMenuRef = useRef(null);
  const accessMenuRef = useRef(null);
  const fileInputRef = useRef(null);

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

  // Close plus and access menus on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target)) {
        setIsPlusMenuOpen(false);
      }
      if (accessMenuRef.current && !accessMenuRef.current.contains(e.target)) {
        setIsAccessMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const canSubmit = hasNonEmptyTokenContent(value) && !loading;

  const handleSubmit = (submittedText) => {
    const target = typeof submittedText === "string" ? submittedText : value;
    if (!hasNonEmptyTokenContent(target) || loading) return;
    onSubmit?.(target);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onAttachFile?.(file);
      setIsPlusMenuOpen(false);
      tokenFieldRef.current?.focus();
    }
    e.target.value = "";
  };

  const handleMentionClick = () => {
    setIsPlusMenuOpen(false);
    const opened = tokenFieldRef.current?.openTrigger("@");
    if (!opened) {
      onMention?.();
      tokenFieldRef.current?.focus();
    }
  };

  const renderAccessModeDropdown = () => (
    <div className="relative shrink-0" ref={accessMenuRef}>
      <button
        type="button"
        onClick={() => setIsAccessMenuOpen((prev) => !prev)}
        className={`inline-flex items-center gap-1.5 rounded-full font-medium transition-colors duration-150 cursor-pointer select-none shrink-0 border ${
          isCompact ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
        } ${
          accessMode === "read_write"
            ? "text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white bg-black/[0.03] hover:bg-black/[0.06] dark:bg-white/[0.05] dark:hover:bg-white/[0.09] border-black/10 dark:border-white/10"
            : "text-amber-700 dark:text-amber-300 bg-amber-500/10 hover:bg-amber-500/15 border border-amber-500/25"
        }`}
        title="Change AI access permissions"
      >
        {accessMode === "read_write" ? (
          <PenLine size={isCompact ? 11 : 12} className="text-zinc-500 dark:text-zinc-400 shrink-0" />
        ) : (
          <Eye size={isCompact ? 11 : 12} className="text-amber-500 shrink-0" />
        )}
        <span className="whitespace-nowrap">
          {disableWriteMode
            ? "Read only (Viewer)"
            : accessMode === "read_write"
              ? "Read & write"
              : "Read only"}
        </span>
        <ChevronDown
          size={10}
          className={`opacity-50 transition-transform ${
            isAccessMenuOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {isAccessMenuOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.99, y: 6, transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] } }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "bottom right" }}
            className="absolute bottom-[calc(100%+8px)] right-0 w-56 origin-bottom-right bg-white dark:bg-[#1a1b1e] border border-black/10 dark:border-white/10 rounded-xl shadow-xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-1 z-50 text-xs select-none"
          >
            <div className="px-2.5 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-zinc-400 dark:text-zinc-500">
              Access Mode
            </div>

            {!disableWriteMode ? (
              <button
                type="button"
                onClick={() => {
                  onAccessModeChange?.("read_write");
                  setIsAccessMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer group ${
                  accessMode === "read_write"
                    ? "bg-black/[0.05] dark:bg-white/[0.08] text-zinc-900 dark:text-white font-medium"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <PenLine size={13} strokeWidth={1.8} className="text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
                  <span className="text-[12.5px]">Read & write</span>
                </div>
                {accessMode === "read_write" && (
                  <Check size={13} strokeWidth={2.5} className="text-zinc-900 dark:text-white shrink-0" />
                )}
              </button>
            ) : (
              <div className="px-2.5 py-2 rounded-lg text-[11.5px] text-zinc-400 dark:text-zinc-500 bg-black/[0.02] dark:bg-white/[0.02] cursor-not-allowed">
                Read &amp; write is restricted for Viewers
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onAccessModeChange?.("read_only");
                setIsAccessMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer group mt-0.5 ${
                accessMode === "read_only"
                  ? "bg-black/[0.05] dark:bg-white/[0.08] text-zinc-900 dark:text-white font-medium"
                  : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
              }`}
            >
              <div className="flex items-center gap-2">
                <Eye size={13} strokeWidth={1.8} className="text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors" />
                <span className="text-[12.5px]">Read only</span>
              </div>
              {accessMode === "read_only" && (
                <Check size={13} strokeWidth={2.5} className="text-zinc-900 dark:text-white shrink-0" />
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <div
      className={`w-full bg-white dark:bg-[#212121] border border-black/10 dark:border-white/5 focus-within:border-black/20 dark:focus-within:border-white/15 shadow-sm dark:shadow-lg select-none ${
        isCompact ? "rounded-[22px]" : "rounded-[26px]"
      } ${
        isMultiline
          ? isCompact
            ? "p-2.5 sm:p-3 grid grid-cols-[auto_1fr] items-center gap-y-2.5"
            : "p-3 sm:p-3.5 grid grid-cols-[auto_1fr] items-center gap-y-3"
          : isCompact
            ? "px-3 py-2 grid grid-cols-[auto_1fr_auto] items-center gap-x-2"
            : "p-3 sm:px-4 sm:py-3 grid grid-cols-[auto_1fr] gap-y-2.5 sm:grid-cols-[auto_1fr_auto] items-center sm:gap-x-3 sm:gap-y-0"
      }`}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Left + Button with Popover Menu (remains mounted across single/multiline toggle) */}
      <div
        className={`relative shrink-0 ${
          isMultiline
            ? "order-2 row-start-2 justify-self-start"
            : isCompact
              ? "order-1"
              : "order-2 row-start-2 justify-self-start sm:order-1 sm:row-start-1"
        }`}
        ref={plusMenuRef}
      >
        <button
          type="button"
          onClick={() => setIsPlusMenuOpen((prev) => !prev)}
          className={`rounded-full flex items-center justify-center text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 ${
            isCompact ? "w-7 h-7" : "w-8 h-8"
          }`}
          title="Attach & options"
          aria-label="Attach and options"
        >
          <Plus size={isCompact ? 16 : 18} strokeWidth={2} />
        </button>

        <AnimatePresence>
          {isPlusMenuOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{
                opacity: 0,
                scale: 0.99,
                y: 6,
                transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] },
              }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: "bottom left" }}
              className={`absolute bottom-[calc(100%+10px)] left-0 origin-bottom-left bg-white dark:bg-[#171717] border border-black/10 dark:border-white/10 rounded-2xl shadow-xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-1.5 z-50 text-xs ${
                isCompact ? "w-52" : "w-60"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                  setIsPlusMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors font-medium cursor-pointer group"
              >
                <Paperclip
                  size={15}
                  strokeWidth={1.85}
                  className="text-zinc-400 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors shrink-0"
                />
                <span>Attach file or document</span>
              </button>

              <button
                type="button"
                onClick={handleMentionClick}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors font-medium cursor-pointer group"
              >
                <AtSign
                  size={15}
                  strokeWidth={1.85}
                  className="text-zinc-400 dark:text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white transition-colors shrink-0"
                />
                <span>Mention project, issue, or member</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* BoardUI TokenInput Prompt Field (persists across layout transitions) */}
      <div
        className={`min-w-0 ${
          isMultiline
            ? "order-1 col-span-full row-start-1 w-full px-1.5 pt-0.5"
            : isCompact
              ? "order-2 w-full"
              : "order-1 col-span-full row-start-1 w-full px-1 sm:order-2 sm:col-span-1 sm:px-0"
        }`}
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
          className={`w-full bg-transparent text-zinc-900 dark:text-zinc-100 custom-scrollbar leading-relaxed ${
            isMultiline
              ? isCompact
                ? "min-h-[44px] max-h-[160px] text-[16px] sm:text-[13.5px]"
                : "min-h-[52px] max-h-[200px] text-[16px] sm:text-[15px]"
              : isCompact
                ? "min-h-[22px] max-h-[160px] py-0.5 text-[16px] sm:text-[13.5px]"
                : "min-h-[24px] max-h-[200px] py-0.5 text-[16px] sm:text-[15px]"
          }`}
        />
      </div>

      {/* Right Controls: Access Dropdown + Mic + Send */}
      <div
        className={`flex items-center shrink-0 ${
          isCompact ? "gap-1.5" : "gap-1.5 sm:gap-2"
        } ${
          isMultiline
            ? "order-3 col-start-2 row-start-2 justify-self-end"
            : isCompact
              ? "order-3"
              : "order-3 col-start-2 row-start-2 justify-self-end sm:col-start-auto sm:row-start-1"
        }`}
      >
        {renderAccessModeDropdown()}

        <button
          type="button"
          onClick={onVoiceToggle}
          className={`rounded-full transition-colors cursor-pointer ${
            isCompact ? "p-1" : "p-1.5"
          } ${
            isListening
              ? "text-rose-500 bg-rose-500/20 animate-pulse"
              : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/10"
          }`}
          title={isListening ? "Listening... click to stop" : "Start continuous dictation"}
        >
          <Mic size={isCompact ? 16 : 18} strokeWidth={1.85} />
        </button>

        <button
          type="button"
          onClick={() => handleSubmit()}
          disabled={!canSubmit}
          className={`rounded-full bg-zinc-900 dark:bg-white text-white dark:text-black flex items-center justify-center hover:opacity-90 disabled:opacity-30 transition-opacity cursor-pointer shadow-sm shrink-0 ${
            isCompact ? "w-7 h-7" : "w-8 sm:w-9 h-8 sm:h-9"
          }`}
          title="Send message"
        >
          <ArrowUp size={isCompact ? 14 : 16} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
}
