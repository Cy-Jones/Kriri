"use client";
// @beui/breadcrumb (https://beui.dev/components/motion/breadcrumb)

import { ChevronRight, Ellipsis } from "lucide-react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useIsPresent,
  useReducedMotion,
} from "motion/react";
import {
  Children,
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  MorphPopover,
  MorphPopoverContent,
  MorphPopoverTrigger,
} from "@/components/motion/popover-morph";
import { useHoverCapable } from "@/lib/hooks/use-hover-capable";
import { EASE_OUT, SPRING_LAYOUT } from "@/lib/ease";
import { useMessages } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Default accessible labels for Animated Breadcrumb. */
export const breadcrumbMessages = {
  label: "Breadcrumb",
  showHidden: "Show hidden paths",
};

const BreadcrumbLabels = createContext(undefined);

function useBreadcrumbMessages() {
  return useMessages("breadcrumb", breadcrumbMessages, useContext(BreadcrumbLabels));
}

/** Navigation landmark for breadcrumb path transitions. */
export function Breadcrumb({ className, children, labels, ...props }) {
  const id = useId();
  const t = useMessages("breadcrumb", breadcrumbMessages, labels);
  return (
    <nav aria-label={t("label")} {...props} className={cn("min-w-0", className)}>
      <BreadcrumbLabels.Provider value={labels}>
        <LayoutGroup id={id}>{children}</LayoutGroup>
      </BreadcrumbLabels.Provider>
    </nav>
  );
}

