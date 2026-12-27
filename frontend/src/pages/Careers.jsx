import { cx } from "@/utils/cx";
import { useTheme } from "@/contexts/ThemeContext";
import { V2ButtonLink, v2HeroGlow } from "@/components/landing/v2Ui";

const WAYS = [
  {
    title: "Beta dogfooding",
    body: "Use Kriri for your own projects and tell us what feels fast, what feels slow, and what needs polish.",
  },
  {
    title: "Feature suggestions",
    body: "Share keyboard workflows, timeline improvements, or view ideas that would speed up your daily routine.",
  },
  {
    title: "Direct contact",
    body: "Write directly to support@kriri.app. Every message is read and answered personally.",
  },
];

export default function Careers() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";

  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const hairline = isDark ? "border-[#2A2521]" : "border-[#EAE4DC]";

  return (
    <div className="w-full pb-20 md:pb-28">
      <section
        className="w-full pt-12 md:pt-16 lg:pt-24 pb-12 md:pb-16"
        style={v2HeroGlow(isDark, isDark ? 0.14 : 0.11)}
      >
        <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px]">
          <h1 className="max-w-[780px] text-[28px] sm:text-[36px] lg:text-[50px] font-extrabold leading-[1.08] tracking-[-0.035em] text-balance">
            Kriri is solo-maintained right now
          </h1>
          <p className={cx("mt-4 max-w-[520px] text-[13.5px] md:text-[15px] leading-[1.6]", muted)}>
            No ghost job listings. If you want to share feedback or say hello, write directly to support@kriri.app.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <V2ButtonLink
              href="mailto:support@kriri.app"
              tone="primary"
              isDark={isDark}
              className="h-10 lg:h-[42px] text-[13.5px] font-semibold"
            >
              Email support@kriri.app
            </V2ButtonLink>
            <V2ButtonLink
              to="/features"
              tone="outline"
              isDark={isDark}
              className="h-10 lg:h-[42px] text-[13.5px] font-semibold"
            >
              Explore features
            </V2ButtonLink>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px] pt-6">
        <p className={cx("text-[10.5px] font-bold uppercase tracking-[0.1em] mb-5", muted)}>
          Ways to collaborate
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {WAYS.map((w) => (
            <div key={w.title} className={cx("border-t pt-4", hairline)}>
              <h2 className="text-[15px] font-bold tracking-[-0.015em]">{w.title}</h2>
              <p className={cx("mt-1.5 text-[13px] leading-[1.6]", muted)}>{w.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
