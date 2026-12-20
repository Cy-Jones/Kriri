import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function renderShortcutKeys(shortcut) {
  if (!shortcut) return null;

  if (typeof shortcut === "string" && shortcut.includes(" then ")) {
    const parts = shortcut.split(" then ");
    return (
      <span className="flex items-center gap-1 ml-1.5">
        <kbd className="h-[18px] min-w-[18px] px-1.5 flex items-center justify-center rounded-[5px] bg-zinc-100 dark:bg-white/[0.08] border border-black/10 dark:border-white/[0.12] font-mono text-[10px] text-zinc-600 dark:text-[#a1a7b1]">
          {parts[0]}
        </kbd>
        <span className="text-[10px] text-zinc-500 dark:text-[#8a8f98]">then</span>
        <kbd className="h-[18px] min-w-[18px] px-1.5 flex items-center justify-center rounded-[5px] bg-zinc-100 dark:bg-white/[0.08] border border-black/10 dark:border-white/[0.12] font-mono text-[10px] text-zinc-600 dark:text-[#a1a7b1]">
          {parts[1]}
        </kbd>
      </span>
    );
  }

  let keys = [];
  if (Array.isArray(shortcut)) {
    keys = shortcut;
  } else if (typeof shortcut === "string") {
    if (shortcut.includes(" ")) {
      keys = shortcut.split(" ").filter(Boolean);
    } else if (shortcut.startsWith("⌘") && shortcut.length > 1) {
      keys = ["⌘", shortcut.slice(1)];
    } else {
      keys = [shortcut];
    }
  }

  return (
    <span className="flex items-center gap-1 ml-1">
      {keys.map((k, idx) => (
        <kbd
          key={idx}
          className="h-[18px] min-w-[18px] px-1.5 flex items-center justify-center rounded-[5px] bg-zinc-100 dark:bg-white/[0.08] border border-black/10 dark:border-white/[0.12] font-mono text-[10px] text-zinc-600 dark:text-[#a1a7b1] leading-none select-none"
        >
          {k}
        </kbd>
      ))}
    </span>
  );
}

// Track touch pointer globally once instead of registering a MediaQueryList listener per tooltip.
let isCoarsePointer =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(pointer: coarse)").matches;

if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
  const coarseMq = window.matchMedia("(pointer: coarse)");
  const updatePointer = (e) => {
    isCoarsePointer = e.matches;
    if (isCoarsePointer) {
      hideTooltip(null);
    }
  };
  if (typeof coarseMq.addEventListener === "function") {
    coarseMq.addEventListener("change", updatePointer);
  } else if (typeof coarseMq.addListener === "function") {
    coarseMq.addListener(updatePointer);
  }
}

const DELAY_DURATION_MS = 150;
const SKIP_DELAY_DURATION_MS = 300;
const VIEWPORT_PADDING = 8;

const EMPTY_STATE = {
  visible: false,
  target: null,
  label: null,
  shortcut: undefined,
  side: "bottom",
  align: "center",
  sideOffset: 6,
};

let tooltipState = EMPTY_STATE;
let openTimer = null;
let lastCloseAt = 0;
const listeners = new Set();

function emitState() {
  for (const listener of listeners) {
    listener(tooltipState);
  }
}

function scheduleTooltip(target, opts) {
  if (!target || !opts.label || isCoarsePointer) return;

  if (openTimer !== null) {
    clearTimeout(openTimer);
    openTimer = null;
  }

  const nextState = {
    visible: true,
    target,
    label: opts.label,
    shortcut: opts.shortcut,
    side: opts.side,
    align: opts.align,
    sideOffset: opts.sideOffset,
  };

  if (tooltipState.visible || Date.now() - lastCloseAt < SKIP_DELAY_DURATION_MS) {
    tooltipState = nextState;
    emitState();
    return;
  }

  openTimer = setTimeout(() => {
    openTimer = null;
    if (!target.isConnected || isCoarsePointer) return;
    tooltipState = nextState;
    emitState();
  }, DELAY_DURATION_MS);
}

function hideTooltip(target) {
  if (openTimer !== null) {
    clearTimeout(openTimer);
    openTimer = null;
  }
  if (!tooltipState.visible) return;
  if (target && tooltipState.target && tooltipState.target !== target) return;

  lastCloseAt = Date.now();
  tooltipState = EMPTY_STATE;
  emitState();
}