/** Pass keyed BreadcrumbItems directly so entering and leaving routes animate. */
export function BreadcrumbList({
  className,
  children,
  maxItems = 4,
  overflowLabel,
  ...props
}) {
  const items = Children.toArray(children);
  const limit = Number.isFinite(maxItems) ? Math.max(3, Math.floor(maxItems)) : 4;
  const collapse = maxItems !== Infinity && items.length > limit;
  const tailCount = limit - 2;
  const visible = collapse
    ? [
        items[0],
        <BreadcrumbItem key="breadcrumb-overflow">
          <BreadcrumbSeparator />
          <BreadcrumbEllipsis label={overflowLabel}>
            {items.slice(1, -tailCount)}
          </BreadcrumbEllipsis>
        </BreadcrumbItem>,
        ...items.slice(-tailCount),
      ]
    : items;

  return (
    <ol
      {...props}
      className={cn(
        "relative flex flex-wrap items-center gap-x-0.5 gap-y-0.5 text-[12px] leading-tight",
        className,
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {visible}
      </AnimatePresence>
    </ol>
  );
}

/** Use a stable route key; place optional BreadcrumbSeparator inside this item. */
export const BreadcrumbItem = forwardRef(function BreadcrumbItem(
  { className, style, children, ...props },
  ref,
) {
  const reduce = useReducedMotion();
  const present = useIsPresent();
  const itemRef = useRef(null);

  useLayoutEffect(() => {
    const item = itemRef.current;
    if (!item || !present) return;
    const measure = () => {
      item.style.setProperty(
        "--breadcrumb-exit-width",
        `${item.getBoundingClientRect().width}px`,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(item);
    return () => observer.disconnect();
  }, [present]);

  const hidden = { opacity: 0, y: reduce ? 0 : 6 };

  return (
    <motion.li
      ref={(node) => {
        itemRef.current = node;
        if (typeof ref === "function") return ref(node);
        if (ref) ref.current = node;
      }}
      layout={reduce ? false : "position"}
      initial={hidden}
      animate={{ opacity: 1, y: 0 }}
      exit={hidden}
      transition={{ duration: 0.2, ease: EASE_OUT, layout: SPRING_LAYOUT }}
      {...props}
      inert={!present}
      aria-hidden={!present || undefined}
      style={{
        ...style,
        minWidth: present ? style?.minWidth : "var(--breadcrumb-exit-width)",
        pointerEvents: present ? style?.pointerEvents : "none",
      }}
      className={cn(
        "relative inline-flex min-w-0 max-w-full items-center gap-0.5",
        className,
      )}
    >
      {children}
    </motion.li>
  );
});

export function BreadcrumbLink({ className, render, ...props }) {
  const linkProps = {
    ...props,
    className: cn(
      "inline-flex min-h-6 sm:min-h-7 min-w-0 items-center gap-1 rounded-full px-2 font-medium text-muted-foreground transition-colors duration-150 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 [&>svg]:size-3 [&>svg]:shrink-0 cursor-pointer",
      className,
    ),
  };
  return render ? render(linkProps) : <a {...linkProps} />;
}

export function BreadcrumbPage({ className, children, ...props }) {
  return (
    <span
      {...props}
      aria-current="page"
      className={cn(
        "relative isolate inline-flex min-h-6 sm:min-h-7 min-w-0 items-center gap-1 rounded-full px-2 font-medium text-foreground [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-3 [&>svg]:shrink-0",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Decorative separator, placed inside the following BreadcrumbItem. */
export function BreadcrumbSeparator({ className, children, ...props }) {
  return (
    <span
      {...props}
      aria-hidden="true"
      data-breadcrumb-separator=""
      className={cn(
        "inline-flex shrink-0 items-center text-muted-foreground/50 [&>svg]:size-3 rtl:rotate-180",
        className,
      )}
    >
      {children ?? <ChevronRight />}
    </span>
  );
}

/** Hover/click disclosure with keyboard access to collapsed ancestor paths. */
export function BreadcrumbEllipsis({ children, className, label }) {
  const t = useBreadcrumbMessages();
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState({
    align: "start",
    side: "bottom",
    width: 224,
  });
  const canHover = useHoverCapable();
  const present = useIsPresent();
  const trigger = useRef(null);
  const panel = useRef(null);
  const focusOnOpen = useRef(false);
  const closeTimer = useRef(null);

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      const right = window.innerWidth - rect.left - 8;
      const left = rect.right - 8;
      const align = right < 224 && left > right ? "end" : "start";
      const below = window.innerHeight - rect.bottom;
      setPlacement({
        align,
        side: below < 280 && rect.top > below ? "top" : "bottom",
        width: Math.max(32, Math.min(224, align === "start" ? right : left)),
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [open]);

  const cancelClose = () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const leave = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      if (
        !panel.current?.contains(document.activeElement) &&
        document.activeElement !== trigger.current
      ) {
        setOpen(false);
      }
    }, 160);
  };

  useEffect(
    () => () => {
      if (closeTimer.current !== null) clearTimeout(closeTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    const onFocus = (event) => {
      if (
        event.target instanceof Node &&
        event.target !== trigger.current &&
        !panel.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, [open]);

  return (
    <MorphPopover
      open={open && present}
      onOpenChange={setOpen}
      className={cn(className)}
    >
      <span
        onPointerEnter={(event) => {
          cancelClose();
          if (canHover && event.pointerType === "mouse") {
            focusOnOpen.current = false;
            setOpen(true);
          }
        }}
        onPointerLeave={leave}
      >
        <MorphPopoverTrigger>
          <button
            ref={trigger}
            type="button"
            aria-label={label ?? t("showHidden")}
            className="inline-flex size-6 sm:size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.08] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                focusOnOpen.current = true;
                setOpen(true);
                panel.current?.querySelector("a[href],button")?.focus();
              }
            }}
          >
            <Ellipsis aria-hidden="true" className="size-3.5" />
          </button>
        </MorphPopoverTrigger>
        <MorphPopoverContent
          align={placement.align}
          side={placement.side}
          sideOffset={6}
          className="p-2"
        >
          <BreadcrumbOverflowPaths
            ref={panel}
            style={{ width: placement.width - 18 }}
            focusOnOpen={focusOnOpen}
            onPointerEnter={() => {
              cancelClose();
              setOpen(true);
            }}
            onPointerLeave={leave}
            onClick={(event) => {
              if (event.target.closest("a[href],button")) setOpen(false);
            }}
          >
            {children}
          </BreadcrumbOverflowPaths>
        </MorphPopoverContent>
      </span>
    </MorphPopover>
  );
}

const BreadcrumbOverflowPaths = forwardRef(function BreadcrumbOverflowPaths(
  { focusOnOpen, ...props },
  ref,
) {
  const localRef = useRef(null);

  useLayoutEffect(() => {
    if (!focusOnOpen.current) return;
    const focusFirst = () =>
      localRef.current?.querySelector("a[href],button")?.focus();
    focusFirst();
    const frame = requestAnimationFrame(() => {
      focusFirst();
      focusOnOpen.current = false;
    });
    return () => cancelAnimationFrame(frame);
  }, [focusOnOpen]);

  return (
    <ol
      {...props}
      ref={(node) => {
        localRef.current = node;
        if (typeof ref === "function") return ref(node);
        if (ref) ref.current = node;
      }}
      className="flex max-h-64 flex-col gap-0.5 overflow-y-auto [&>li]:w-full [&_a]:w-full [&_a]:justify-start [&_a]:py-1 [&_a]:[overflow-wrap:anywhere] [&_button]:w-full [&_button]:justify-start [&_button]:text-left [&_button]:py-1 [&_button]:[overflow-wrap:anywhere] [&_[data-breadcrumb-separator]]:hidden"
    />
  );
});
