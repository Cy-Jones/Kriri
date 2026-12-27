import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RiCloseLine, RiMenuLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { V2ButtonLink, V2_EASE } from "@/components/landing/v2Ui";
import { cx } from "@/utils/cx";
import { useTheme } from "@/contexts/ThemeContext";

const NAV_LINKS = [
  { label: "Features", href: "/features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Changelog", href: "/changelog" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export function V2Header() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const location = useLocation();
  const reduce = useReducedMotion();
  const drawerId = useId();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const headerRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (e) => {
      if (!headerRef.current?.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [menuOpen]);

  const logoSrc = isDark
    ? "/brand/kriri-logo-dark-coral.svg"
    : "/brand/kriri-logo-light-coral.svg";

  return (
    <>
      {/* Solid keyed top-edge strip forces Safari 26 Liquid Glass to re-sample on mode toggle */}
      <div
        key={isDark ? "chrome-dark" : "chrome-light"}
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-[60] pointer-events-none"
        style={{
          height: "max(2px, env(safe-area-inset-top))",
          backgroundColor: isDark ? "#0C0B0A" : "#FFFFFF",
        }}
      />
      <header
        ref={headerRef}
        className={`sticky top-0 z-50 w-full pt-[env(safe-area-inset-top)] ${
          scrolled || menuOpen
            ? isDark
              ? "bg-[#0C0B0A] md:bg-[#0C0B0A]/95 md:backdrop-blur-md border-b border-[#2A2521]"
              : "bg-white md:bg-white/95 md:backdrop-blur-md border-b border-[#EAE2DA]"
            : isDark
              ? "bg-[#0C0B0A] border-b border-transparent"
              : "bg-white border-b border-transparent"
        }`}
      >
      <div className="mx-auto flex h-[54px] md:h-[64px] lg:h-[72px] w-full max-w-[1440px] items-center justify-between px-4 md:px-6 lg:px-[112px]">
        <Link
          to="/"
          aria-label="Kriri home"
          className="inline-flex shrink-0 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] rounded-full py-1"
        >
          <img src={logoSrc} alt="kriri" className="h-5 w-auto block" />
        </Link>

        {/* Desktop & Tablet navigation — static for LCP */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6 lg:gap-8">
          {NAV_LINKS.map((link) => {
            const active = location.pathname === link.href;
            return (
              <Link
                key={link.href}
                to={link.href}
                aria-current={active ? "page" : undefined}
                className={`relative py-1 text-[13px] lg:text-[13.5px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] rounded-sm ${
                  active
                    ? isDark
                      ? "text-[#FAF8F5]"
                      : "text-[#12100E]"
                    : isDark
                      ? "text-[#A8A097] hover:text-[#FAF8F5]"
                      : "text-[#6C635B] hover:text-[#12100E]"
                }`}
              >
                {link.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-[2px] h-[2px] rounded-full bg-[#FF6B35]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right actions — BoardUI ButtonLink, no theme button in header */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <V2ButtonLink
            to="/login"
            tone="ghost"
            size="small"
            isDark={isDark}
            className="text-[13px] lg:text-[13.5px] font-medium"
          >
            Sign in
          </V2ButtonLink>
          <V2ButtonLink
            to="/register"
            tone="primary"
            size="small"
            isDark={isDark}
            className="h-[34px] lg:h-[36px] px-4 lg:px-[18px] text-[13px] font-semibold"
          >
            Open workspace
          </V2ButtonLink>
        </div>

        {/* Mobile hamburger — real BoardUI icon-only Button (38x38 rounded-full, no "Open" button) */}
        <Button
          ref={triggerRef}
          type="button"
          variant="secondary"
          size="medium"
          iconOnly
          leadingIcon={menuOpen ? RiCloseLine : RiMenuLine}
          aria-expanded={menuOpen}
          aria-controls={drawerId}
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMenuOpen((prev) => !prev)}
          className={cx(
            "md:hidden !size-[38px] rounded-full !shadow-none focus-visible:ring-[#FF6B35]",
            isDark
              ? "!border-[#2A2521] !bg-[#151311] !text-[#FAF8F5] hover:!bg-[#1E1A17]"
              : "!border-[#EAE2DA] !bg-white !text-[#12100E] hover:!bg-[#F7F4F0]"
          )}
        />
      </div>

      {/* Accessible mobile nav drawer */}
      <AnimatePresence initial={false}>
        {menuOpen && (
          <motion.div
            id={drawerId}
            role="region"
            aria-label="Mobile navigation"
            initial={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, height: "auto" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: reduce ? 0 : 0.24, ease: V2_EASE }}
            className={`md:hidden overflow-hidden border-b ${
              isDark
                ? "bg-[#0C0B0A] border-[#2A2521]"
                : "bg-white border-[#EAE2DA]"
            }`}
          >
            <nav className="flex flex-col gap-1 px-4 pt-2 pb-5">
              {NAV_LINKS.map((link) => {
                const active = location.pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    to={link.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] ${
                      active
                        ? isDark
                          ? "bg-[#1C130E] text-[#FF8A5C]"
                          : "bg-[#FFF3EC] text-[#B8390B]"
                        : isDark
                          ? "text-[#FAF8F5] hover:bg-[#171412]"
                          : "text-[#12100E] hover:bg-[#F7F4F0]"
                    }`}
                  >
                    <span>{link.label}</span>
                    {active && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FF6B35]" aria-hidden="true" />
                    )}
                  </Link>
                );
              })}

              <div
                className={`mt-3 flex flex-col gap-2.5 border-t pt-4 ${
                  isDark ? "border-[#2A2521]" : "border-[#EAE2DA]"
                }`}
              >
                <V2ButtonLink
                  to="/login"
                  tone="outline"
                  isDark={isDark}
                  onClick={() => setMenuOpen(false)}
                  className="h-10 w-full text-[14px] font-medium"
                >
                  Sign in
                </V2ButtonLink>
                <V2ButtonLink
                  to="/register"
                  tone="primary"
                  isDark={isDark}
                  onClick={() => setMenuOpen(false)}
                  className="h-10 w-full text-[14px] font-semibold"
                >
                  Open workspace
                </V2ButtonLink>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
    </>
  );
}

export default V2Header;
