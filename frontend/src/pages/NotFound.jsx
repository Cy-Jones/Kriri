import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useUser } from "@clerk/react";
import { RiArrowLeftLine } from "@remixicon/react";
import { Query } from "@lucasmarkes/hairline/react";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { syncLandingTheme, useTheme } from "@/contexts/ThemeContext";
import { AnimatedCounter } from "@/registry/components/animated-counter/animated-counter";
import { v2RadialGlow } from "@/components/landing/v2Ui";

export default function NotFound() {
  const navigate = useNavigate();
  const { isSignedIn } = useUser();
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const [counterValue, setCounterValue] = useState(0);

  useEffect(() => {
    syncLandingTheme();
    const timer = setTimeout(() => setCounterValue(404), 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className={cx(
        "h-screen max-h-[100dvh] w-full flex flex-col justify-between relative overflow-hidden font-sans",
        isDark ? "bg-[#0C0B0A] text-[#FAF8F5]" : "bg-white text-[#12100E]"
      )}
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

      {/* Feathered radial coral glow behind figure */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-0"
        style={v2RadialGlow(isDark, 460, "50% 42%", 0.18)}
      />

      <header className="relative z-10 w-full max-w-[1440px] mx-auto px-4 md:px-6 lg:px-[112px] pt-[max(1rem,env(safe-area-inset-top))] pb-4 flex items-center justify-between shrink-0">
        <Link to="/" className="inline-flex items-center hover:opacity-80 transition-opacity" title="Kriri Home">
          <img
            src={isDark ? "/brand/kriri-logo-dark-coral.svg" : "/brand/kriri-logo-light-coral.svg"}
            alt="kriri"
            className="h-5 w-auto"
          />
        </Link>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-2 max-w-2xl mx-auto text-center">
        <div
          className="w-[180px] h-[145px] sm:w-[230px] sm:h-[180px] lg:w-[260px] lg:h-[205px] relative flex items-center justify-center mb-3"
          title="Interactive isometric question mark"
        >
          <Query
            theme={isDark ? "dark" : "light"}
            intensity={0.75}
            play={true}
            className={cx("w-full h-full", isDark ? "text-[#FAF8F5]" : "text-[#12100E]")}
          />
        </div>

        <div className="flex flex-col items-center gap-2.5 w-full">
          <div className="flex items-center justify-center gap-3.5 sm:gap-4">
            <span className="text-[32px] sm:text-[44px] lg:text-[52px] font-extrabold tracking-[-0.03em] flex items-center">
              <AnimatedCounter value={counterValue} />
            </span>
            <span className={cx("h-7 sm:h-9 w-px", isDark ? "bg-[#2A2521]" : "bg-[#EAE4DC]")} />
            <h1 className="text-[20px] sm:text-[24px] lg:text-[28px] font-bold tracking-[-0.02em] text-left">
              Page not found
            </h1>
          </div>

          <p className={cx("text-[13px] sm:text-[14px] leading-relaxed max-w-md mt-1", isDark ? "text-[#A8A097]" : "text-[#5D544C]")}>
            The page you’re looking for doesn’t exist, has been removed, or is temporarily unavailable.
          </p>
        </div>

        <div className="flex items-center justify-center mt-6">
          <Button
            variant="secondary"
            size="medium"
            leadingIcon={RiArrowLeftLine}
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate(isSignedIn ? "/dashboard" : "/");
              }
            }}
            className={cx(
              "rounded-full px-5 h-10 !shadow-none focus-visible:ring-[#FF6B35]",
              isDark
                ? "!bg-[#151311] !border-[#2A2521] !text-[#FAF8F5] hover:!bg-[#1E1A17]"
                : "!bg-white !border-[#EAE4DC] !text-[#12100E] hover:!bg-[#FAF7F3]"
            )}
          >
            Go back
          </Button>
        </div>
      </main>

      <div className="h-[max(1.5rem,env(safe-area-inset-bottom))] relative z-10 shrink-0" />
    </div>
  );
}