function assignRef(ref, node) {
  if (typeof ref === "function") {
    ref(node);
  } else if (ref && typeof ref === "object") {
    ref.current = node;
  }
}

/**
 * Global singleton tooltip viewport. Mount once at the root layout/app so rows and
 * cards do not mount hundreds of Radix Tooltip providers, states, and effects.
 */
export function ActionTooltipViewport() {
  const [state, setState] = useState(tooltipState);
  const tooltipRef = useRef(null);

  React.useEffect(() => {
    listeners.add(setState);
    return () => {
      listeners.delete(setState);
    };
  }, []);

  React.useEffect(() => {
    if (!state.visible) return;
    const dismiss = () => hideTooltip(null);
    const onKeyDown = (e) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("pointerdown", dismiss, true);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("blur", dismiss);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", dismiss, true);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("blur", dismiss);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [state.visible]);

  useLayoutEffect(() => {
    const tip = tooltipRef.current;
    const target = state.target;
    if (!state.visible || !tip || !target || !target.isConnected) return;

    const rect = target.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = tipRect.width;
    const h = tipRect.height;
    const offset = state.sideOffset ?? 6;

    let effectiveSide = state.side || "bottom";
    if (effectiveSide === "bottom" && rect.bottom + offset + h > vh - VIEWPORT_PADDING && rect.top - offset - h >= VIEWPORT_PADDING) {
      effectiveSide = "top";
    } else if (effectiveSide === "top" && rect.top - offset - h < VIEWPORT_PADDING && rect.bottom + offset + h <= vh - VIEWPORT_PADDING) {
      effectiveSide = "bottom";
    } else if (effectiveSide === "right" && rect.right + offset + w > vw - VIEWPORT_PADDING && rect.left - offset - w >= VIEWPORT_PADDING) {
      effectiveSide = "left";
    } else if (effectiveSide === "left" && rect.left - offset - w < VIEWPORT_PADDING && rect.right + offset + w <= vw - VIEWPORT_PADDING) {
      effectiveSide = "right";
    }

    let left = 0;
    let top = 0;
    if (effectiveSide === "top" || effectiveSide === "bottom") {
      if (state.align === "start") {
        left = rect.left;
      } else if (state.align === "end") {
        left = rect.right - w;
      } else {
        left = rect.left + (rect.width - w) / 2;
      }
      left = Math.max(VIEWPORT_PADDING, Math.min(left, vw - w - VIEWPORT_PADDING));
      top = effectiveSide === "top" ? rect.top - offset - h : rect.bottom + offset;
      top = Math.max(VIEWPORT_PADDING, Math.min(top, vh - h - VIEWPORT_PADDING));
    } else {
      if (state.align === "start") {
        top = rect.top;
      } else if (state.align === "end") {
        top = rect.bottom - h;
      } else {
        top = rect.top + (rect.height - h) / 2;
      }
      top = Math.max(VIEWPORT_PADDING, Math.min(top, vh - h - VIEWPORT_PADDING));
      left = effectiveSide === "left" ? rect.left - offset - w : rect.right + offset;
      left = Math.max(VIEWPORT_PADDING, Math.min(left, vw - w - VIEWPORT_PADDING));
    }

    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
    tip.style.visibility = "visible";

    const arrow = tip.querySelector("[data-tooltip-arrow]");
    if (arrow) {
      if (effectiveSide === "top" || effectiveSide === "bottom") {
        const arrowX = Math.max(10, Math.min(w - 10, rect.left + rect.width / 2 - left));
        arrow.style.left = `${Math.round(arrowX)}px`;
        arrow.style.top = effectiveSide === "bottom" ? "-5px" : "";
        arrow.style.bottom = effectiveSide === "top" ? "-5px" : "";
        arrow.style.right = "";
        arrow.style.transform = effectiveSide === "bottom" ? "translateX(-50%) rotate(180deg)" : "translateX(-50%)";
      } else {
        const arrowY = Math.max(10, Math.min(h - 10, rect.top + rect.height / 2 - top));
        arrow.style.top = `${Math.round(arrowY)}px`;
        arrow.style.left = effectiveSide === "right" ? "-7px" : "";
        arrow.style.right = effectiveSide === "left" ? "-7px" : "";
        arrow.style.bottom = "";
        arrow.style.transform = effectiveSide === "right" ? "translateY(-50%) rotate(90deg)" : "translateY(-50%) rotate(-90deg)";
      }
    }
  });

  if (!state.visible || !state.target?.isConnected || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={tooltipRef}
      role="tooltip"
      data-state="delayed-open"
      style={{ top: -9999, left: -9999, visibility: "hidden" }}
      className="fixed z-[9999] px-2.5 py-1.5 flex items-center gap-1.5 bg-white dark:bg-[#2a2b2d] border border-black/10 dark:border-[#3c3f44] text-zinc-900 dark:text-[#e8e8e8] text-[12px] rounded-lg shadow-xl pointer-events-none select-none"
    >
      <span className="font-medium whitespace-nowrap">{state.label}</span>
      {renderShortcutKeys(state.shortcut)}
      <svg
        data-tooltip-arrow=""
        width="10"
        height="5"
        viewBox="0 0 30 10"
        preserveAspectRatio="none"
        className="absolute fill-white dark:fill-[#2a2b2d] pointer-events-none"
      >
        <polygon points="0,0 30,0 15,10" />
      </svg>
    </div>,
    document.body
  );
}

const ActionTooltip = React.forwardRef(function ActionTooltip(
  {
    children,
    label,
    shortcut,
    side = "bottom",
    align = "center",
    sideOffset = 6,
    ...rest
  },
  ref
) {
  if (!React.isValidElement(children)) {
    return children;
  }

  const childProps = children.props || {};
  const extraKeys = Object.keys(rest);

  if (!label || isCoarsePointer) {
    if (!ref && extraKeys.length === 0) {
      return children;
    }
    const passthroughProps = { ...rest };
    for (let i = 0; i < extraKeys.length; i++) {
      const k = extraKeys[i];
      if (k.startsWith("on") && typeof rest[k] === "function" && typeof childProps[k] === "function") {
        const restFn = rest[k];
        const childFn = childProps[k];
        passthroughProps[k] = (e) => {
          restFn(e);
          childFn(e);
        };
      }
    }
    if (ref) {
      const childRef = childProps.ref;
      passthroughProps.ref = childRef
        ? (node) => {
            assignRef(ref, node);
            assignRef(childRef, node);
          }
        : ref;
    }
    return React.cloneElement(children, passthroughProps);
  }

  const mergedProps = extraKeys.length > 0 ? { ...rest } : {};
  for (let i = 0; i < extraKeys.length; i++) {
    const k = extraKeys[i];
    if (k.startsWith("on") && typeof rest[k] === "function" && typeof childProps[k] === "function") {
      const restFn = rest[k];
      const childFn = childProps[k];
      mergedProps[k] = (e) => {
        restFn(e);
        childFn(e);
      };
    }
  }

  const restEnter = rest.onPointerEnter;
  const childEnter = childProps.onPointerEnter;
  mergedProps.onPointerEnter = (e) => {
    if (restEnter) restEnter(e);
    if (childEnter) childEnter(e);
    if (e.pointerType !== "touch") {
      scheduleTooltip(e.currentTarget, { label, shortcut, side, align, sideOffset });
    }
  };

  const restLeave = rest.onPointerLeave;
  const childLeave = childProps.onPointerLeave;
  mergedProps.onPointerLeave = (e) => {
    if (restLeave) restLeave(e);
    if (childLeave) childLeave(e);
    hideTooltip(e.currentTarget);
  };

  const restDown = rest.onPointerDown;
  const childDown = childProps.onPointerDown;
  mergedProps.onPointerDown = (e) => {
    if (restDown) restDown(e);
    if (childDown) childDown(e);
    hideTooltip(e.currentTarget);
  };

  const restFocus = rest.onFocus;
  const childFocus = childProps.onFocus;
  mergedProps.onFocus = (e) => {
    if (restFocus) restFocus(e);
    if (childFocus) childFocus(e);
    if (e.currentTarget?.matches?.(":focus-visible")) {
      scheduleTooltip(e.currentTarget, { label, shortcut, side, align, sideOffset });
    }
  };

  const restBlur = rest.onBlur;
  const childBlur = childProps.onBlur;
  mergedProps.onBlur = (e) => {
    if (restBlur) restBlur(e);
    if (childBlur) childBlur(e);
    hideTooltip(e.currentTarget);
  };

  if (ref) {
    const childRef = childProps.ref;
    mergedProps.ref = childRef
      ? (node) => {
          assignRef(ref, node);
          assignRef(childRef, node);
        }
      : ref;
  }

  return React.cloneElement(children, mergedProps);
});

export default ActionTooltip;
