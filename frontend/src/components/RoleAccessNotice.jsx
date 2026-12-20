import { Eye, Lock, ArrowLeft, Check, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getWorkspaceRoleDefinition, isGuestRole } from "../lib/workspacePermissions";

/**
 * Displays consistent workspace role capability information and read-only / restricted
 * access notices for Viewer and Guest accounts across workspace pages.
 */
export default function RoleAccessNotice({
  role,
  variant = "banner",
  featureName = "this section",
  className = "",
}) {
  const navigate = useNavigate();
  const def = getWorkspaceRoleDefinition(role);
  const guest = isGuestRole(role);

  if (variant === "restricted") {
    return (
      <div
        className={`flex flex-col items-center justify-center min-h-[60vh] px-6 py-12 ${className}`}
        data-testid="role-restricted-notice"
      >
        <div className="max-w-lg w-full bg-surface-elevated border border-border rounded-2xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[16px] font-semibold text-foreground">
                  {def.label} Access Restricted
                </h2>
                <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
                  {def.scope}
                </span>
              </div>
              <p className="text-[13px] text-text-muted mt-0.5">
                Workspace {def.label}s cannot access {featureName}.
              </p>
            </div>
          </div>

          <p className="text-[13px] text-text-secondary leading-relaxed mb-4">
            {def.summary}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <div className="bg-surface border border-border rounded-xl p-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-emerald-500 mb-2">
                What {def.label}s Can Do
              </div>
              <ul className="space-y-1.5">
                {def.can.map((item) => (
                  <li key={item} className="flex items-start gap-1.5 text-[12px] text-text-secondary">
                    <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-surface border border-border rounded-xl p-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-rose-500 mb-2">
                Restricted Actions
              </div>
              <ul className="space-y-1.5">
                {def.cannot.map((item) => (
                  <li key={item} className="flex items-start gap-1.5 text-[12px] text-text-secondary">
                    <X className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => navigate("/tasks")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[13px] font-medium bg-surface hover:bg-surface-hover text-foreground border border-border transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Go to My Accessible Issues
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="role-readonly-banner"
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-[12.5px] ${
        guest
          ? "bg-amber-500/8 border-amber-500/20 text-amber-200/90"
          : "bg-sky-500/8 border-sky-500/20 text-sky-200/90"
      } ${className}`}
    >
      <div className="flex items-start sm:items-center gap-2.5">
        {guest ? (
          <Lock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
        ) : (
          <Eye className="w-4 h-4 text-sky-400 shrink-0 mt-0.5 sm:mt-0" />
        )}
        <div className="text-foreground">
          <span className="font-medium">
            {def.label} ({guest ? "Scoped Read-Only" : "Read-Only"}):
          </span>{" "}
          <span className="text-text-secondary">
            {guest
              ? "You can only view issues and projects assigned to or shared with you. Editing status, priority, comments, or creating items is disabled."
              : "You can inspect workspace projects, issues, boards, analytics, and ask KRIRI AI in read-only mode. Creating, editing status, or commenting is disabled."}
          </span>
        </div>
      </div>
      <span
        className={`self-start sm:self-center shrink-0 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
          guest
            ? "bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-300"
            : "bg-sky-500/15 border-sky-500/30 text-sky-600 dark:text-sky-300"
        }`}
      >
        {def.scope}
      </span>
    </div>
  );
}
