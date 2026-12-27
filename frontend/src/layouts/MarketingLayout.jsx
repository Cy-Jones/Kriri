import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { syncLandingTheme, useTheme } from "@/contexts/ThemeContext";
import { V2Header } from "@/components/landing/V2Header";
import { Footer } from "@/components/landing/Footer";

export default function MarketingLayout() {
  const location = useLocation();
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";

  useEffect(() => {
    window.scrollTo(0, 0);
    syncLandingTheme();
  }, [location.pathname]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`min-h-screen w-full overflow-x-clip font-sans selection:bg-[#FF6B35]/20 flex flex-col ${
          isDark ? "bg-[#0C0B0A] text-[#FAF8F5]" : "bg-white text-[#12100E]"
        }`}
        style={{ colorScheme: isDark ? "dark" : "light" }}
      >
        <V2Header />

        <main className="flex-1 w-full">
          <Outlet />
        </main>

        <Footer />
      </div>
    </MotionConfig>
  );
}
