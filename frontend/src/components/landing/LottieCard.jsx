import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { LottieSvg } from "lottie-react";
import { useTheme } from "@/contexts/ThemeContext";

const RENDERER_SETTINGS = {
  preserveAspectRatio: "xMidYMid meet",
  progressiveLoad: true,
};

/**
 * Renders a theme-aware 3x Lottie JSON animation with the SVG renderer
 * (lottie-react) so text and hairlines remain crisp at any DPR or zoom level.
 *
 * - Sizes strictly by container width + aspectRatio (zero transform: scale()).
 * - Uses IntersectionObserver to play once (loop={false}) or pause offscreen
 *   (loop={true}).
 * - Respects prefers-reduced-motion by holding the specified resting frame.
 * - Keeps the resting React fallback visible until the SVG animation paints a
 *   real frame, preventing blank cards during initial fetch or theme swaps.
 */
export function LottieCard({
  lightSrc,
  darkSrc,
  aspectRatio,
  loop = false,
  restingFrame = 0,
  label,
  fallback,
  className = "",
}) {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const reduce = useReducedMotion();

  const containerRef = useRef(null);
  const lottieRef = useRef(null);
  const srcRef = useRef(isDark ? darkSrc : lightSrc);
  const prevSrcRef = useRef(srcRef.current);
  const hasSwappedThemeRef = useRef(false);
  const hasEnteredOnceRef = useRef(false);
  const lastFrameRef = useRef(0);

  const [inView, setInView] = useState(false);
  const [hasEnteredOnce, setHasEnteredOnce] = useState(false);
  const [loadedSrc, setLoadedSrc] = useState(null);
  const [readySrc, setReadySrc] = useState(null);
  const [hasPlayedSrc, setHasPlayedSrc] = useState(null);
  const [failedSrc, setFailedSrc] = useState(null);

  const src = isDark ? darkSrc : lightSrc;
  if (prevSrcRef.current !== src) {
    hasSwappedThemeRef.current = true;
    prevSrcRef.current = src;
  }
  srcRef.current = src;

  const isLoaded = loadedSrc === src;
  const isReady = readySrc === src;
  const hasPlayedOnce = hasPlayedSrc === src;
  const failed = failedSrc === src;

  // Observe container visibility; play-once cards disconnect after first entry
  useEffect(() => {
    if (reduce) return undefined;
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          hasEnteredOnceRef.current = true;
          setHasEnteredOnce(true);
          if (!loop) observer.disconnect();
        } else if (loop) {
          setInView(false);
        }
      },
      { threshold: 0.05, rootMargin: "240px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [loop, reduce]);

  const handleReady = useCallback(() => {
    const activeSrc = srcRef.current;
    const handle = lottieRef.current;
    lastFrameRef.current = 0;
    setLoadedSrc(activeSrc);

    if (!handle) return;

    if (reduce) {
      try {
        handle.seek(restingFrame);
        handle.pause();
        lastFrameRef.current = restingFrame;
      } catch {}
      setReadySrc(activeSrc);
      return;
    }

    if (!loop && hasSwappedThemeRef.current && hasEnteredOnceRef.current) {
      try {
        handle.seek(restingFrame);
        handle.pause();
        lastFrameRef.current = restingFrame;
        setHasPlayedSrc(activeSrc);
      } catch {}
      setReadySrc(activeSrc);
      return;
    }

    if (loop) {
      setReadySrc(activeSrc);
    }
  }, [loop, reduce, restingFrame]);

  const handleFrame = useCallback(
    ({ currentFrame }) => {
      const activeSrc = srcRef.current;
      lastFrameRef.current = currentFrame;
      if (currentFrame >= 1 || loop || reduce) {
        setReadySrc(activeSrc);
      }
    },
    [loop, reduce]
  );

  const handleComplete = useCallback(() => {
    const activeSrc = srcRef.current;
    if (!loop) {
      setHasPlayedSrc(activeSrc);
      setReadySrc(activeSrc);
    }
  }, [loop]);

  const handleError = useCallback(() => {
    setFailedSrc(srcRef.current);
  }, []);

  // Drive playback cleanly after ready
  useEffect(() => {
    const handle = lottieRef.current;
    if (!handle || !isLoaded) return undefined;

    if (reduce) {
      try {
        handle.seek(restingFrame);
        handle.pause();
        setReadySrc(src);
      } catch {}
      return undefined;
    }

    if (loop) {
      try {
        if (inView) {
          handle.play();
        } else {
          handle.pause();
        }
      } catch {}
      return undefined;
    }

    if (hasSwappedThemeRef.current && hasEnteredOnce) {
      try {
        handle.seek(restingFrame);
        handle.pause();
        lastFrameRef.current = restingFrame;
        setHasPlayedSrc(src);
        setReadySrc(src);
      } catch {}
      return undefined;
    }

    if ((inView || hasEnteredOnce) && !hasPlayedOnce) {
      try {
        handle.play();
      } catch {}

      const watchdog = window.setTimeout(() => {
        if (srcRef.current !== src) return;
        if (lastFrameRef.current < 1) {
          try {
            handle.seek(restingFrame);
            handle.pause();
            lastFrameRef.current = restingFrame;
            setHasPlayedSrc(src);
            setReadySrc(src);
          } catch {
            setFailedSrc(src);
          }
        }
      }, 450);

      return () => window.clearTimeout(watchdog);
    }

    return undefined;
  }, [hasEnteredOnce, hasPlayedOnce, inView, isLoaded, loop, reduce, restingFrame, src]);

  if (failed) {
    return (
      <div className={className} role="img" aria-label={label}>
        {fallback}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={label}
      className={`relative w-full overflow-hidden rounded-[16px] ${className}`}
      style={{ aspectRatio }}
    >
      {/* Keep resting HTML fallback visible until the SVG Lottie paints a real frame */}
      <div
        aria-hidden={isReady}
        className={`absolute inset-0 transition-opacity duration-200 ${
          isReady ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        {fallback}
      </div>

      <LottieSvg
        lottieRef={lottieRef}
        src={src}
        loop={reduce ? false : loop}
        autoplay={false}
        rendererSettings={RENDERER_SETTINGS}
        subscriptions={{
          ready: handleReady,
          frame: handleFrame,
          complete: handleComplete,
          error: handleError,
        }}
        className={`relative z-10 h-full w-full transition-opacity duration-200 ${
          isReady ? "opacity-100" : "opacity-0"
        }`}
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
}

export default LottieCard;
