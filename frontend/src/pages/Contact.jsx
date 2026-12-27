import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, Clock, Mail, Plus } from "lucide-react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Textarea } from "@/components/base/textarea/textarea";
import { cx } from "@/utils/cx";
import { useTheme } from "@/contexts/ThemeContext";
import { V2ButtonLink, V2_EASE, v2SilkyTopCoralBand } from "@/components/landing/v2Ui";
import { api } from "@/lib/api";

const TOPICS = [
  "Support & Help",
  "Bug Report",
  "Feature Request",
  "Feedback",
  "Other",
];

const CONTACT_FAQS = [
  {
    q: "How fast do you typically reply?",
    a: "Typical reply within 1 business day (IST).",
  },
  {
    q: "Can I request features or shortcuts?",
    a: "Yes. Kriri is shaped directly by builder feedback — share any workflow, shortcut, or view improvement you need.",
  },
  {
    q: "Is communication confidential?",
    a: "Messages sent to us are handled privately and used only to reply to your inquiry. See our Privacy Policy for details.",
  },
];

export default function Contact() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const reduce = useReducedMotion();

  const [mode, setMode] = useState("note");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null); // { kind: "ok" | "err", text: string }
  const [openFaq, setOpenFaq] = useState(0);

  const muted = isDark ? "text-[#A8A097]" : "text-[#5D544C]";
  const hairline = isDark ? "border-[#2A2521]" : "border-[#EAE4DC]";
  const coralText = isDark ? "text-[#FF8A5C]" : "text-[#B8390B]";
  const card = isDark ? "bg-[#151311] border-[#2A2521] text-[#FAF8F5]" : "bg-white border-[#EAE4DC] text-[#12100E]";

  const coralBandStyle = v2SilkyTopCoralBand(isDark, 0.26, "cta");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);
    if (!name.trim() || !email.trim() || !message.trim()) {
      setStatus({ kind: "err", text: "Please fill in your name, email address, and message." });
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/contact", {
        name: name.trim(),
        email: email.trim(),
        topic,
        message: message.trim(),
      });
      setStatus({ kind: "ok", text: "Message sent — we’ll reply to your email within 1 business day (IST)." });
      setName("");
      setEmail("");
      setMessage("");
    } catch (err) {
      setStatus({
        kind: "err",
        text: err?.message || "Could not send your message right now. Please email support@kriri.app directly.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full pb-16 md:pb-24">
      {/* Full viewport width edge-to-edge coral band offset slightly below nav */}
      <div className="w-full pt-4 md:pt-6">
        <section
          className="w-full rounded-t-[18px] pt-8 md:pt-12 pb-12 md:pb-16"
          style={coralBandStyle}
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 lg:px-[112px]">
          {/* Mode switcher pill */}
          <div className="flex justify-center mb-8 md:mb-10">
            <div className="inline-flex items-center gap-1 rounded-full bg-white p-1 shadow-sm">
              {[
                { id: "note", label: "Send a Note" },
                { id: "channels", label: "Direct Channels" },
              ].map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={cx(
                      "rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-colors border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35]",
                      active ? "bg-[#12100E] text-white" : "bg-transparent text-[#5D544C] hover:text-[#12100E]"
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.35fr] gap-8 lg:gap-12 items-start">
            {/* Left Copy */}
            <div className="text-white lg:pt-4">
              <h1 className="text-[30px] md:text-[38px] lg:text-[48px] font-extrabold leading-[1.08] tracking-[-0.03em]">
                Get in touch
              </h1>
              <p className="mt-3 text-[14px] md:text-[15px] text-white/95 leading-[1.6] max-w-[380px]">
                Independent project — every note goes straight to my inbox.
              </p>

              <div className="mt-6 flex flex-col gap-3 text-[13.5px] font-medium text-white">
                <div className="inline-flex items-center gap-2.5">
                  <Clock size={16} aria-hidden="true" className="opacity-90" />
                  <span>Quick replies (India / IST)</span>
                </div>
                <a
                  href="mailto:support@kriri.app"
                  className="inline-flex items-center gap-2.5 w-fit hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-sm"
                >
                  <Mail size={16} aria-hidden="true" className="opacity-90" />
                  <span>support@kriri.app</span>
                </a>
              </div>
            </div>

            {/* Right Card: Real BoardUI Input / Textarea / Button */}
            <div
              className={cx("rounded-[18px] border p-5 md:p-7", card)}
              style={{
                boxShadow: isDark
                  ? "0 20px 50px rgba(0,0,0,0.45)"
                  : "0 18px 46px rgba(18,16,14,0.08)",
              }}
            >
              {mode === "note" ? (
                <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <Input
                      label="Your name"
                      placeholder="e.g. Alex Rivera"
                      value={name}
                      onChange={setName}
                      isRequired
                      fieldClassName={cx(
                        "!rounded-[10px] !border !ring-0 focus-within:!border-[#FF6B35]",
                        isDark
                          ? "!bg-[#1C1916] !border-[#2A2521] !text-[#FAF8F5]"
                          : "!bg-white !border-[#EAE4DC] !text-[#12100E]"
                      )}
                    />
                    <Input
                      label="Email address"
                      type="email"
                      placeholder="alex@example.com"
                      value={email}
                      onChange={setEmail}
                      isRequired
                      fieldClassName={cx(
                        "!rounded-[10px] !border !ring-0 focus-within:!border-[#FF6B35]",
                        isDark
                          ? "!bg-[#1C1916] !border-[#2A2521] !text-[#FAF8F5]"
                          : "!bg-white !border-[#EAE4DC] !text-[#12100E]"
                      )}
                    />
                  </div>

                  {/* Single-line topic pills on Desktop/Tablet */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5" role="radiogroup" aria-label="Message topic">
                    {TOPICS.map((t) => {
                      const active = topic === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setTopic(t)}
                          className={cx(
                            "rounded-full border px-3 py-1.5 text-[11.5px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35]",
                            active
                              ? isDark
                                ? "border-[#FAF8F5] bg-[#FAF8F5] text-[#0C0B0A]"
                                : "border-[#12100E] bg-[#12100E] text-white"
                              : isDark
                                ? "border-[#2A2521] bg-transparent text-[#A8A097] hover:text-[#FAF8F5]"
                                : "border-[#EAE4DC] bg-white text-[#5D544C] hover:text-[#12100E]"
                          )}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>

                  <Textarea
                    label="Message"
                    placeholder="Tell us about your setup or suggestion..."
                    rows={4}
                    value={message}
                    onChange={setMessage}
                    isRequired
                    fieldClassName={cx(
                      "!rounded-[10px] !border !ring-0 focus-within:!border-[#FF6B35]",
                      isDark
                        ? "!bg-[#1C1916] !border-[#2A2521] !text-[#FAF8F5]"
                        : "!bg-white !border-[#EAE4DC] !text-[#12100E]"
                    )}
                  />

                  {status && (
                    <div
                      role={status.kind === "err" ? "alert" : "status"}
                      className={cx(
                        "flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[12.5px] font-medium",
                        status.kind === "ok"
                          ? isDark ? "bg-[#0E2417] text-[#4ADE80]" : "bg-[#EAF7F0] text-[#0E7A45]"
                          : isDark ? "bg-[#2C1414] text-[#FCA5A5]" : "bg-[#FEF2F2] text-[#B91C1C]"
                      )}
                    >
                      {status.kind === "ok" && <Check size={14} aria-hidden="true" />}
                      <span>{status.text}</span>
                    </div>
                  )}

                  <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <span className={cx("text-[12px]", muted)}>Used only to reply.</span>
                    <Button
                      type="submit"
                      variant="primary"
                      size="medium"
                      loading={submitting}
                      className="rounded-full px-6 h-10 text-[13.5px] font-semibold w-full sm:w-auto focus-visible:ring-[#FF6B35]"
                    >
                      Send message
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-4">
                  <h2 className="text-[18px] font-bold">Direct channels</h2>
                  <p className={cx("text-[13.5px] leading-[1.6]", muted)}>
                    Prefer email? Reach out straight to the right address and we’ll respond within one business day (IST).
                  </p>
                  <div className={cx("divide-y border-t", hairline)}>
                    {[
                      { label: "Support & feedback", addr: "support@kriri.app" },
                      { label: "Privacy & data inquiries", addr: "privacy@kriri.app" },
                    ].map((ch) => (
                      <div key={ch.addr} className={cx("flex items-center justify-between gap-3 py-4 border-b", hairline)}>
                        <div>
                          <p className="text-[13.5px] font-semibold">{ch.label}</p>
                          <p className={cx("text-[12.5px]", muted)}>{ch.addr}</p>
                        </div>
                        <V2ButtonLink
                          href={`mailto:${ch.addr}`}
                          tone="outline"
                          size="small"
                          isDark={isDark}
                        >
                          Email
                        </V2ButtonLink>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          </div>
        </section>
      </div>

      {/* Common questions FAQ */}
      <section className="mx-auto w-full max-w-[760px] px-4 md:px-6 pt-10 md:pt-14">
        <h2 className="text-[22px] md:text-[28px] lg:text-[32px] font-extrabold tracking-[-0.03em] mb-6">
          Common questions
        </h2>

        <div className={cx("border-t", hairline)}>
          {CONTACT_FAQS.map((item, i) => {
            const isOpen = openFaq === i;
            return (
              <div key={item.q} className={cx("border-b", hairline)}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`contact-faq-${i}`}
                  onClick={() => setOpenFaq(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 py-4 md:py-5 text-left text-[14px] md:text-[15px] font-semibold bg-transparent border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B35] rounded-sm"
                >
                  <span>{item.q}</span>
                  <motion.span
                    aria-hidden="true"
                    animate={{ rotate: isOpen ? 45 : 0 }}
                    transition={{ duration: reduce ? 0 : 0.24, ease: V2_EASE }}
                    className={cx("inline-flex h-6 w-6 shrink-0 items-center justify-center", coralText)}
                  >
                    <Plus size={18} strokeWidth={2.2} />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`contact-faq-${i}`}
                      role="region"
                      initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                      exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: reduce ? 0 : 0.24, ease: V2_EASE }}
                      className="overflow-hidden"
                    >
                      <p className={cx("pb-5 pr-8 text-[13px] md:text-[14px] leading-[1.6]", muted)}>
                        {item.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
