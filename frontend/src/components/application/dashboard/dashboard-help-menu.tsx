"use client";

import { useRef, useState } from "react";
import {
  RiChat3Line,
  RiKeyboardLine,
  RiPaletteLine,
  RiQuestionLine,
  RiSettings3Line,
} from "@remixicon/react";
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  Popover as AriaPopover,
} from "react-aria-components";
import { ThemeToggle, type ThemeMode } from "@/components/application/theme/theme-toggle";
import { Tooltip, TooltipTrigger } from "@/components/base/tooltip/tooltip";
import { releases } from "@/data/changelogData";
import { cx } from "@/utils/cx";

interface ChangelogReleaseItem {
  id: string;
  title?: string;
  shortTitle?: string;
}

export interface DashboardHelpMenuProps {
  /** Compact sidebar rail mode; shifts tooltip and popup placement outward. */
  collapsed?: boolean;
  /** Controlled theme mode for the Appearance toggle inside the popup. */
  themeValue: ThemeMode;
  /** Called when the user selects Light or Dark in Appearance. */
  onThemeChange: (mode: ThemeMode, triggerEl?: HTMLElement | null) => void;
  /** Opens the Contact / Support dialog. */
  onOpenContact?: () => void;
  /** Opens the Keyboard shortcuts modal. */
  onOpenShortcuts?: () => void;
  /** Navigates to workspace settings. */
  onOpenSettings?: () => void;
  /** Opens a specific release or the full changelog dialog (`null`). */
  onOpenChangelog?: (releaseId: string | null) => void;
  className?: string;
}

const SIDEBAR_ICON_BUTTON_CLASS = cx(
  "inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg",
  "text-foreground-icon-secondary transition-colors outline-none",
  "hover:bg-background-secondary-hover hover:text-text-primary",
  "active:bg-background-primary-active",
  "aria-expanded:bg-background-secondary-hover aria-expanded:text-text-primary",
  "focus-visible:ring-2 focus-visible:ring-border-focus-ring",
);

const MENU_ROW_CLASS = cx(
  "group flex w-full cursor-pointer items-center justify-between gap-2 rounded-2lg px-2 py-1.5 text-left outline-none",
  "text-body-medium text-text-primary transition-colors",
  "hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring",
);

