import { useEffect, useState } from "react";
import { AlertDialog } from "@/components/base/modal/modal";

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  description,
  confirmText = "Confirm",
  cancelText = "Cancel",
  isDanger = false,
  variant,
  confirmMatchText = null,
}) {
  const [typedText, setTypedText] = useState("");

  useEffect(() => {
    if (isOpen) {
      setTypedText("");
    }
  }, [isOpen]);

  const resolvedDescription = description ?? message;
  const resolvedVariant = variant ?? (isDanger ? "danger" : "default");
  const isMatch = !confirmMatchText || typedText.trim() === confirmMatchText.trim();

  return (
    <AlertDialog
      isOpen={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
      title={title}
      description={resolvedDescription}
      variant={resolvedVariant}
      confirmLabel={confirmText}
      cancelLabel={cancelText || "Cancel"}
      isConfirmDisabled={!isMatch}
      onConfirm={onConfirm}
    >
      {confirmMatchText ? (
        <div className="flex flex-col gap-1.5 pt-1">
          <label className="text-caption-1-regular text-text-secondary">
            To confirm, enter{" "}
            <span className="font-semibold text-text-primary select-all">
              "{confirmMatchText}"
            </span>{" "}
            below:
          </label>
          <input
            type="text"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && isMatch) {
                e.preventDefault();
                Promise.resolve(onConfirm?.()).then(() => onClose?.()).catch(() => {});
              }
            }}
            placeholder={confirmMatchText}
            autoFocus
            className="h-9 w-full rounded-xl border border-border-button-default bg-background-secondary-default px-3 text-body-2-regular text-text-primary placeholder:text-text-tertiary focus:border-border-focus-ring focus:outline-none"
          />
        </div>
      ) : null}
    </AlertDialog>
  );
}
