import { Link } from "react-router-dom";
import { Show } from "@clerk/react";
import { RiMoonLine, RiSunLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { useTheme } from "@/contexts/ThemeContext";
import { openCookieConsentBanner } from "@/lib/posthog";

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "/features" },
      { label: "Pricing", href: "/pricing" },
      { label: "Changelog", href: "/changelog" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Careers", href: "/careers" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "Sign in", href: "/login" },
      { label: "Create workspace", href: "/register" },
    ],
  },
];

export function Footer({ className = "" }) {
  const { effectiveTheme, toggleTheme } = useTheme();
  const isDark = effectiveTheme === "dark";

  return (
    <footer
      className={`w-full overflow-hidden pt-10 md:pt-12 lg:pt-[72px] ${
        isDark ? "bg-[#0C0B0A] text-[#FAF8F5]" : "bg-white text-[#12100E]"
      } ${className}`}
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px]">
        {/* 4 spread columns aligned edge-to-edge with footer hairline (2x2 on mobile) */}
        <nav
          aria-label="Footer navigation"
          className="grid grid-cols-2 gap-x-6 gap-y-7 sm:flex sm:flex-wrap sm:items-start sm:justify-between"
        >
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title} className="flex flex-col gap-3">
              <h2
                className={`text-[13px] font-semibold tracking-[-0.01em] ${
                  isDark ? "text-[#FAF8F5]" : "text-[#12100E]"
                }`}
              >
                {col.title}
              </h2>
              <ul className="flex flex-col gap-2.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.href}
                      className={`text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] rounded-sm ${
                        isDark
                          ? "text-[#A8A097] hover:text-[#FAF8F5]"
                          : "text-[#6C635B] hover:text-[#12100E]"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                {col.title === "Legal" && (
                  <Show when="signed-out">
                    <li>
                      <button
                        type="button"
                        onClick={openCookieConsentBanner}
                        className={`text-[13px] transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] rounded-sm ${
                          isDark
                            ? "text-[#A8A097] hover:text-[#FAF8F5]"
                            : "text-[#6C635B] hover:text-[#12100E]"
                        }`}
                      >
                        Cookie preferences
                      </button>
                    </li>
                  </Show>
                )}
              </ul>
            </div>
          ))}
        </nav>

        {/* Hairline divider + utility row */}
        <div
          className={`mt-10 md:mt-12 flex items-center justify-between border-t pt-5 pb-6 md:pb-8 ${
            isDark ? "border-[#2A2521]" : "border-[#EAE2DA]"
          }`}
        >
          <span
            className={`text-[12.5px] ${
              isDark ? "text-[#8F857B]" : "text-[#6C635B]"
            }`}
          >
            © 2026 Kriri
          </span>

          <div className="flex items-center gap-4">
            {/* Bare borderless BoardUI icon-only theme toggle beside GitHub */}
            <Button
              variant="ghost"
              size="xs"
              iconOnly
              leadingIcon={isDark ? RiSunLine : RiMoonLine}
              onClick={(e) => toggleTheme("eclipse", e.currentTarget)}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className={`rounded-full !bg-transparent hover:!bg-transparent active:!bg-transparent !border-0 !shadow-none focus-visible:ring-[#FF6B35] ${
                isDark
                  ? "!text-[#A8A097] hover:!text-[#FAF8F5]"
                  : "!text-[#6C635B] hover:!text-[#12100E]"
              }`}
            />

            <a
              href="https://github.com/kririapp"
              target="_blank"
              rel="noopener noreferrer"
              className={`text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] rounded-sm ${
                isDark
                  ? "text-[#FAF8F5] hover:text-[#FF8A5C]"
                  : "text-[#12100E] hover:text-[#B8390B]"
              }`}
            >
              GitHub
            </a>
          </div>
        </div>
      </div>

      {/* Giant faded kriri wordmark — static for LCP, masked smoothly into canvas */}
      <div
        aria-hidden="true"
        className="w-full overflow-hidden select-none pointer-events-none pt-1"
      >
        <div className="mx-auto w-full max-w-[1440px] px-2 md:px-4">
          <svg
            viewBox="0 0 447 139"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={`block w-full h-auto translate-y-[14%] ${
              isDark ? "text-[#FAF8F5]" : "text-[#12100E]"
            }`}
            style={{
              opacity: isDark ? 0.14 : 0.1,
              maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0) 100%)",
              WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 55%, rgba(0,0,0,0) 100%)",
            }}
          >
            <path
              d="M101.618 118.186C103.497 120.689 105.911 122.765 108.692 124.246C97.9644 133.195 84.1609 138.581 69.0989 138.581C54.0368 138.581 40.2331 133.195 29.5061 124.246C32.2864 122.765 34.7011 120.69 36.5793 118.187C45.5349 125.222 56.827 129.418 69.0989 129.418C81.371 129.418 92.6628 125.221 101.618 118.186ZM90.4622 18.678C114.092 27.3756 130.945 50.0868 130.946 76.7346C130.946 80.3138 130.641 83.8218 130.057 87.2346C127.45 85.6026 124.467 84.5173 121.266 84.1389C121.606 81.7197 121.782 79.2477 121.782 76.7346C121.782 54.5934 108.124 35.6428 88.7727 27.8479C89.8698 25.275 90.4788 22.4437 90.4788 19.47C90.4788 19.2048 90.4717 18.9408 90.4622 18.678ZM47.7366 18.678C47.727 18.9408 47.7209 19.2048 47.7209 19.47C47.7209 22.4435 48.3281 25.2751 49.425 27.8479C30.0743 35.643 16.4154 54.5936 16.4153 76.7346C16.4153 79.2477 16.5916 81.7197 16.9319 84.1389C13.7318 84.5175 10.7484 85.6019 8.14185 87.2336C7.55828 83.8212 7.25319 80.3135 7.25317 76.7346C7.2533 50.0868 24.1072 27.3756 47.7366 18.678Z"
              fill="currentColor"
            />
            <path
              d="M69.0997 38.9402C79.8528 38.9402 88.5698 30.2231 88.5698 19.4701C88.5698 8.71705 79.8528 0 69.0997 0C58.3467 0 49.6296 8.71705 49.6296 19.4701C49.6296 30.2231 58.3467 38.9402 69.0997 38.9402Z"
              fill="#FF6B35"
              fillOpacity={isDark ? 0.55 : 0.75}
            />
            <path
              d="M118.729 124.838C129.482 124.838 138.199 116.121 138.199 105.368C138.199 94.6145 129.482 85.8975 118.729 85.8975C107.976 85.8975 99.2593 94.6145 99.2593 105.368C99.2593 116.121 107.976 124.838 118.729 124.838Z"
              fill="currentColor"
            />
            <path
              d="M19.4701 124.838C30.2231 124.838 38.9402 116.121 38.9402 105.368C38.9402 94.6145 30.2231 85.8975 19.4701 85.8975C8.71705 85.8975 0 94.6145 0 105.368C0 116.121 8.71705 124.838 19.4701 124.838Z"
              fill="currentColor"
            />
            <path
              d="M194.31 109.74L186.14 95.11L234.21 44.76H259.1L194.31 109.74ZM175.12 139V2.19999H196.02V139H175.12ZM239.15 139L201.53 90.36L214.45 77.44L264.99 139H239.15ZM264.852 139V44.76H285.752V59.39C288.032 54.5767 291.072 50.84 294.872 48.18C298.672 45.3933 303.105 44 308.172 44H321.282V62.81H306.082C301.775 62.81 298.102 64.0133 295.062 66.42C292.022 68.7 289.679 72.31 288.032 77.25C286.512 82.19 285.752 88.46 285.752 96.06V139H264.852ZM326.005 139V44.76H346.905V139H326.005ZM325.435 28.04V5.43H347.665V28.04H325.435ZM354.679 139V44.76H375.579V59.39C377.859 54.5767 380.899 50.84 384.699 48.18C388.499 45.3933 392.932 44 397.999 44H411.109V62.81H395.909C391.602 62.81 387.929 64.0133 384.889 66.42C381.849 68.7 379.506 72.31 377.859 77.25C376.339 82.19 375.579 88.46 375.579 96.06V139H354.679ZM415.832 139V44.76H436.732V139H415.832ZM415.262 28.04V5.43H437.492V28.04H415.262Z"
              fill="currentColor"
            />
          </svg>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
