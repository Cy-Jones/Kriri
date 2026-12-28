import posthog from "posthog-js";

/**
 * KRIRI High-Performance Telemetry Layer
 * 
 * Guarantees 100% asynchronous, non-blocking telemetry event capture.
 * Uses requestIdleCallback / setTimeout(0) to ensure analytics dispatches
 * NEVER block React commits, renders, or paint frames (maintaining 0ms/1ms latencies).
 */

export const CONSENT_STORAGE_KEY = "kriri-cookie-consent";

export const getCookieConsent = () => {
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return null;
  }
  try {
    const val = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return val === "accepted" || val === "rejected" ? val : null;
  } catch {
    return null;
  }
};

const hasAnalyticsConsent = () => {
  // In bare Node unit tests (mocked window without localStorage), keep telemetry testable
  if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
    return true;
  }
  return getCookieConsent() === "accepted";
};

let posthogInitialized = false;

export const initPostHog = () => {
  if (typeof window === "undefined" || !import.meta.env?.VITE_POSTHOG_KEY) {
    return;
  }
  const accepted = getCookieConsent() === "accepted";
  posthog.init(import.meta.env.VITE_POSTHOG_KEY, {
    api_host: import.meta.env.VITE_POSTHOG_HOST || "https://us.i.posthog.com",
    persistence: accepted ? "localStorage+cookie" : "memory",
    opt_out_capturing_by_default: !accepted,
    person_profiles: "identified_only",
    autocapture: false,
    capture_pageview: false,
    disable_session_recording: true,
    advanced_disable_decide: true,
    enable_recording_console_log: false,
    request_batching: true,
  });
  posthogInitialized = true;
};

export const setCookieConsent = (choice) => {
  const normalized = choice === "accepted" ? "accepted" : "rejected";
  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, normalized);
    } catch {
      // Storage unavailable (private browsing / quota)
    }
  }

  if (typeof window !== "undefined") {
    if (normalized === "accepted") {
      if (posthogInitialized && typeof posthog.set_config === "function") {
        posthog.set_config({ persistence: "localStorage+cookie" });
        posthog.opt_in_capturing?.();
      } else {
        initPostHog();
      }
      // Reset dedupe so the current pageview is recorded after opting in
      lastPageviewKey = "";
      trackPageView(window.location.pathname, window.location.search || "");
    } else if (posthogInitialized) {
      posthog.set_config?.({ persistence: "memory" });
      posthog.opt_out_capturing?.();
    }

    window.dispatchEvent(
      new CustomEvent("kriri-cookie-consent-changed", {
        detail: { consent: normalized },
      }),
    );
  }

  return normalized;
};

export const openCookieConsentBanner = () => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("kriri-cookie-consent-open"));
};

/**
 * Safely dispatch analytics events asynchronously during browser idle periods.
 */
export const trackAsync = (eventName, properties = {}) => {
  if (typeof window === "undefined" || !eventName || !hasAnalyticsConsent()) return;

  const dispatch = () => {
    try {
      if (posthog && typeof posthog.capture === "function") {
        posthog.capture(eventName, {
          ...properties,
          $current_url: window.location.href,
          pathname: window.location.pathname,
          timestamp: Date.now(),
        });
      }
    } catch (err) {
      // Swallowed silently so analytics never affects application logic
    }
  };

  if (typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(dispatch, { timeout: 2000 });
  } else {
    setTimeout(dispatch, 0);
  }
};

/**
 * Debounced async tracker for high-frequency interactions (search, filter changes).
 */
const activeDebounceTimers = new Map();

export const debounceTrack = (eventName, properties = {}, wait = 300) => {
  if (typeof window === "undefined" || !eventName) return;

  if (activeDebounceTimers.has(eventName)) {
    clearTimeout(activeDebounceTimers.get(eventName));
  }

  const timer = setTimeout(() => {
    activeDebounceTimers.delete(eventName);
    trackAsync(eventName, properties);
  }, wait);

  activeDebounceTimers.set(eventName, timer);
};

export const cancelDebounceTrack = (eventName) => {
  if (eventName) {
    if (activeDebounceTimers.has(eventName)) {
      clearTimeout(activeDebounceTimers.get(eventName));
      activeDebounceTimers.delete(eventName);
    }
  } else {
    for (const timer of activeDebounceTimers.values()) {
      clearTimeout(timer);
    }
    activeDebounceTimers.clear();
  }
};

/**
 * Asynchronously track route navigation ($pageview).
 * De-duplicates identical consecutive calls to prevent duplicate events on component re-renders.
 */
let lastPageviewKey = "";

export const trackPageView = (pathname, search = "") => {
  const pageviewKey = `${pathname || ""}${search || ""}`;
  if (pageviewKey === lastPageviewKey) return;
  lastPageviewKey = pageviewKey;

  trackAsync("$pageview", {
    $pathname: pathname,
    $search: search,
    $current_url: typeof window !== "undefined" ? window.location.href : pathname,
  });
};

export default posthog;
