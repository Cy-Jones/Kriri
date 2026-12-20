/** Selector for controls that can usually accept keyboard focus. */
export const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled):not([type='hidden'])",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** Return elements inside `container` reachable via Tab, in DOM order. */
export function focusablesIn(container) {
  return Array.from(container?.querySelectorAll(FOCUSABLE_SELECTOR) ?? []).filter(
    (element) => element.tabIndex >= 0 && !element.closest("[inert]"),
  );
}

/** Focus the first tabbable element in `panel`, or the panel itself. */
export function focusFirstIn(panel) {
  (focusablesIn(panel)[0] ?? panel)?.focus({ preventScroll: true });
}

/** Keep Tab navigation inside `panel`. */
export function cycleTab(event, panel) {
  if (event.key !== "Tab" || !panel) return;
  const elements = focusablesIn(panel);
  const first = elements[0];
  const last = elements[elements.length - 1];
  const active = document.activeElement;
  if (!first || !last) {
    event.preventDefault();
    panel.focus({ preventScroll: true });
  } else if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
