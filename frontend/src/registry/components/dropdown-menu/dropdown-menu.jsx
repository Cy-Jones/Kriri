"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";

import * as DropdownPrimitive from "@radix-ui/react-dropdown-menu";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { motionTokens } from "@/lib/motion-tokens";
import styles from "./dropdown-menu.module.css";

/** A new trigger label rises in while the old one leaves, and the trigger width springs to the measured text instead of snapping. */
function TriggerLabel({ text }) {
  const reduced = useReducedMotion();
  const measure = useRef(null);
  const measured = useRef(null);
  const [size, setSize] = useState({ width: "auto", animate: false });
  useLayoutEffect(() => {
    const node = measure.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const current = node.textContent;
      // Only a text change morphs; the first measure and font swaps settle instantly.
      const animate = measured.current !== null && measured.current !== current;
      measured.current = current;
      setSize({
        width: Math.ceil(
          entry.borderBoxSize?.[0]?.inlineSize ?? node.offsetWidth,
        ),
        animate,
      });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <span
      className={styles.label}
      style={{
        width: typeof size.width === "number" ? `${size.width}px` : size.width,
        transition:
          size.animate && !reduced
            ? "width var(--duration-fast) var(--ease-smooth-out)"
            : "none",
      }}
    >
      <span ref={measure} className={styles.labelMeasure} aria-hidden="true">
        {text}
      </span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={text}
          className={styles.labelText}
          initial={
            reduced
              ? false
              : {
                  opacity: 0,
                  y: "0.3em",
                  filter: `blur(${motionTokens.blur.soft}px)`,
                }
          }
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={
            reduced
              ? { opacity: 0, transition: { duration: 0 } }
              : {
                  opacity: 0,
                  y: "-0.3em",
                  filter: `blur(${motionTokens.blur.subtle}px)`,
                  transition: {
                    duration: 0.15,
                    ease: [...motionTokens.ease.standard],
                  },
                }
          }
          transition={{ duration: 0.24, ease: [...motionTokens.ease.enter] }}
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function DropdownMenu({ label, items, icon }) {
  const reduced = useReducedMotion();
  const [highlight, setHighlight] = useState(null);
  const pointer = useRef(false);
  const clearTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(clearTimer.current), []);
  // Radix focuses the highlighted item (pointer or keyboard) and the content when the pointer leaves an item.
  function onMenuFocus(event) {
    const item =
      event.target instanceof HTMLElement
        ? event.target.closest('[role="menuitem"]')
        : null;
    window.clearTimeout(clearTimer.current);
    if (!item) {
      // A short grace period keeps the highlight gliding across separators and item gaps.
      clearTimer.current = window.setTimeout(
        () => setHighlight(null),
        pointer.current ? 70 : 0,
      );
      return;
    }
    const next = {
      top: item.offsetTop,
      height: item.offsetHeight,
      danger: item.dataset.tone === "danger",
    };
    const glide = pointer.current;
    setHighlight((current) => ({ ...next, glide: glide && current !== null }));
  }
  return (
    <DropdownPrimitive.Root
      onOpenChange={(open) => {
        if (open) {
          window.clearTimeout(clearTimer.current);
          setHighlight(null);
        }
      }}
    >
      <DropdownPrimitive.Trigger className={styles.trigger} type="button">
        {icon && (
          <span className={styles.triggerIcon} aria-hidden="true">
            {icon}
          </span>
        )}
        <TriggerLabel text={label} />
        <ChevronDown
          className={styles.chevron}
          size={15}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </DropdownPrimitive.Trigger>
      <DropdownPrimitive.Portal>
        <DropdownPrimitive.Content
          className={styles.menu}
          sideOffset={6}
          align="end"
          collisionPadding={12}
          loop
          onFocus={onMenuFocus}
          onPointerMoveCapture={() => {
            pointer.current = true;
          }}
          onKeyDownCapture={() => {
            pointer.current = false;
          }}
        >
          {/* One highlight glides between items for the pointer and jumps instantly for the keyboard. */}
          <span
            className={styles.highlight}
            data-tone={highlight?.danger ? "danger" : undefined}
            aria-hidden="true"
            style={{
              transform: highlight
                ? `translate3d(0, ${highlight.top}px, 0)`
                : "translate3d(0, 0, 0)",
              height: highlight ? `${highlight.height}px` : "0px",
              opacity: highlight ? 1 : 0,
              transition:
                highlight?.glide && !reduced
                  ? "transform var(--duration-quick) var(--ease-smooth-out), height var(--duration-quick) var(--ease-smooth-out), opacity var(--duration-micro) var(--ease-out), background-color var(--duration-fast) var(--ease-smooth-out)"
                  : reduced
                    ? "none"
                    : "opacity var(--duration-micro) var(--ease-out)",
            }}
          />
          {items.map((item, index) => (
            <Fragment key={item.label}>
              {item.separatorBefore && (
                <DropdownPrimitive.Separator className={styles.separator} />
              )}
              <DropdownPrimitive.Item
                className={[
                  styles.item,
                  item.destructive ? styles.destructive : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                data-tone={item.destructive ? "danger" : undefined}
                style={{ "--i": index }}
                disabled={item.disabled}
                onSelect={item.onSelect}
              >
                {item.icon && (
                  <span className={styles.icon} aria-hidden="true">
                    {item.icon}
                  </span>
                )}
                {item.label}
              </DropdownPrimitive.Item>
            </Fragment>
          ))}
        </DropdownPrimitive.Content>
      </DropdownPrimitive.Portal>
    </DropdownPrimitive.Root>
  );
}

export default DropdownMenu;
