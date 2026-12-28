import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { SearchField } from "@/components/base/search-field/search-field";
import { cx } from "@/utils/cx";
import { useTheme } from "@/contexts/ThemeContext";
import { V2_EASE, v2SilkyTopCoralBand } from "@/components/landing/v2Ui";
import { releases } from "../data/changelogData";

const TABS = [
  { id: "all", label: "All" },
  { id: "features", label: "Features" },
  { id: "polish", label: "Polish" },
  { id: "fixes", label: "Fixes" },
];

export default function Changelog() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const reduce = useReducedMotion();
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isToolbarPinned, setIsToolbarPinned] = useState(false);
  const toolbarRef = useRef(null);

  useEffect(() => {
    const checkPinned = () => {
      const el = toolbarRef.current;
      if (!el) return;
      const topOffset = window.innerWidth >= 1024 ? 72 : window.innerWidth >= 768 ? 64 : 54;
      setIsToolbarPinned(el.getBoundingClientRect().top <= topOffset + 2);
    };
    checkPinned();
    window.addEventListener("scroll", checkPinned, { passive: true });
    window.addEventListener("resize", checkPinned);
    return () => {
      window.removeEventListener("scroll", checkPinned);
      window.removeEventListener("resize", checkPinned);
    };
  }, []);

  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const faint = isDark ? "text-[#8F857B]" : "text-[#7A7066]";
  const hairline = isDark ? "border-[#2A2521]" : "border-[#EAE4DC]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";

  const filteredReleases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return releases.filter((release) => {
      let matchesTab = true;
      if (activeTab === "features") {
        matchesTab = Boolean(release.sections?.length);
      } else if (activeTab === "polish") {
        matchesTab = Boolean(release.polish?.length);
      } else if (activeTab === "fixes") {
        matchesTab = Boolean(release.fixes?.length);
      }
      if (!query) return matchesTab;

      const matchesSearch =
        release.title.toLowerCase().includes(query) ||
        release.summary.toLowerCase().includes(query) ||
        release.sections?.some(
          (s) =>
            s.title.toLowerCase().includes(query) ||
            s.content.toLowerCase().includes(query)
        ) ||
        release.polish?.some((p) => p.toLowerCase().includes(query)) ||
        release.fixes?.some((f) => f.toLowerCase().includes(query));
      return matchesTab && matchesSearch;
    });
  }, [activeTab, searchQuery]);

  return (
    <div className="w-full pb-20">
      {/* Scrollable Contact-style silky coral hero band offset slightly below nav */}
      <div className="w-full pt-4 md:pt-6">
        <header
          className="w-full rounded-t-[18px] pt-10 md:pt-14 lg:pt-16 pb-20 md:pb-24 lg:pb-28 text-white"
          style={v2SilkyTopCoralBand(isDark, 0.38, "cta")}
        >
          <div className="mx-auto w-full max-w-[1080px] px-4 md:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <h1 className="text-[30px] md:text-[38px] lg:text-[48px] font-extrabold tracking-[-0.03em] leading-[1.08] text-white">
                Changelog
              </h1>
              <p className="mt-2.5 text-[14px] md:text-[15px] text-white/95 leading-[1.6] max-w-[440px]">
                Every release shipped in Kriri — features, polish, and fixes.
              </p>
            </div>
            {releases[0] ? (
              <div className="inline-flex items-center gap-2 rounded-full bg-black/20 px-3.5 py-1.5 text-[12px] font-semibold text-white w-fit sm:mt-2">
                <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
                <span>Latest: {releases[0].version}</span>
                <span className="text-white/75">·</span>
                <span className="text-white/95 font-medium">{releases[0].date}</span>
              </div>
            ) : null}
          </div>
        </header>
      </div>

      {/* Sticky filter bar: floats seamlessly over the coral fade at top, pins cleanly below nav on scroll */}
      <div
        ref={toolbarRef}
        className={cx(
          "sticky top-[calc(54px+env(safe-area-inset-top))] md:top-[64px] lg:top-[72px] z-40 w-full -mt-12 md:-mt-14 py-3 border-b transition-colors duration-200",
          isToolbarPinned
            ? isDark
              ? "bg-[#0C0B0A] md:bg-[#0C0B0A]/95 md:backdrop-blur-md border-[#2A2521]"
              : "bg-white md:bg-white/95 md:backdrop-blur-md border-[#EAE4DC]"
            : "bg-transparent border-transparent"
        )}
      >
        <div className="mx-auto w-full max-w-[1080px] px-4 md:px-6 lg:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-5">
          {/* Contact-style white pill tab switcher */}
          <nav
            className={cx(
              "inline-flex items-center gap-1 rounded-full bg-white p-1 w-fit",
              isToolbarPinned && !isDark ? "border border-[#EAE4DC] shadow-xs" : "shadow-sm"
            )}
            aria-label="Changelog filters"
          >
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cx(
                    "relative rounded-full px-3.5 md:px-4 py-1.5 text-[12.5px] font-semibold transition-colors border-0 bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35]",
                    isActive ? "text-white" : "text-[#5D544C] hover:text-[#12100E]"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="changelogTabPill"
                      transition={reduce ? { duration: 0 } : { duration: 0.28, ease: V2_EASE }}
                      className="absolute inset-0 rounded-full bg-[#12100E] pointer-events-none"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Real BoardUI SearchField pill */}
          <SearchField
            aria-label="Search changelog releases"
            placeholder="Search..."
            shape="pill"
            size="medium"
            value={searchQuery}
            onChange={setSearchQuery}
            className="w-full sm:w-[260px]"
            fieldClassName={cx(
              "!rounded-full !border !ring-0 shadow-xs",
              isDark
                ? "!bg-[#151311] !border-[#2A2521] !text-[#FAF8F5]"
                : "!bg-white !border-[#EAE4DC] !text-[#12100E]"
            )}
          />
        </div>
      </div>

      {/* Timeline */}
      <section className="mx-auto w-full max-w-[1080px] px-4 md:px-6 lg:px-8 pt-10 md:pt-14">
        {filteredReleases.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center gap-4">
            <p className={cx("text-[14px]", muted)}>
              No releases found matching your criteria.
            </p>
            <Button
              variant="secondary"
              size="small"
              onClick={() => {
                setActiveTab("all");
                setSearchQuery("");
              }}
              className={cx(
                "rounded-full px-4 !shadow-none",
                isDark ? "!bg-transparent !border-[#3B342E] !text-[#FAF8F5]" : "!bg-white !border-[#D8CFC4] !text-[#12100E]"
              )}
            >
              Reset filters
            </Button>
          </div>
        ) : (
          <div className="relative">
            {filteredReleases.map((release, index) => {
              const isLast = index === filteredReleases.length - 1;
              const showSections =
                (activeTab === "all" || activeTab === "features") &&
                release.sections?.length > 0;
              const showPolish =
                (activeTab === "all" || activeTab === "polish") &&
                release.polish?.length > 0;
              const showFixes =
                (activeTab === "all" || activeTab === "fixes") &&
                release.fixes?.length > 0;

              return (
                <article
                  key={release.date}
                  className={cx(
                    "relative grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-12",
                    !isLast && "pb-14 md:pb-20 mb-14 md:mb-16 border-b",
                    hairline
                  )}
                >
                  {/* Continuous hairline rail trimmed precisely to the last dot */}
                  {!isLast && (
                    <div
                      aria-hidden="true"
                      className={cx(
                        "hidden sm:block absolute left-[5px] top-[10px] bottom-[-64px] w-px pointer-events-none",
                        isDark ? "bg-[#2A2521]" : "bg-[#EAE4DC]"
                      )}
                    />
                  )}

                  {/* Date + Version Chip */}
                  <div className="lg:col-span-3">
                    <div className="sm:sticky sm:top-[152px] lg:top-[164px] flex items-center gap-2.5 pl-0 sm:pl-6">
                      <span
                        aria-hidden="true"
                        className={cx(
                          "hidden sm:inline-block absolute left-[5.5px] -translate-x-1/2 h-[9px] w-[9px] rounded-full shrink-0",
                          index === 0
                            ? "bg-[#FF6B35] ring-4 ring-[#FF6B35]/20"
                            : isDark ? "bg-[#4A423A]" : "bg-[#C8BEB3]"
                        )}
                      />
                      <div className="flex items-center lg:flex-col lg:items-start gap-2">
                        <Chip
                          color="orange"
                          variant="caption"
                          className={cx(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                            isDark ? "!bg-[#261710] !text-[#FF8A5C]" : "!bg-[#FFF1EA] !text-[#B8390B]"
                          )}
                        >
                          {release.version}
                        </Chip>
                        <time className={cx("text-[12.5px]", faint)}>{release.date}</time>
                      </div>
                    </div>
                  </div>

                  {/* Release content */}
                  <div className="lg:col-span-9 space-y-6 min-w-0">
                    <div>
                      <h2 className="text-[20px] md:text-[23px] lg:text-[26px] font-bold tracking-[-0.02em] leading-snug">
                        {release.title}
                      </h2>
                      <p className={cx("mt-2.5 text-[13.5px] md:text-[14.5px] leading-[1.65]", muted)}>
                        {release.summary}
                      </p>
                    </div>

                    {showSections && (
                      <div className="space-y-5">
                        {release.sections.map((sec) => (
                          <div key={sec.title} className="space-y-1.5">
                            <h3 className="text-[15.5px] md:text-[17px] font-bold tracking-[-0.015em]">
                              {sec.title}
                            </h3>
                            <p className={cx("text-[13.5px] md:text-[14.5px] leading-[1.65]", muted)}>
                              {sec.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {showPolish && (
                      <div className={cx("pt-5 border-t", hairline)}>
                        <h4 className={cx("text-[12.5px] font-bold uppercase tracking-[0.06em] mb-3", coralText)}>
                          Improvements &amp; polish
                        </h4>
                        <ul className="space-y-2 text-[13.5px] md:text-[14px]">
                          {release.polish.map((item) => (
                            <li key={item} className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 rounded-full bg-[#FF6B35] mt-2 shrink-0"
                              />
                              <span className={muted}>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {showFixes && (
                      <div className={cx("pt-5 border-t", hairline)}>
                        <h4 className="text-[12.5px] font-bold uppercase tracking-[0.06em] mb-3">
                          Fixes &amp; stability
                        </h4>
                        <ul className="space-y-2 text-[13.5px] md:text-[14px]">
                          {release.fixes.map((fix) => (
                            <li key={fix} className="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                className={cx(
                                  "h-1.5 w-1.5 rounded-full mt-2 shrink-0",
                                  isDark ? "bg-[#5D544C]" : "bg-[#B8ADA2]"
                                )}
                              />
                              <span className={muted}>{fix}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
