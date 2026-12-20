"use client";

import { useDirection } from "@/components/foundations/direction/direction";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { createPortal } from "react-dom";
import {
  RiCheckboxCircleFill,
  RiCloseLine,
  RiKeyboardLine,
  RiNotification3Line,
  RiPaletteLine,
  RiSettings6Line,
  RiUser3Line,
} from "@remixicon/react";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { useTemplateCopy } from "@/components/foundations/template-copy/template-copy";
import { cx } from "@/utils/cx";
import { KririPreferencesAccount } from "./kriri-preferences-account";
import { KririPreferencesAppearance } from "./kriri-preferences-appearance";
import { KririPreferencesGeneral } from "./kriri-preferences-general";
import { KririPreferencesNotifications } from "./kriri-preferences-notifications";
import { KririPreferencesShortcuts } from "./kriri-preferences-shortcuts";
import { SettingsModalContext } from "./settings-modal-context";

/**
 * Adapted BoardUI SettingsModal serving as Kriri's quick Personal Preferences
 * dialog (`G then S`), layered over any workspace view without losing context.
 * Workspace/Organization administration stays on the dedicated `/settings` route
 * (`G then K`).
 */

export type SettingsPage =
  | "general"
  | "appearance"
  | "notifications"
  | "shortcuts"
  | "account";

export interface SettingsModalProps {
  /** Controlled open state, owned by WorkspaceGlobalShortcuts. */
  isOpen: boolean;
  /** Called by backdrop click, Escape key, or close button. */
  onClose: () => void;
  /** Tab selected when opening (or switching via open-preferences event). */
  defaultPage?: SettingsPage;
}

type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

interface NavEntry {
  label: string;
  icon: IconComponent;
  page: SettingsPage;
}

const NAV_GROUPS: { label: string; items: NavEntry[] }[] = [
  {
    label: "Preferences",
    items: [
      { label: "General", icon: RiSettings6Line, page: "general" },
      { label: "Appearance", icon: RiPaletteLine, page: "appearance" },
      { label: "Notifications", icon: RiNotification3Line, page: "notifications" },
      { label: "Shortcuts", icon: RiKeyboardLine, page: "shortcuts" },
    ],
  },
  {
    label: "My Account",
    items: [{ label: "Profile & Security", icon: RiUser3Line, page: "account" }],
  },
];

const PAGE_TITLES: Record<SettingsPage, string> = {
  general: "General",
  appearance: "Appearance",
  notifications: "Notifications",
  shortcuts: "Keyboard shortcuts",
  account: "Profile & Security",
};

const VALID_PAGES = new Set<SettingsPage>([
  "general",
  "appearance",
  "notifications",
  "shortcuts",
  "account",
]);

