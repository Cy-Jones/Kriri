import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SignUp } from "@clerk/react";
import { Moon, Sun } from "lucide-react";
import { syncLandingTheme, useTheme } from "@/contexts/ThemeContext";
import { getAuthPageAppearance } from "@/lib/clerkTheme";
import ClerkSignUpEnhancer from "@/components/auth/ClerkSignUpEnhancer";
import { v2RadialGlow } from "@/components/landing/v2Ui";

export default function Register() {
  const { effectiveTheme, toggleTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const containerRef = useRef(null);
  const [remountCount, setRemountCount] = useState(0);

  useEffect(() => {
    syncLandingTheme();
  }, []);

  return (
    <div
      className={`min-h-screen min-h-[100dvh] w-full flex flex-col font-sans relative overflow-x-clip selection:bg-[#FF6B35]/20 ${
        isDark ? "bg-[#0C0B0A] text-[#FAF8F5]" : "bg-white text-[#12100E]"
      }`}
      style={{ colorScheme: isDark ? "dark" : "light" }}
    >
      {/* Subtle dot grid (absolute so iOS Safari does not sample a fixed inset-0 edge bar) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: isDark
            ? "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.09) 1px, transparent 0)"
            : "radial-gradient(circle at 1px 1px, rgba(18,16,14,0.08) 1px, transparent 0)",
          backgroundSize: "28px 28px",
        }}
      />

      {/* Feathered radial coral glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-0"
        style={v2RadialGlow(isDark, 540, "50% 48%", 0.16)}
      />

      <div className="flex-1 flex flex-col px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] md:px-6 lg:px-[112px] lg:py-6 relative z-10 w-full max-w-[1440px] mx-auto">
        <div className="flex justify-between items-center w-full">
          <Link to="/" className="inline-flex items-center hover:opacity-80 transition-opacity">
            <img
              src={isDark ? "/brand/kriri-logo-dark-coral.svg" : "/brand/kriri-logo-light-coral.svg"}
              alt="kriri"
              className="h-5 w-auto"
            />
          </Link>
        </div>

        <div className="w-full flex flex-1 flex-col items-center justify-center py-5 sm:py-12">
          <div
            ref={containerRef}
            className="w-full flex items-center justify-center relative"
          >
            <ClerkSignUpEnhancer
              containerRef={containerRef}
              onResetClerk={() => setRemountCount((c) => c + 1)}
            />
            <SignUp
              key={remountCount}
              path="/register"
              routing="path"
              signInUrl="/login"
              fallbackRedirectUrl="/onboarding"
              appearance={getAuthPageAppearance({ effectiveTheme })}
            />
          </div>

          <div
            className={`mt-5 flex w-full max-w-[400px] items-center justify-between gap-4 px-1 text-[12px] ${
              isDark ? "text-[#A8A097]" : "text-[#6C635B]"
            }`}
          >
            <p className="leading-[1.4]">
              By signing up, you agree to our{" "}
              <Link
                to="/terms"
                className={`underline underline-offset-4 ${isDark ? "text-[#FAF8F5]" : "text-[#12100E]"}`}
              >
                Terms
              </Link>{" "}
              &{" "}
              <Link
                to="/privacy"
                className={`underline underline-offset-4 ${isDark ? "text-[#FAF8F5]" : "text-[#12100E]"}`}
              >
                Privacy
              </Link>
              .
            </p>
            <button
              type="button"
              onClick={(e) => toggleTheme("eclipse", e.currentTarget)}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className={`inline-flex shrink-0 items-center gap-1.5 bg-transparent border-0 shadow-none p-1 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] ${
                isDark ? "text-[#A8A097] hover:text-[#FAF8F5]" : "text-[#6C635B] hover:text-[#12100E]"
              }`}
            >
              {isDark ? <Sun size={14} strokeWidth={1.8} aria-hidden="true" /> : <Moon size={14} strokeWidth={1.8} aria-hidden="true" />}
              <span>{isDark ? "Light" : "Dark"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
