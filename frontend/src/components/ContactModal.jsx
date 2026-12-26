import { useState, useEffect, useRef } from "react";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { useUser } from "@clerk/react";
import { Modal, ModalBody, ModalHeader } from "@/components/base/modal/modal";
import { Button } from "@/components/base/buttons/button";
import { api } from "@/lib/api";

export default function ContactModal({ isOpen, onOpenChange }) {
  const { user } = useUser();
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("idle"); // 'idle' | 'submitting' | 'success'
  const [error, setError] = useState("");
  const textareaRef = useRef(null);

  const userEmail = user?.primaryEmailAddress?.emailAddress || "";
  const userName = user?.fullName || user?.firstName || userEmail;

  // Reset & focus
  useEffect(() => {
    if (isOpen) {
      setMessage("");
      setStatus("idle");
      setError("");
      const t = setTimeout(() => {
        textareaRef.current?.focus();
      }, 50);
      return () => clearTimeout(t);
    }
  }, [isOpen]);

  const handleSend = async () => {
    const trimmed = message.trim();
    if (!trimmed || status === "submitting") return;
    if (trimmed.length < 10) {
      setError("Please enter at least 10 characters.");
      return;
    }
    if (!userEmail) {
      setError("We couldn't find your account email. Please email support@kriri.app directly.");
      return;
    }
    setStatus("submitting");
    setError("");
    try {
      await api.post("/contact", {
        name: userName,
        email: userEmail,
        topic: "In-app Support",
        message: trimmed,
      });
      setStatus("success");
      setTimeout(() => {
        onOpenChange(false);
      }, 1800);
    } catch (err) {
      setStatus("idle");
      setError(
        err?.message || "Could not send your message. Please email support@kriri.app directly.",
      );
    }
  };

  // Cmd+Enter to submit while open
  useEffect(() => {
    if (!isOpen) return;

    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        handleSend();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, message, status, userEmail, userName]);

  return (
    <Modal
      size="lg"
      isOpen={Boolean(isOpen)}
      onOpenChange={onOpenChange}
      aria-label={status === "success" ? "Message sent" : undefined}
      className="py-5 sm:px-2"
    >
      {status === "success" ? (
        <ModalBody>
          <div className="py-10 flex flex-col items-center text-center">
            <CheckCircle2 className="w-9 h-9 text-text-primary mb-3" />
            <h4 className="text-body-semibold text-text-primary">Message sent</h4>
            <p className="text-caption-1-regular text-text-secondary mt-1.5 max-w-sm leading-relaxed">
              Thanks for reaching out. We'll reply to{" "}
              <span className="text-text-primary font-medium">{userEmail}</span>{" "}
              shortly.
            </p>
          </div>
        </ModalBody>
      ) : (
        <>
          <ModalHeader
            title="Contact us"
            description={
              <span>
                Include any relevant details, or email us directly at{" "}
                <a
                  href="mailto:support@kriri.app"
                  className="text-text-primary hover:underline inline-flex items-center gap-0.5"
                >
                  support@kriri.app
                  <ArrowUpRight className="w-3.5 h-3.5 flex-none" />
                </a>
              </span>
            }
          />
          <ModalBody>
            <div className="mt-1 rounded-xl border border-separator-border bg-background-secondary-default p-3.5 focus-within:border-border-focus-ring transition-colors">
              <textarea
                ref={textareaRef}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (error) setError("");
                }}
                rows={7}
                aria-label="Message"
                placeholder="Tell us what's on your mind, describe a bug, or share your feedback..."
                className="w-full min-h-[160px] bg-transparent border-0 outline-none resize-none text-body-2-regular text-text-primary placeholder:text-text-placeholder leading-relaxed focus:ring-0"
              />

              {error && (
                <p role="alert" className="text-caption-2-regular text-rose-500 mt-1.5">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-separator-border mt-2">
                <p className="text-caption-2-regular text-text-tertiary">
                  Used only to reply.{" "}
                  <a href="/privacy" className="underline underline-offset-2 hover:text-text-primary">
                    Privacy Policy
                  </a>
                </p>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="hidden sm:inline-block text-caption-2-regular text-text-tertiary">
                    ⌘ + Enter
                  </span>
                  <Button
                    variant="primary"
                    size="small"
                    onClick={handleSend}
                    disabled={!message.trim() || status === "submitting"}
                  >
                    {status === "submitting" ? "Sending..." : "Send message"}
                  </Button>
                </div>
              </div>
            </div>
          </ModalBody>
        </>
      )}
    </Modal>
  );
}
