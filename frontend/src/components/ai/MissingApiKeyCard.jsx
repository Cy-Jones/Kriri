import { useNavigate } from "react-router-dom";
import { KeyRound, ArrowRight } from "lucide-react";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { useWorkspaceRole } from "../../hooks/useWorkspaceRole";

export function isMissingApiKeyMessage(text) {
  if (!text || typeof text !== "string") return false;
  return /has not configured an openrouter api key/i.test(text);
}

/**
 * BoardUI empty/setup CTA card shown when a workspace needs to add its own
 * OpenRouter API key (BYOK in production). Replaces raw plain-text error messages
 * with a direct action button linking to Workspace AI settings.
 */
export default function MissingApiKeyCard({
  compact = false,
  onNavigate,
  className,
}) {
  const navigate = useNavigate();
  const { canManageWorkspaceSettings } = useWorkspaceRole();

  const handleOpenSettings = () => {
    onNavigate?.();
    navigate("/settings?tab=agent");
  };

  return (
    <div
      className={cx(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-separator-border bg-background-inner-default shadow-card",
        compact ? "p-3" : "p-4",
        className,
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        <span
          className={cx(
            "flex items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400 shrink-0",
            compact ? "size-8" : "size-9",
          )}
        >
          <KeyRound size={compact ? 15 : 16} strokeWidth={1.85} />
        </span>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-body-2-semibold text-text-primary">
            OpenRouter API key required
          </span>
          <span className="text-caption-1-medium text-text-secondary leading-relaxed">
            {canManageWorkspaceSettings
              ? "Add your workspace API key in AI settings to enable project health analysis and the Kriri Agent."
              : "Ask a workspace admin to add an OpenRouter API key in Workspace AI settings."}
          </span>
        </div>
      </div>

      {canManageWorkspaceSettings && (
        <Button
          variant="primary"
          size="small"
          onClick={handleOpenSettings}
          className="shrink-0 !rounded-lg self-start sm:self-center"
        >
          <span>Add API key</span>
          <ArrowRight size={13} strokeWidth={2} />
        </Button>
      )}
    </div>
  );
}
