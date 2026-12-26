import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SignUp } from "@clerk/react";
import { syncLandingTheme } from "../contexts/ThemeContext";
import { getAuthPageAppearance } from "../lib/clerkTheme";
import ClerkSignUpEnhancer from "../components/auth/ClerkSignUpEnhancer";

export default function Register() {
  const containerRef = useRef(null);
  const [remountCount, setRemountCount] = useState(0);

  useEffect(() => {
    syncLandingTheme();
  }, []);

  const defaultView =
    typeof window !== "undefined"
      ? localStorage.getItem("kriri-default-view") || "dashboard"
      : "dashboard";

  return (
    <div
      className="dark min-h-screen w-full bg-[#08090a] flex flex-col text-white font-sans relative overflow-x-hidden"
      style={{ colorScheme: "dark" }}
    >
      {/* Background Dot Grid */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.035] z-0"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)`,
          backgroundSize: "28px 28px",
        }}
      />

      {/* Main Centered Column */}
      <div className="flex-1 flex flex-col p-4 sm:p-6 lg:px-8 lg:py-6 relative z-10 w-full max-w-7xl mx-auto justify-between">
        {/* Header */}
        <div className="flex justify-between items-center w-full">
          <Link
            to="/"
            className="flex items-center gap-3 transition-transform hover:opacity-80"
          >
            <img src="/brand/kriri-logo-dark-coral.svg" alt="kriri" className="h-5 w-auto" />
          </Link>
        </div>

        {/* Centered Clerk Pre-built SignUp Component with Username Availability Enhancer */}
        <div
          ref={containerRef}
          className="w-full flex items-center justify-center my-auto py-8 sm:py-12 relative"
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
            appearance={getAuthPageAppearance()}
          />
        </div>

        {/* Subtle legal consent notice matching Clerk SignUp */}
        <p className="w-full text-center text-xs text-zinc-400 pb-2">
          By creating an account, you agree to our{" "}
          <Link to="/terms" className="text-zinc-200 underline underline-offset-4 hover:text-white">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link to="/privacy" className="text-zinc-200 underline underline-offset-4 hover:text-white">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
