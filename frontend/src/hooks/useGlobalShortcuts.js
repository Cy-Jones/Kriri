import { useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { matchesShortcut } from "@/registry/components/shortcut-recorder/shortcut-recorder";
import { getCustomShortcuts, getPlatformPreference } from "../lib/shortcutsConfig";

/**
 * Returns true if any blocking modal dialog or Command Palette overlay is currently open.
 */
export function isBlockingOverlayOpen() {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.querySelector(
      '[data-kriri-overlay="true"], [role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]',
    ),
  );
}

/**
 * Checks if the currently focused element is an input, textarea, select, or contenteditable.
 */
export function isInputFocused() {
  const el = document.activeElement;
  if (!el) return false;

  const tagName = el.tagName?.toLowerCase();
  const isInput =
    tagName === "input" || tagName === "textarea" || tagName === "select";
  const isContentEditable =
    el.isContentEditable || el.getAttribute?.("contenteditable") === "true";

  return isInput || isContentEditable;
}

export function useGlobalShortcuts({
  onOpenCommandPalette,
  onOpenHelp,
  onOpenCreateTask,
  onOpenCreateProject,
  onToggleSidebar,
  onToggleAgent,
  onOpenPreferences,
  onOpenWorkspaceSettings,
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const callbacksRef = useRef({
    onOpenCommandPalette,
    onOpenHelp,
    onOpenCreateTask,
    onOpenCreateProject,
    onToggleSidebar,
    onToggleAgent,
    onOpenPreferences,
    onOpenWorkspaceSettings,
  });

  useEffect(() => {
    callbacksRef.current = {
      onOpenCommandPalette,
      onOpenHelp,
      onOpenCreateTask,
      onOpenCreateProject,
      onToggleSidebar,
      onToggleAgent,
      onOpenPreferences,
      onOpenWorkspaceSettings,
    };
  });

  const sequenceRef = useRef("");
  const sequenceTimeoutRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      // If default was already prevented by an inner child (e.g. shortcut recorder), skip
      if (e.defaultPrevented) return;

      // Check if global shortcuts are disabled in user preferences
      if (typeof window !== "undefined" && localStorage.getItem("kriri-shortcuts-enabled") === "false") {
        return;
      }

      const platform = getPlatformPreference();
      const shortcuts = getCustomShortcuts();
      const key = e.key ? e.key.toLowerCase() : "";
      const isMod = e.metaKey || e.ctrlKey;
      const hasAnyMod = e.metaKey || e.ctrlKey || e.altKey;
      const isCommandPaletteOpen = Boolean(
        document.querySelector('[aria-label="Command palette"][data-kriri-overlay="true"]'),
      );
      const isHelpModalOpen = Boolean(document.getElementById("shortcuts-dialog-title"));

      // ----------------------------------------------------------------------
      // 1. COMMAND PALETTE: mod+k (default), shift+mod+f, or custom shortcut
      // (Works everywhere, even when focused inside an input)
      // ----------------------------------------------------------------------
      const cmdShortcut = shortcuts.openCommandMenu;
      const matchesCommandPalette =
        (cmdShortcut &&
          (matchesShortcut(e, cmdShortcut, platform) ||
            (cmdShortcut === "mod+k" && isMod && !e.shiftKey && !e.altKey && key === "k"))) ||
        (isMod && e.shiftKey && !e.altKey && key === "f");
      if (matchesCommandPalette) {
        if (!isCommandPaletteOpen && isBlockingOverlayOpen()) return;
        e.preventDefault();
        sequenceRef.current = "";
        clearTimeout(sequenceTimeoutRef.current);
        callbacksRef.current.onOpenCommandPalette?.();
        return;
      }

      // ----------------------------------------------------------------------
      // 2. TOGGLE SIDEBAR: mod+b (default), mod+., or custom shortcut
      // (Works everywhere, even when focused inside an input)
      // ----------------------------------------------------------------------
      const sidebarShortcut = shortcuts.toggleSidebar;
      const matchesSidebar =
        (sidebarShortcut &&
          (matchesShortcut(e, sidebarShortcut, platform) ||
            (sidebarShortcut === "mod+b" && isMod && !e.shiftKey && !e.altKey && key === "b"))) ||
        (isMod && !e.shiftKey && !e.altKey && (key === "." || e.code === "Period"));
      if (matchesSidebar) {
        e.preventDefault();
        callbacksRef.current.onToggleSidebar?.();
        return;
      }

      // ----------------------------------------------------------------------
      // 3. TOGGLE KRIRI AGENT: mod+j
      // (Works everywhere)
      // ----------------------------------------------------------------------
      if (isMod && !e.shiftKey && !e.altKey && key === "j") {
        e.preventDefault();
        callbacksRef.current.onToggleAgent?.();
        return;
      }

      // ----------------------------------------------------------------------
      // 4. CREATE PROJECT: shift+mod+p
      // ----------------------------------------------------------------------
      if (isMod && e.shiftKey && !e.altKey && key === "p") {
        if (isBlockingOverlayOpen()) return;
        e.preventDefault();
        callbacksRef.current.onOpenCreateProject?.();
        return;
      }

      // ----------------------------------------------------------------------
      // 4b. KEYBOARD SHORTCUTS HELP: mod+/ (shown in Help menu on macOS/Windows)
      // ----------------------------------------------------------------------
      if (isMod && !e.altKey && !e.shiftKey && (key === "/" || e.code === "Slash")) {
        if (!isHelpModalOpen && isBlockingOverlayOpen()) return;
        e.preventDefault();
        callbacksRef.current.onOpenHelp?.();
        return;
      }

      // If user is currently typing in an input/textarea or a modal overlay is open,
      // ignore non-modifier shortcuts
      if (isInputFocused()) {
        return;
      }

      if (isBlockingOverlayOpen()) {
        if (
          isHelpModalOpen &&
          !hasAnyMod &&
          (e.key === "?" || (e.shiftKey && (e.key === "/" || e.code === "Slash")))
        ) {
          e.preventDefault();
          callbacksRef.current.onOpenHelp?.();
        }
        return;
      }

      // ----------------------------------------------------------------------
      // 5. NAVIGATION CHORDS: "g then <key>"
      // ----------------------------------------------------------------------
      if (!hasAnyMod) {
        // If chord is currently waiting for 2nd key:
        if (sequenceRef.current === "g") {
          sequenceRef.current = "";
          clearTimeout(sequenceTimeoutRef.current);

          switch (key) {
            case "d":
              e.preventDefault();
              navigate("/dashboard");
              return;
            case "p":
              e.preventDefault();
              navigate("/projects");
              return;
            case "t":
              e.preventDefault();
              navigate("/tasks");
              return;
            case "i":
              e.preventDefault();
              navigate("/inbox");
              return;
            case "b":
              e.preventDefault();
              navigate("/tasks?view=board");
              return;
            case "s":
              e.preventDefault();
              if (callbacksRef.current.onOpenPreferences) {
                callbacksRef.current.onOpenPreferences();
              } else {
                navigate("/settings");
              }
              return;
            case "k":
              e.preventDefault();
              callbacksRef.current.onOpenWorkspaceSettings?.();
              return;
            case "m":
              e.preventDefault();
              navigate("/team");
              return;
            case "a":
              e.preventDefault();
              navigate("/agent");
              return;
            case "y":
            case "l":
              e.preventDefault();
              navigate("/analytics");
              return;
            default:
              break;
          }
        }

        // Start 'g' chord
        if (key === "g") {
          sequenceRef.current = "g";
          clearTimeout(sequenceTimeoutRef.current);
          sequenceTimeoutRef.current = setTimeout(() => {
            sequenceRef.current = "";
          }, 1500); // 1.5 seconds window to press 2nd key
          return;
        }
      }

      // Any other non-g key clears pending chord
      if (sequenceRef.current) {
        sequenceRef.current = "";
        clearTimeout(sequenceTimeoutRef.current);
      }

      // ----------------------------------------------------------------------
      // 6. CREATE TASK / ISSUE: "c" or custom shortcut
      // Note: /projects owns 'c' (Create Project) and /tasks/:id owns 'c' (Comment).
      // ----------------------------------------------------------------------
      const createShortcut = shortcuts.createIssue;
      const matchesCreateIssue =
        createShortcut &&
        (matchesShortcut(e, createShortcut, platform) ||
          (createShortcut === "c" && !hasAnyMod && !e.shiftKey && key === "c"));
      if (matchesCreateIssue) {
        const isPageOwnedC =
          createShortcut === "c" &&
          (/^\/projects\/?$/.test(location.pathname) ||
            /^\/(tasks|issues)\/[^/]+/.test(location.pathname));
        if (isPageOwnedC) return;
        e.preventDefault();
        callbacksRef.current.onOpenCreateTask?.();
        return;
      }

      // ----------------------------------------------------------------------
      // 7. KEYBOARD SHORTCUTS HELP / CHEATSHEET: "?"
      // ----------------------------------------------------------------------
      if (
        !hasAnyMod &&
        (e.key === "?" || (e.shiftKey && (e.key === "/" || e.code === "Slash")))
      ) {
        e.preventDefault();
        callbacksRef.current.onOpenHelp?.();
        return;
      }

      // ----------------------------------------------------------------------
      // 8. GLOBAL SEARCH: "/"
      // ----------------------------------------------------------------------
      if (!hasAnyMod && !e.shiftKey && (e.key === "/" || e.code === "Slash")) {
        e.preventDefault();
        callbacksRef.current.onOpenCommandPalette?.();
        return;
      }

      // ----------------------------------------------------------------------
      // 9. FOCUS SEARCH / FILTER: "f"
      // Pages with dedicated Filter popovers (/inbox, /tasks, /issues, /projects) handle 'f' directly.
      // ----------------------------------------------------------------------
      if (!hasAnyMod && !e.shiftKey && key === "f") {
        if (/^\/(inbox|tasks|issues|projects)\/?$/.test(location.pathname)) {
          return;
        }
        const searchInput = document.querySelector(
          'input[type="search"], input[placeholder*="search" i], input[placeholder*="filter" i]'
        );
        if (searchInput) {
          e.preventDefault();
          searchInput.focus();
          if (typeof searchInput.select === "function") searchInput.select();
          return;
        } else {
          e.preventDefault();
          callbacksRef.current.onOpenCommandPalette?.();
          return;
        }
      }

      // ----------------------------------------------------------------------
      // 10. ALTERNATIVE NAVIGATION SHORTCUTS FROM CHEATSHEET
      // Alt/Option + 1 -> Inbox, Alt/Option + 2 -> Projects
      // ----------------------------------------------------------------------
      if (e.altKey && !e.metaKey && !e.ctrlKey) {
        if (key === "1" || e.code === "Digit1") {
          e.preventDefault();
          navigate("/inbox");
          return;
        }
        if (key === "2" || e.code === "Digit2") {
          e.preventDefault();
          navigate("/projects");
          return;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      clearTimeout(sequenceTimeoutRef.current);
      sequenceRef.current = "";
    };
  }, [navigate, location.pathname]);
}
