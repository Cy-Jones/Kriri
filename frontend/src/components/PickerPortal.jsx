import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "@/utils/cx";

const VIEWPORT_MARGIN = 12;
const DEFAULT_OFFSET = 8;

/**
 * Shared floating portal for Kriri picker popovers.
 *
 * Mounts an invisible marker inside the caller's trigger wrapper to measure the
 * anchor rect, then portals the dropdown panel into the active BoardUI
 * `<AriaModal>` (`[data-kriri-modal-portal="true"]`, which has `inert: false`
 * and `overflow: visible`) when inside a modal, or `document.body` otherwise.
 * Computes fixed coordinates relative to the portal container's containing block
 * so menus stay pixel-aligned, never clip, and remain 100% interactive.
 */
export default function PickerPortal({
  children,
  onClose,
  align = "left",
  placement = "bottom",
  offset = DEFAULT_OFFSET,
  className = "",
  popoverRef: externalRef,
  isMobile: controlledMobile,
}) {
  const markerRef = useRef(null);
  const internalRef = useRef(null);
  const panelRef = externalRef || internalRef;

  const [detectedMobile, setDetectedMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );
  const isMobile = controlledMobile !== undefined ? controlledMobile : detectedMobile;

  const [portalTarget, setPortalTarget] = useState(null);
  const [coords, setCoords] = useState(null);
  const [mobileOrigin, setMobileOrigin] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (controlledMobile !== undefined) return;
    const handleResize = () => setDetectedMobile(window.innerWidth < 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [controlledMobile]);

  useLayoutEffect(() => {
    if (typeof document === "undefined") return;
    const anchor = markerRef.current?.parentElement;
    // AriaModal (NOT AriaModalOverlay) is the outermost non-inert element in
    // React Aria's modal tree AND has overflow: visible (Dialog has overflow: clip).
    const modalPortal = anchor?.closest('[data-kriri-modal-portal="true"]');
    setPortalTarget(modalPortal || document.body);
  }, []);

  const updatePosition = useCallback(() => {
    if (!portalTarget) return;

    // When portaled into a transformed ancestor (like AriaModal), `position: fixed`
    // is relative to that ancestor's bounding box rather than the viewport.
    const isBody = portalTarget === document.body;
    const containerRect = isBody
      ? { top: 0, left: 0 }
      : portalTarget.getBoundingClientRect();

    if (isMobile) {
      setMobileOrigin({
        top: Math.round(-containerRect.top),
        left: Math.round(-containerRect.left),
      });
      return;
    }

    const anchor = markerRef.current?.parentElement;
    const panel = panelRef.current;
    if (!anchor || !panel) return;

    const anchorRect = anchor.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const panelWidth = panelRect.width || 240;
    const panelHeight = panelRect.height || 200;

    // Horizontal positioning in viewport coordinates, clamped inside viewport
    let viewLeft =
      align === "right"
        ? anchorRect.right - panelWidth
        : anchorRect.left;

    if (viewLeft + panelWidth > vw - VIEWPORT_MARGIN) {
      viewLeft = vw - VIEWPORT_MARGIN - panelWidth;
    }
    if (viewLeft < VIEWPORT_MARGIN) {
      viewLeft = VIEWPORT_MARGIN;
    }

    // Vertical positioning with automatic flip when space is tight
    const spaceBelow = vh - anchorRect.bottom - offset - VIEWPORT_MARGIN;
    const spaceAbove = anchorRect.top - offset - VIEWPORT_MARGIN;

    let resolvedPlacement = placement;
    if (placement === "bottom" && panelHeight > spaceBelow && spaceAbove > spaceBelow) {
      resolvedPlacement = "top";
    } else if (placement === "top" && panelHeight > spaceAbove && spaceBelow > spaceAbove) {
      resolvedPlacement = "bottom";
    }

    let viewTop =
      resolvedPlacement === "top"
        ? anchorRect.top - panelHeight - offset
        : anchorRect.bottom + offset;

    if (viewTop + panelHeight > vh - VIEWPORT_MARGIN) {
      viewTop = Math.max(VIEWPORT_MARGIN, vh - VIEWPORT_MARGIN - panelHeight);
    }
    if (viewTop < VIEWPORT_MARGIN) {
      viewTop = VIEWPORT_MARGIN;
    }

    const maxHeight = Math.max(
      140,
      resolvedPlacement === "top"
        ? Math.min(vh - VIEWPORT_MARGIN * 2, anchorRect.top - offset - VIEWPORT_MARGIN)
        : Math.min(vh - VIEWPORT_MARGIN * 2, vh - anchorRect.bottom - offset - VIEWPORT_MARGIN)
    );

    setCoords({
      top: Math.round(viewTop - containerRect.top),
      left: Math.round(viewLeft - containerRect.left),
      maxHeight: Math.round(maxHeight),
      placement: resolvedPlacement,
    });
  }, [isMobile, portalTarget, align, placement, offset, panelRef]);

  useLayoutEffect(() => {
    if (!portalTarget) return;
    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    const panel = panelRef.current;
    let observer;
    if (typeof ResizeObserver !== "undefined" && panel) {
      observer = new ResizeObserver(updatePosition);
      observer.observe(panel);
    }
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [portalTarget, updatePosition, panelRef]);

  useEffect(() => {
    if (!onClose) return;
    function handlePointerDown(event) {
      const panel = panelRef.current;
      const anchor = markerRef.current?.parentElement;
      if (panel && panel.contains(event.target)) return;
      if (anchor && anchor.contains(event.target)) return;
      onClose();
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [onClose, panelRef]);

  const portalNode = isMobile ? (
    <div
      data-kriri-picker-portal="true"
      style={{
        position: "fixed",
        top: `${mobileOrigin.top}px`,
        left: `${mobileOrigin.left}px`,
        width: "100vw",
        height: "100vh",
      }}
      className="z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in-0 duration-150"
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        ref={panelRef}
        data-kriri-picker-portal="true"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className={cx("max-w-[calc(100vw-32px)] max-h-[calc(100vh-48px)]", className)}
      >
        {children}
      </div>
    </div>
  ) : (
    <div
      ref={panelRef}
      data-kriri-picker-portal="true"
      data-placement={coords?.placement || placement}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: "fixed",
        top: coords ? `${coords.top}px` : "-9999px",
        left: coords ? `${coords.left}px` : "-9999px",
        maxHeight: coords ? `${coords.maxHeight}px` : undefined,
        visibility: coords ? "visible" : "hidden",
      }}
      className={cx("z-[120] max-w-[calc(100vw-24px)]", className)}
    >
      {children}
    </div>
  );

  return (
    <>
      <span ref={markerRef} aria-hidden="true" className="hidden" />
      {portalTarget ? createPortal(portalNode, portalTarget) : null}
    </>
  );
}
