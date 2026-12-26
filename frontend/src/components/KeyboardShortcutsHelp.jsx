import { useState, useMemo, useEffect, useRef } from "react";
import { Search, X } from "lucide-react";
import { Modal } from "@/components/base/modal/modal";
import { CloseButton } from "@/components/base/buttons/close-button";
import {
  shortcutTokens,
  shortcutFromEvent,
} from "@/registry/components/shortcut-recorder/shortcut-recorder";
import {
  getPlatformPreference,
  setPlatformPreference,
  getCustomShortcuts,
  saveCustomShortcut,
} from "../lib/shortcutsConfig";

export default function KeyboardShortcutsHelp({ isOpen, onOpenChange }) {
  const [platform, setPlatform] = useState(() => getPlatformPreference());
  const [shortcuts, setShortcuts] = useState(() => getCustomShortcuts());
  const [recordingField, setRecordingField] = useState(null);
  const [liveMods, setLiveMods] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [heldKeys, setHeldKeys] = useState(() => new Set());
  const searchInputRef = useRef(null);

  // Sync with platform and custom shortcut updates
  useEffect(() => {
    const handlePlatformChange = (e) => {
      if (e.detail?.platform) setPlatform(e.detail.platform);
    };
    const handleShortcutsChange = (e) => {
      if (e.detail) setShortcuts(e.detail);
    };

    window.addEventListener("kriri-platform-changed", handlePlatformChange);
    window.addEventListener("kriri-shortcuts-changed", handleShortcutsChange);
    return () => {
      window.removeEventListener("kriri-platform-changed", handlePlatformChange);
      window.removeEventListener("kriri-shortcuts-changed", handleShortcutsChange);
    };
  }, []);

  const handleTogglePlatform = (newPlatform) => {
    setPlatform(newPlatform);
    setPlatformPreference(newPlatform);
  };

  const handleSaveShortcut = (fieldKey, nextShortcut) => {
    saveCustomShortcut(fieldKey, nextShortcut);
    setShortcuts((prev) => ({
      ...prev,
      [fieldKey]: nextShortcut,
    }));
  };

  // Track live keydown/keyup for highlighting held modifiers & recording
  useEffect(() => {
    if (!isOpen) {
      setRecordingField(null);
      setLiveMods([]);
      setHeldKeys(new Set());
      setSearchQuery("");
      return;
    }

    const handleKeyDown = (e) => {
      // If we are recording a core command
      if (recordingField) {
        e.preventDefault();
        e.stopPropagation();

        if (e.key === "Escape") {
          setRecordingField(null);
          setLiveMods([]);
          return;
        }

        if (e.key === "Backspace" || e.key === "Delete") {
          handleSaveShortcut(recordingField, null);
          setRecordingField(null);
          setLiveMods([]);
          return;
        }

        // Check if modifiers only
        const isModOnly = ["Meta", "Control", "Alt", "Shift"].includes(e.key);
        if (isModOnly) {
          const currentMods = [];
          if (platform === "mac" ? e.metaKey : e.ctrlKey) currentMods.push("mod");
          if (platform === "mac" ? e.ctrlKey : false) currentMods.push("ctrl");
          if (e.altKey) currentMods.push("alt");
          if (e.shiftKey) currentMods.push("shift");
          if (platform === "other" && e.metaKey) currentMods.push("meta");
          setLiveMods(currentMods);
          return;
        }

        const newShortcut = shortcutFromEvent(e, platform);
        if (newShortcut) {
          handleSaveShortcut(recordingField, newShortcut);
          setRecordingField(null);
          setLiveMods([]);
        }
        return;
      }

      // Held key detection for cheatsheet
      setHeldKeys((prev) => {
        const next = new Set(prev);
        if (e.metaKey) next.add("meta");
        if (e.ctrlKey) next.add("ctrl");
        if (e.altKey) next.add("alt");
        if (e.shiftKey) next.add("shift");
        const key = e.key.toLowerCase();
        if (!["meta", "control", "alt", "shift"].includes(key)) {
          next.add(key);
        }
        return next;
      });
    };

    const handleKeyUp = (e) => {
      if (recordingField) {
        const currentMods = [];
        if (platform === "mac" ? e.metaKey : e.ctrlKey) currentMods.push("mod");
        if (platform === "mac" ? e.ctrlKey : false) currentMods.push("ctrl");
        if (e.altKey) currentMods.push("alt");
        if (e.shiftKey) currentMods.push("shift");
        if (platform === "other" && e.metaKey) currentMods.push("meta");
        setLiveMods(currentMods);
        return;
      }

      setHeldKeys((prev) => {
        const next = new Set(prev);
        if (!e.metaKey) next.delete("meta");
        if (!e.ctrlKey) next.delete("ctrl");
        if (!e.altKey) next.delete("alt");
        if (!e.shiftKey) next.delete("shift");
        next.delete(e.key.toLowerCase());
        return next;
      });
    };

    const handleWindowBlur = () => {
      setHeldKeys(new Set());
      setLiveMods([]);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [isOpen, recordingField, platform, onOpenChange]);

  // Cheatsheet Group Definitions (synced dynamically with actual Kriri commands)
  const cheatsheetGroups = useMemo(() => {
    return [
      {
        label: "Global",
        items: [
          {
            label: "Open command palette",
            shortcut: shortcuts.openCommandMenu || "mod+k",
            keywords: "search cmd k spotlight palette actions menu",
          },
          {
            label: "Search sidebar",
            shortcut: "mod+l",
            keywords: "sidebar search filter nav navigation cmd l",
          },
          {
            label: "Create task",
            shortcut: shortcuts.createIssue || "c",
            keywords: "new task todo issue add create",
          },
          {
            label: "Toggle sidebar",
            shortcut: shortcuts.toggleSidebar || "mod+b",
            keywords: "collapse sidebar nav menu toggle expand",
          },
          {
            label: "Create project",
            shortcut: "shift+mod+p",
            keywords: "new project repo create add",
          },
          {
            label: "Focus search / filter",
            shortcut: "f",
            keywords: "filter search query find",
          },
          {
            label: "Global search",
            shortcut: "/",
            keywords: "search find query",
          },
          {
            label: "Show keyboard shortcuts",
            shortcut: "?",
            keywords: "help cheat sheet shortcuts hotkeys",
          },
        ],
      },
      {
        label: "Navigation",
        items: [
          {
            label: "Go to Dashboard",
            shortcut: "g then d",
            keywords: "home dashboard overview metrics",
          },
          {
            label: "Go to Projects",
            shortcut: "g then p",
            keywords: "projects list repositories workspaces",
          },
          {
            label: "Go to Issues / Tasks",
            shortcut: "g then t",
            keywords: "issues tasks backlog todos",
          },
          {
            label: "Go to Inbox",
            shortcut: "g then i",
            keywords: "inbox activity notifications unread feed",
          },
          {
            label: "Go to Board",
            shortcut: "g then b",
            keywords: "kanban board workflow cards status",
          },
          {
            label: "Open Preferences",
            shortcut: "g then s",
            keywords: "preferences theme appearance notifications shortcuts account",
          },
          {
            label: "Workspace Settings",
            shortcut: "g then k",
            keywords: "workspace settings organization members administration configuration",
          },
          {
            label: "Go to Team",
            shortcut: "g then m",
            keywords: "team members directory roles access",
          },
          {
            label: "Go to Agent",
            shortcut: "g then a",
            keywords: "agent ai assistant autonomous chat planning",
          },
          {
            label: "Go to Analytics",
            shortcut: "g then y",
            keywords: "analytics charts reporting insights",
          },
        ],
      },
      {
        label: "Tasks & Issues",
        items: [
          {
            label: "Edit task",
            shortcut: "e",
            keywords: "edit update task modify",
          },
          {
            label: "Assign task",
            shortcut: "a",
            keywords: "assign assignee delegate member",
          },
          {
            label: "Change status",
            shortcut: "s",
            keywords: "status done in progress backlog workflow",
          },
          {
            label: "Set priority",
            shortcut: "p",
            keywords: "priority urgent high medium low",
          },
          {
            label: "Set due date",
            shortcut: "d",
            keywords: "date schedule deadline calendar",
          },
          {
            label: "Save changes",
            shortcut: "mod+enter",
            keywords: "save submit confirm done",
          },
          {
            label: "Send comment / reply",
            shortcut: "mod+enter",
            keywords: "reply comment send submit inbox message",
          },
          {
            label: "Cancel / Close",
            shortcut: "esc",
            keywords: "cancel close dismiss exit",
          },
        ],
      },
      {
        label: "Project View",
        items: [
          {
            label: "List view",
            shortcut: "mod+1",
            keywords: "list table view mode",
          },
          {
            label: "Board view",
            shortcut: "mod+2",
            keywords: "kanban board columns view",
          },
          {
            label: "Calendar / Timeline view",
            shortcut: "mod+3",
            keywords: "calendar timeline gantt view",
          },
          {
            label: "Toggle display options",
            shortcut: "o",
            keywords: "options display view filter toggle",
          },
        ],
      },
    ];
  }, [shortcuts]);

  // Filter cheatsheet items
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return cheatsheetGroups;
    const q = searchQuery.toLowerCase().trim();

    return cheatsheetGroups
      .map((group) => {
        const matchingItems = group.items.filter((item) => {
          const tokens = shortcutTokens(item.shortcut, platform);
          const keyLabels = tokens.map((t) => t.label.toLowerCase()).join(" ");
          return (
            item.label.toLowerCase().includes(q) ||
            group.label.toLowerCase().includes(q) ||
            (item.keywords && item.keywords.toLowerCase().includes(q)) ||
            keyLabels.includes(q)
          );
        });
        return {
          ...group,
          items: matchingItems,
        };
      })
      .filter((group) => group.items.length > 0);
  }, [cheatsheetGroups, searchQuery, platform]);

  const handleTestCommand = () => {
    onOpenChange(false);
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("open-command-palette"));
    }, 120);
  };

  const isHeldModifierActive =
    heldKeys.has("meta") ||
    heldKeys.has("ctrl") ||
    heldKeys.has("alt") ||
    heldKeys.has("shift");

  // Helper to render keycap pill
  const renderKeyCap = (label, isLit = false, isSm = false, keyId = null) => {
    if (label === "then" || (keyId && keyId === "then")) {
      return (
        <span key="then" className="text-[10px] text-zinc-500 font-sans mx-0.5 select-none">
          then
        </span>
      );
    }

    const displayLabel = label.length === 1 ? label.toUpperCase() : label;

    return (
      <span
        key={label}
        className={`inline-flex items-center justify-center font-mono font-medium select-none transition-[transform,background-color,box-shadow] ${
          isSm
            ? "min-w-[22px] h-[22px] px-1.5 rounded-[5px] text-[11px]"
            : "min-w-[26px] h-[26px] px-2 rounded-[7px] text-[12px]"
        } ${
          isLit
            ? "bg-zinc-900 text-white dark:bg-white/20 dark:border-white/30 dark:text-white translate-y-[1px] shadow-sm"
            : "bg-black/[0.05] dark:bg-[#222428] border border-black/10 dark:border-white/10 text-zinc-800 dark:text-[#d4d4d8] shadow-[0_1px_2px_rgba(0,0,0,0.05)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
        }`}
      >
        {displayLabel}
      </span>
    );
  };

  // Reusable Recorder Field Component
  const renderRecorderField = (label, fieldKey) => {
    const isRecording = recordingField === fieldKey;
    const currentValue = shortcuts[fieldKey];

    let tokens = [];
    if (isRecording) {
      if (liveMods.length > 0) {
        tokens = shortcutTokens(liveMods.join("+"), platform);
      }
    } else if (currentValue) {
      tokens = shortcutTokens(currentValue, platform);
    }

    return (
      <div key={fieldKey} className="space-y-1.5">
        <label className="text-[13px] font-medium text-zinc-800 dark:text-[#d1d2d5] block select-none">
          {label}
        </label>
        <div
          role="button"
          tabIndex={0}
          aria-label={`Rebind ${label}`}
          onClick={() => {
            setRecordingField(fieldKey);
            setLiveMods([]);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setRecordingField(fieldKey);
              setLiveMods([]);
            }
          }}
          className={`h-[42px] px-3 rounded-xl border flex items-center justify-between cursor-pointer transition-colors ${
            isRecording
              ? "bg-black/[0.04] dark:bg-[#1f2026] border-zinc-900/40 dark:border-white/40 ring-1 ring-zinc-900/20 dark:ring-white/20"
              : "bg-white dark:bg-[#18191c] border-black/10 dark:border-white/[0.08] hover:border-black/20 dark:hover:border-white/20"
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {isRecording && (
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-white/80 mr-1 flex-none" />
            )}

            {isRecording && tokens.length === 0 ? (
              <span className="text-[13px] text-zinc-500 dark:text-zinc-400 font-normal">
                Press keys...
              </span>
            ) : tokens.length > 0 ? (
              <div className="flex items-center gap-1">
                {tokens.map((token, idx) =>
                  renderKeyCap(token.label, isRecording, false, token.id)
                )}
              </div>
            ) : (
              <span className="text-[13px] text-zinc-400 dark:text-zinc-500 font-normal">
                No shortcut
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 flex-none ml-2">
            {currentValue && !isRecording && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSaveShortcut(fieldKey, null);
                }}
                className="p-1 text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.08] rounded-md transition-colors"
                title="Clear shortcut"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Modal
      size="2xl"
      isOpen={Boolean(isOpen)}
      onOpenChange={onOpenChange}
      isKeyboardDismissDisabled={Boolean(recordingField)}
      aria-label="Shortcuts"
      className="flex-col md:flex-row p-7 sm:p-8 gap-8 sm:gap-10 max-h-[90vh] text-text-primary"
    >
      {/* LEFT COLUMN: Core Rebindable Commands */}
      <div className="w-full md:w-[310px] flex-none flex flex-col justify-between space-y-6">
        <div className="space-y-5">
          {/* Header: Title + Mac/Windows Segmented Toggle */}
          <div className="flex items-center justify-between gap-2">
            <h2
              id="shortcuts-dialog-title"
              className="text-title-3-semibold text-text-primary tracking-tight"
            >
              Shortcuts
            </h2>

            {/* Segmented Pill Switcher */}
            <div className="bg-segmented-control-background p-1 rounded-full border border-separator-border flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => handleTogglePlatform("mac")}
                className={`px-3 py-1 rounded-full text-caption-1-medium transition-colors cursor-pointer ${
                  platform === "mac"
                    ? "bg-segmented-control-selected-background text-text-primary shadow-card"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Mac
              </button>
              <button
                type="button"
                onClick={() => handleTogglePlatform("other")}
                className={`px-3 py-1 rounded-full text-caption-1-medium transition-colors cursor-pointer ${
                  platform === "other"
                    ? "bg-segmented-control-selected-background text-text-primary shadow-card"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                Windows
              </button>
            </div>
          </div>

          {/* 3 Core Commands Recorders */}
          <div className="space-y-4">
            {renderRecorderField("Open command menu", "openCommandMenu")}
            {renderRecorderField("Create task", "createIssue")}
            {renderRecorderField("Toggle sidebar", "toggleSidebar")}
          </div>
        </div>

        {/* Bottom Test Link / Interactive Hint */}
        <div
          role="button"
          tabIndex={0}
          onClick={handleTestCommand}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleTestCommand();
            }
          }}
          className="pt-4 border-t border-separator-border group cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-body-2-regular text-text-secondary group-hover:text-text-primary transition-colors">
            <span>Press</span>
            <div className="inline-flex items-center gap-1">
              {shortcutTokens(
                shortcuts.openCommandMenu || "mod+k",
                platform
              ).map((token) => renderKeyCap(token.label, false, true, token.id))}
            </div>
          </div>
          <div className="text-caption-1-regular text-text-tertiary group-hover:text-text-secondary transition-colors mt-0.5">
            here to open the command menu
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: Searchable Cheatsheet */}
      <div className="flex-1 min-w-0 flex flex-col space-y-3 min-h-0">
        {/* Search Bar + Close */}
        <div className="flex items-center gap-2 flex-none">
          <div className="relative flex flex-1 items-center h-[42px] px-3.5 rounded-xl bg-background-secondary-default border border-separator-border focus-within:border-border-focus-ring transition-colors">
            <Search className="w-4 h-4 text-text-tertiary flex-none mr-2.5" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shortcuts"
              className="w-full bg-transparent text-body-2-regular text-text-primary placeholder:text-text-placeholder outline-none"
              spellCheck={false}
              autoComplete="off"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  searchInputRef.current?.focus();
                }}
                className="p-1 rounded text-text-tertiary hover:text-text-primary transition-colors flex-none cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <CloseButton
            size="sm"
            aria-label="Close"
            onClick={() => onOpenChange(false)}
          />
        </div>

        {/* Grouped Shortcuts List */}
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-5 scrollbar-thin">
          {filteredGroups.length === 0 ? (
            <div className="py-12 text-center text-caption-1-regular text-text-tertiary">
              No shortcuts match “{searchQuery}”
            </div>
          ) : (
            filteredGroups.map((group) => (
              <div key={group.label} className="space-y-1.5">
                <div className="text-caption-1-medium text-text-secondary select-none">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const tokens = shortcutTokens(item.shortcut, platform);
                    const tokenIds = tokens.map((t) => t.id);

                    // Holding modifier logic: light caps and dim non-matching rows
                    const hasHeldModifiers = isHeldModifierActive;
                    const matchesHeld =
                      hasHeldModifiers &&
                      tokenIds.some((id) => heldKeys.has(id));
                    const isDimmed =
                      hasHeldModifiers && !matchesHeld;

                    return (
                      <div
                        key={item.label}
                        className={`flex items-center justify-between py-2 px-2.5 -mx-2.5 rounded-lg transition-all ${
                          matchesHeld
                            ? "bg-background-primary-hover text-text-primary"
                            : isDimmed
                            ? "opacity-35"
                            : "hover:bg-background-primary-hover/70"
                        }`}
                      >
                        <span className="text-body-2-regular text-text-primary truncate pr-3 select-none">
                          {item.label}
                        </span>

                        <div className="flex items-center gap-1 flex-none">
                          {tokens.map((token) => {
                            const isCapLit =
                              heldKeys.has(token.id) ||
                              (token.id === "meta" && heldKeys.has("meta")) ||
                              (token.id === "ctrl" && heldKeys.has("ctrl")) ||
                              (token.id === "alt" && heldKeys.has("alt")) ||
                              (token.id === "shift" && heldKeys.has("shift"));

                            return renderKeyCap(
                              token.label,
                              isCapLit,
                              false,
                              token.id
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