export function DashboardHelpMenu({
  collapsed = false,
  themeValue,
  onThemeChange,
  onOpenContact,
  onOpenShortcuts,
  onOpenSettings,
  onOpenChangelog,
  className,
}: DashboardHelpMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const isMac =
    typeof navigator !== "undefined" &&
    navigator.platform.toUpperCase().includes("MAC");

  const recentReleases = (releases as ChangelogReleaseItem[]).slice(0, 3);

  const handleAction = (cb?: () => void) => {
    setIsOpen(false);
    cb?.();
  };

  return (
    <>
      <TooltipTrigger isDisabled={isOpen}>
        <AriaButton
          ref={triggerRef}
          aria-label="Help and resources"
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          onPress={() => setIsOpen((prev) => !prev)}
          className={cx(SIDEBAR_ICON_BUTTON_CLASS, className)}
        >
          <RiQuestionLine className="size-[18px]" aria-hidden />
        </AriaButton>
        <Tooltip placement={collapsed ? "right" : "top"}>
          Help &amp; resources
        </Tooltip>
      </TooltipTrigger>

      <AriaPopover
        triggerRef={triggerRef}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        placement={collapsed ? "right end" : "top start"}
        offset={10}
        className={cx(
          "z-110 w-[264px] select-none outline-none",
          "rounded-[14px] border border-border-button-default bg-background-primary-default p-1 shadow-dropdown",
          "transition duration-200 ease-out origin-bottom-left",
          "data-[entering]:scale-95 data-[entering]:opacity-0",
          "data-[exiting]:scale-95 data-[exiting]:opacity-0",
        )}
      >
        <AriaDialog
          aria-label="Help and resources menu"
          className="flex flex-col outline-none"
        >
          {/* Main Help & Navigation Actions */}
          <div className="flex flex-col gap-0.5">
            <AriaButton
              onPress={() => handleAction(onOpenContact)}
              className={MENU_ROW_CLASS}
            >
              <span className="flex min-w-0 items-center gap-2">
                <RiChat3Line
                  className="size-[18px] shrink-0 text-foreground-icon-secondary transition-colors group-hover:text-text-primary"
                  aria-hidden
                />
                <span className="truncate">Contact us</span>
              </span>
            </AriaButton>

            <AriaButton
              onPress={() => handleAction(onOpenShortcuts)}
              className={MENU_ROW_CLASS}
            >
              <span className="flex min-w-0 items-center gap-2">
                <RiKeyboardLine
                  className="size-[18px] shrink-0 text-foreground-icon-secondary transition-colors group-hover:text-text-primary"
                  aria-hidden
                />
                <span className="truncate">Keyboard shortcuts</span>
              </span>
              <span className="shrink-0 font-mono text-caption-1-medium text-text-tertiary">
                {isMac ? "⌘ /" : "Ctrl /"}
              </span>
            </AriaButton>

            <AriaButton
              onPress={() => handleAction(onOpenSettings)}
              className={MENU_ROW_CLASS}
            >
              <span className="flex min-w-0 items-center gap-2">
                <RiSettings3Line
                  className="size-[18px] shrink-0 text-foreground-icon-secondary transition-colors group-hover:text-text-primary"
                  aria-hidden
                />
                <span className="truncate">Preferences</span>
              </span>
              <span className="shrink-0 font-mono text-caption-1-medium text-text-tertiary">
                G then S
              </span>
            </AriaButton>
          </div>

          <div
            role="separator"
            className="-mx-1 my-1 h-px bg-border-button-default"
          />

          {/* Appearance Toggle (kept in BoardUI popup style) */}
          <div className="flex items-center justify-between gap-3 rounded-2lg px-2 py-1.5">
            <span className="flex items-center gap-2 text-body-medium text-text-primary">
              <RiPaletteLine
                className="size-[18px] shrink-0 text-foreground-icon-secondary"
                aria-hidden
              />
              <span>Appearance</span>
            </span>
            <ThemeToggle
              appearance="segmented"
              size="small"
              value={themeValue}
              onValueChange={onThemeChange}
            />
          </div>

          <div
            role="separator"
            className="-mx-1 my-1 h-px bg-border-button-default"
          />

          {/* Changelog / What's New at bottom */}
          <div className="px-0.5 pt-1 pb-0.5">
            <div className="px-2 pb-1 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
              What’s new
            </div>

            <div className="relative flex flex-col gap-0.5">
              <div
                aria-hidden
                className="pointer-events-none absolute top-[13px] bottom-[13px] left-[12px] w-px border-l border-dashed border-border-button-default"
              />

              {recentReleases.map((rel) => (
                <AriaButton
                  key={rel.id}
                  onPress={() => handleAction(() => onOpenChangelog?.(rel.id))}
                  className="group relative flex w-full cursor-pointer items-center rounded-2lg py-1.5 pr-2 pl-7 text-left text-caption-1-medium text-text-secondary transition-colors outline-none hover:bg-background-secondary-hover hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                >
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-[9.5px] size-1.5 rounded-full bg-foreground-icon-tertiary ring-[3px] ring-background-primary-default transition-colors group-hover:bg-text-primary group-hover:ring-background-secondary-hover"
                  />
                  <span className="truncate">
                    {rel.shortTitle || rel.title}
                  </span>
                </AriaButton>
              ))}

              <AriaButton
                onPress={() => handleAction(() => onOpenChangelog?.(null))}
                className="group relative flex w-full cursor-pointer items-center rounded-2lg py-1.5 pr-2 pl-7 text-left text-caption-1-semibold text-text-primary transition-colors outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-[9.5px] size-1.5 rounded-full bg-foreground-icon-tertiary ring-[3px] ring-background-primary-default transition-colors group-hover:bg-text-primary group-hover:ring-background-secondary-hover"
                />
                <span className="truncate">Full changelog</span>
              </AriaButton>
            </div>
          </div>
        </AriaDialog>
      </AriaPopover>
    </>
  );
}
