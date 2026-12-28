import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/base/buttons/button";
import { isAppRoute, useTheme } from "@/contexts/ThemeContext";
import { getCookieConsent, setCookieConsent } from "@/lib/posthog";

const HIDDEN_PUBLIC_PATHS = new Set(["/sso-callback", "/onboarding"]);

export function CookieConsentBanner() {
  const location = useLocation();
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const [consent, setConsent] = useState(() => getCookieConsent());
  const [forceOpen, setForceOpen] = useState(false);

  useEffect(() => {
    const syncConsent = () => setConsent(getCookieConsent());
    const handleOpen = () => setForceOpen(true);
    window.addEventListener("kriri-cookie-consent-changed", syncConsent);
    window.addEventListener("kriri-cookie-consent-open", handleOpen);
    window.addEventListener("storage", syncConsent);
    return () => {
      window.removeEventListener("kriri-cookie-consent-changed", syncConsent);
      window.removeEventListener("kriri-cookie-consent-open", handleOpen);
      window.removeEventListener("storage", syncConsent);
    };
  }, []);

  if (
    (consent !== null && !forceOpen) ||
    isAppRoute(location.pathname) ||
    HIDDEN_PUBLIC_PATHS.has(location.pathname)
  ) {
    return null;
  }

  const handleChoice = (choice) => {
    const saved = setCookieConsent(choice);
    setConsent(saved);
    setForceOpen(false);
  };

  const buttonClasses = isDark
    ? "flex-1 sm:flex-none min-w-[104px] justify-center !rounded-lg !border !border-[#3A342E] !bg-[#221F1C] !text-[#FAF8F5] hover:!border-[#FF6B35]/60 hover:!bg-[#2B2622] focus-visible:!ring-2 focus-visible:!ring-[#FF6B35] focus-visible:!ring-offset-2 focus-visible:!ring-offset-[#161412]"
    : "flex-1 sm:flex-none min-w-[104px] justify-center !rounded-lg !border !border-[#DCD2C8] !bg-[#FAF7F4] !text-[#12100E] hover:!border-[#FF6B35]/60 hover:!bg-[#F3EDE7] focus-visible:!ring-2 focus-visible:!ring-[#FF6B35] focus-visible:!ring-offset-2 focus-visible:!ring-offset-white";

  return (
    <aside
      role="region"
      aria-label="Cookie consent"
      className={`fixed inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-[440px] z-[90] rounded-2xl border p-4 sm:p-5 font-sans shadow-lg transition-colors ${
        isDark
          ? "bg-[#161412]/95 border-[#2A2521] text-[#FAF8F5] backdrop-blur-md shadow-black/40"
          : "bg-white/95 border-[#EAE2DA] text-[#12100E] backdrop-blur-md shadow-[#12100E]/10"
      }`}
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <h2
            className={`text-[14px] font-semibold tracking-[-0.01em] ${
              isDark ? "text-[#FAF8F5]" : "text-[#12100E]"
            }`}
          >
            Cookie preferences
          </h2>
          <p
            className={`text-[13px] leading-[1.5] ${
              isDark ? "text-[#A8A097]" : "text-[#6C635B]"
            }`}
          >
            We use essential cookies to keep sign-in working. Optional analytics
            (PostHog) stays in cookieless, memory-only mode unless you accept.
            Read our{" "}
            <Link
              to="/privacy"
              className={`font-medium underline underline-offset-2 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] ${
                isDark
                  ? "text-[#FF8A5C] hover:text-[#FFA37E]"
                  : "text-[#C94414] hover:text-[#A3360E]"
              }`}
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>

        <div className="flex items-center gap-2.5 sm:justify-end">
          <Button
            variant="secondary"
            size="small"
            onClick={() => handleChoice("rejected")}
            className={buttonClasses}
          >
            Reject
          </Button>
          <Button
            variant="secondary"
            size="small"
            onClick={() => handleChoice("accepted")}
            className={buttonClasses}
          >
            Accept
          </Button>
        </div>
      </div>
    </aside>
  );
}

export default CookieConsentBanner;