export function SettingsModal({
  isOpen,
  onClose,
  defaultPage = "general",
}: SettingsModalProps) {
  const direction = useDirection();
  const localize = useTemplateCopy();
  const safeDefault = VALID_PAGES.has(defaultPage) ? defaultPage : "general";
  const [page, setPage] = useState<SettingsPage>(safeDefault);

  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const unmountTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const [savedPhase, setSavedPhase] = useState<"hidden" | "shown" | "leaving">("hidden");
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showSavedToast = useCallback(() => {
    if (savedTimer.current) clearTimeout(savedTimer.current);
    setSavedPhase("shown");
    savedTimer.current = setTimeout(() => {
      setSavedPhase("leaving");
      savedTimer.current = setTimeout(() => setSavedPhase("hidden"), 220);
    }, 1800);
  }, []);
  const modalActions = useMemo(
    () => ({ showSaved: showSavedToast, close: onClose }),
    [showSavedToast, onClose],
  );

  const fade = useScrollFade();
  const resetFade = fade.reset;
  const selectPage = (next: SettingsPage) => {
    setPage(next);
    resetFade();
  };

  useEffect(() => {
    if (isOpen) {
      if (unmountTimer.current) clearTimeout(unmountTimer.current);
      setPage(VALID_PAGES.has(defaultPage) ? defaultPage : "general");
      resetFade();
      setMounted(true);
      requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
    } else {
      setVisible(false);
      setSavedPhase("hidden");
      unmountTimer.current = setTimeout(() => setMounted(false), 320);
    }
    return () => {
      if (unmountTimer.current) clearTimeout(unmountTimer.current);
      if (savedTimer.current) clearTimeout(savedTimer.current);
    };
  }, [isOpen, defaultPage, resetFade]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    panelRef.current?.focus();
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  const pageBody =
    page === "appearance" ? (
      <KririPreferencesAppearance />
    ) : page === "notifications" ? (
      <KririPreferencesNotifications />
    ) : page === "shortcuts" ? (
      <KririPreferencesShortcuts />
    ) : page === "account" ? (
      <KririPreferencesAccount />
    ) : (
      <KririPreferencesGeneral />
    );

  return createPortal(
    <div
      dir={direction}
      className={cx(
        "fixed inset-0 z-100 flex items-center justify-center p-4",
        !visible && "pointer-events-none",
      )}
      role="presentation"
    >
      <button
        type="button"
        aria-label={localize("Close preferences")}
        tabIndex={-1}
        onClick={onClose}
        className={cx(
          "absolute inset-0 cursor-default bg-black/70 transition-opacity duration-300 ease-out",
          visible ? "opacity-100" : "opacity-0",
        )}
      />

      <div
        className={cx(
          "relative transform-gpu transition-[opacity,transform,filter] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-[opacity,transform,filter]",
          visible ? "scale-100 opacity-100 blur-0" : "scale-[0.85] opacity-0 blur-[4px]",
        )}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal={isOpen ? "true" : undefined}
          aria-label={localize("Preferences")}
          data-kriri-overlay={isOpen ? "true" : undefined}
          tabIndex={-1}
          className={cx(
            "relative flex h-[614px] max-h-[calc(100dvh-32px)] w-[871px] max-w-[calc(100vw-32px)]",
            "overflow-clip rounded-3xl border border-border-button-default bg-background-full shadow-xs outline-none",
          )}
        >
          {/* Nav rail */}
          <nav
            aria-label={localize("Preferences sections")}
            className="flex w-14 shrink-0 flex-col gap-5 overflow-y-auto border-e border-separator-border bg-background-secondary-default p-2.5 sm:w-48 lg:w-60"
          >
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="flex w-full flex-col gap-1.5 pt-1">
                <span className="hidden ps-2 text-body-medium text-text-secondary sm:block">
                  {localize(group.label)}
                </span>
                <div className="flex w-full flex-col gap-1">
                  {group.items.map((item) => {
                    const selected = item.page === page;
                    const label = localize(item.label);
                    return (
                      <button
                        key={item.page}
                        type="button"
                        aria-label={label}
                        title={label}
                        aria-current={selected ? "page" : undefined}
                        onClick={() => selectPage(item.page)}
                        className={cx(
                          "flex w-full cursor-pointer items-center justify-center gap-2 rounded-2lg p-2 text-start sm:justify-start",
                          "outline-none transition-colors duration-150 ease focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                          selected
                            ? "bg-background-secondary-hover"
                            : "hover:bg-background-secondary-hover/60",
                        )}
                      >
                        <item.icon
                          className={cx(
                            "size-5 shrink-0",
                            selected
                              ? "text-foreground-icon-primary"
                              : "text-foreground-icon-secondary",
                          )}
                          aria-hidden
                        />
                        <span
                          className={cx(
                            "hidden truncate text-body-medium sm:block",
                            selected ? "text-text-primary" : "text-text-secondary",
                          )}
                        >
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Content pane */}
          <SettingsModalContext.Provider value={modalActions}>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex shrink-0 items-center justify-between px-4 pt-7 pb-3 sm:px-8">
                <h2 className="text-title-3-medium text-text-primary">
                  {localize(PAGE_TITLES[page])}
                </h2>
                <button
                  type="button"
                  aria-label={localize("Close preferences")}
                  onClick={onClose}
                  className={cx(
                    "flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full",
                    "bg-background-tertiary-default text-foreground-icon-secondary",
                    "transition-colors duration-150 ease hover:bg-background-tertiary-hover hover:text-text-primary",
                    "outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
                  )}
                >
                  <RiCloseLine className="size-4" aria-hidden />
                </button>
              </div>
              <div className="relative min-h-0 flex-1">
                <div
                  key={page}
                  className="h-full overflow-y-auto px-4 pb-8 sm:px-8"
                  onScroll={fade.onScroll}
                >
                  <div className="flex w-full flex-col gap-6">{pageBody}</div>
                </div>
                <ScrollFade progress={fade.progress} surfaceClassName="from-background-full" />
              </div>
            </div>
          </SettingsModalContext.Provider>
        </div>

        {/* Saved toast */}
        <div
          aria-live="polite"
          className={cx(
            "pointer-events-none absolute bottom-0 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1",
            "rounded-full border border-border-button-default bg-background-primary-default py-1 pe-2.5 ps-1.5 shadow-dropdown",
            "transition-[opacity,transform,filter] duration-200 ease-out",
            savedPhase === "shown" && "translate-y-1/2 opacity-100 scale-100 blur-0",
            savedPhase === "hidden" && "translate-y-[calc(50%+12px)] opacity-0 scale-90 blur-[2px]",
            savedPhase === "leaving" && "translate-y-[calc(50%-10px)] opacity-0 scale-90 blur-[2px]",
          )}
        >
          <RiCheckboxCircleFill className="size-4 shrink-0 text-lime-600" aria-hidden />
          <span className="text-body-2-medium whitespace-nowrap text-text-primary">
            {localize("Saved")}
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
