import { useEffect, useState } from "react";
import {
  RiAlertLine,
  RiCheckLine,
  RiCpuLine,
  RiKey2Line,
  RiLineChartLine,
  RiPulseLine,
  RiRefreshLine,
  RiSearchLine,
  RiSparklingLine,
  RiStackLine,
} from "@remixicon/react";
import { api } from "@/lib/api";
import { cx } from "@/utils/cx";
import { Button } from "@/components/base/buttons/button";
import { Chip } from "@/components/base/badges/chip";
import { InputBase, TextField } from "@/components/base/input/input";
import { AlertDialog } from "@/components/base/modal/modal";
import { ProgressTrack } from "@/components/base/progress/progress";
import { Select, SelectItem } from "@/components/base/select/select";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import {
  SettingsCard,
  SettingsRow,
  SettingsSectionLabel,
  SettingsValueField,
} from "@/components/application/settings/settings-rows";

const CAPABILITY_ICON_MAP = {
  assistant: { icon: RiSparklingLine, color: "bg-status-purple-background text-status-purple-text" },
  agent: { icon: RiCpuLine, color: "bg-status-blue-background text-status-blue-text" },
  task_generator: { icon: RiStackLine, color: "bg-status-cyan-background text-status-cyan-text" },
  rag: { icon: RiSearchLine, color: "bg-status-orange-background text-status-orange-text" },
  health_score: { icon: RiPulseLine, color: "bg-status-lime-background text-status-lime-text" },
};

function formatUsd(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "$0.00";
  if (value > 0 && value < 0.01) return `$${value.toFixed(4)}`;
  return `$${value.toFixed(2)}`;
}

function formatNumber(value) {
  const num = Number(value || 0);
  return Number.isFinite(num) ? num.toLocaleString() : "0";
}

function formatContextWindow(tokens) {
  if (typeof tokens !== "number" || !Number.isFinite(tokens) || tokens <= 0) return null;
  if (tokens >= 1000000) return `${Math.round(tokens / 100000) / 10}M ctx`;
  return `${Math.round(tokens / 1000)}k ctx`;
}

export default function AISettingsView() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [customKeyInput, setCustomKeyInput] = useState("");
  const [isEditingKey, setIsEditingKey] = useState(false);
  const [savingKey, setSavingKey] = useState(false);
  const [savingBudget, setSavingBudget] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState(null); // { type: "success" | "error", message: string }
  const [isRemoveKeyConfirmOpen, setIsRemoveKeyConfirmOpen] = useState(false);

  const fetchStats = async ({ preserveFeedback = false } = {}) => {
    setLoading(true);
    try {
      const res = await api.get("/ai/usage");
      setData(res);
      if (!preserveFeedback) setKeyFeedback(null);
    } catch (err) {
      console.error("Failed to load AI stats:", err);
      setKeyFeedback({
        type: "error",
        message: err?.message || "Failed to load AI configuration.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleSaveKey = async (e) => {
    if (e) e.preventDefault();
    const trimmed = customKeyInput.trim();
    if (!trimmed) return;

    setSavingKey(true);
    setKeyFeedback(null);

    try {
      const res = await api.patch("/ai/config", { custom_api_key: trimmed });
      if (res?.success) {
        setCustomKeyInput("");
        setIsEditingKey(false);
        setKeyFeedback({
          type: "success",
          message: "OpenRouter API key verified and saved for this workspace.",
        });
        await fetchStats({ preserveFeedback: true });
      }
    } catch (err) {
      setKeyFeedback({
        type: "error",
        message:
          err?.response?.data?.error ||
          err?.message ||
          "Could not verify the provided OpenRouter API key.",
      });
    } finally {
      setSavingKey(false);
    }
  };

  const handleSaveBudget = async (nextBudget) => {
    const parsed = parseInt(nextBudget, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    setSavingBudget(true);
    setKeyFeedback(null);
    try {
      const res = await api.patch("/ai/config", { daily_token_budget: parsed });
      if (res?.success) {
        setKeyFeedback({
          type: "success",
          message: `Daily workspace token budget updated to ${parsed.toLocaleString()} tokens.`,
        });
        await fetchStats({ preserveFeedback: true });
      }
    } catch (err) {
      setKeyFeedback({
        type: "error",
        message: err?.message || "Failed to update daily token budget.",
      });
    } finally {
      setSavingBudget(false);
    }
  };

  const confirmRemoveKey = async () => {
    setSavingKey(true);
    setKeyFeedback(null);

    try {
      await api.patch("/ai/config", { custom_api_key: "" });
      setIsEditingKey(false);
      setCustomKeyInput("");
      setKeyFeedback({
        type: "success",
        message: "API key removed. Connect a key again to resume AI usage and view metrics.",
      });
      await fetchStats({ preserveFeedback: true });
    } catch (err) {
      setKeyFeedback({
        type: "error",
        message: err?.response?.data?.error || err?.message || "Failed to remove key.",
      });
    } finally {
      setSavingKey(false);
    }
  };

  if (loading && !data) {
    return (
      <div aria-busy className="flex w-full flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Skeleton shape="text" className="h-3.5 w-32" />
          <div className="flex flex-col gap-3 rounded-2xl bg-background-secondary-default p-4">
            <Skeleton shape="text" className="h-4 w-48" />
            <Skeleton className="h-9 w-full rounded-2lg" />
          </div>
        </div>
      </div>
    );
  }

  const config = data?.config || {};
  const hasCustomKey = Boolean(config.hasCustomKey);
  const keyInfo = data?.keyInfo || null;
  const stats = data?.stats || null;
  const summary = stats?.summary || {};
  const dailyQuota = data?.dailyQuota || null;
  const capabilities = Array.isArray(data?.capabilities) ? data.capabilities : [];
  const circuitStatus = data?.circuitStatus || "CLOSED";
  const recentLogs = Array.isArray(stats?.recentLogs) ? stats.recentLogs.slice(0, 5) : [];

  const tierLabel = keyInfo?.verified
    ? keyInfo.isFreeTier === true
      ? "Free Key"
      : keyInfo.isFreeTier === false
      ? "Paid Key"
      : "Custom Key"
    : "Unverified";

  const hasCreditCap = keyInfo?.verified && typeof keyInfo.limitUsd === "number" && keyInfo.limitUsd > 0;
  const creditPercent = hasCreditCap
    ? Math.min(100, Math.max(0, ((keyInfo.usageUsd || 0) / keyInfo.limitUsd) * 100))
    : 0;

  const tokenBudget = Number(dailyQuota?.tokenBudget || config.daily_token_budget || 0);
  const tokensToday = Number(dailyQuota?.tokensToday || 0);
  const tokenBudgetPercent =
    tokenBudget > 0 ? Math.min(100, Math.max(0, (tokensToday / tokenBudget) * 100)) : 0;

  const feedbackBanner = keyFeedback ? (
    <div
      role={keyFeedback.type === "error" ? "alert" : "status"}
      className={cx(
        "flex items-center gap-2 rounded-2lg px-3 py-2 text-body-2-regular",
        keyFeedback.type === "success"
          ? "bg-status-lime-background text-status-lime-text"
          : "bg-status-rose-background text-status-rose-text",
      )}
    >
      {keyFeedback.type === "success" ? (
        <RiCheckLine className="size-4 shrink-0" aria-hidden />
      ) : (
        <RiAlertLine className="size-4 shrink-0" aria-hidden />
      )}
      <span>{keyFeedback.message}</span>
    </div>
  ) : null;

  return (
    <div className="flex w-full flex-col gap-6">
      {/* API Configuration — always shown first; sole card until a key is saved */}
      <div className="flex flex-col gap-2">
        <SettingsSectionLabel>API Configuration</SettingsSectionLabel>
        <SettingsCard>
          {hasCustomKey && !isEditingKey ? (
            <>
              <SettingsRow
                label="Workspace API Key (BYOK)"
                description={
                  keyInfo?.label
                    ? `Connected key "${keyInfo.label}". Encrypted at rest and validated directly with OpenRouter.`
                    : "Encrypted at rest and validated directly with OpenRouter."
                }
              >
                <div className="flex flex-wrap items-center gap-2">
                  <SettingsValueField icon={RiKey2Line} className="w-[184px] font-mono">
                    {config.maskedCustomKey || "sk-or-v1-••••"}
                  </SettingsValueField>
                  <Chip
                    variant="caption"
                    color={
                      !keyInfo?.verified
                        ? "yellow"
                        : keyInfo.isFreeTier
                        ? "soft"
                        : "lime"
                    }
                  >
                    {tierLabel}
                  </Chip>
                  <Button
                    variant="secondary"
                    size="small"
                    onClick={() => {
                      setIsEditingKey(true);
                      setKeyFeedback(null);
                    }}
                  >
                    Change key
                  </Button>
                  <Button
                    variant="secondary"
                    size="small"
                    disabled={savingKey}
                    className="text-text-destructive"
                    onClick={() => setIsRemoveKeyConfirmOpen(true)}
                  >
                    Remove
                  </Button>
                </div>
              </SettingsRow>
              {feedbackBanner && <div className="py-2.5 pe-3">{feedbackBanner}</div>}
            </>
          ) : (
            <form onSubmit={handleSaveKey} className="flex flex-col gap-3 py-3.5 pe-3">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background-tertiary-default text-foreground-icon-secondary">
                  <RiKey2Line className="size-4" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="text-body-medium text-text-primary">
                    {hasCustomKey ? "Replace OpenRouter API key" : "Connect OpenRouter API key"}
                  </p>
                  <p className="text-body-2-regular text-text-secondary">
                    {hasCustomKey
                      ? "Enter a new key to update this workspace's live gateway limits and model routing."
                      : "Add your workspace's OpenRouter API key to unlock AI features and view live gateway status, limits, routing, and activity."}
                  </p>
                </div>
              </div>

              {feedbackBanner}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <TextField
                  aria-label="OpenRouter API key"
                  value={customKeyInput}
                  onChange={setCustomKeyInput}
                  isDisabled={savingKey}
                  className="flex-1"
                >
                  <InputBase
                    type="password"
                    size="small"
                    placeholder="sk-or-v1-..."
                    autoComplete="off"
                    className="font-mono"
                    fieldClassName="bg-background-primary-default"
                  />
                </TextField>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="small"
                    loading={savingKey}
                    disabled={savingKey || !customKeyInput.trim()}
                  >
                    {savingKey ? "Verifying..." : "Validate & Save"}
                  </Button>
                  {isEditingKey && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="small"
                      disabled={savingKey}
                      onClick={() => {
                        setIsEditingKey(false);
                        setCustomKeyInput("");
                        setKeyFeedback(null);
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>

              <p className="text-caption-1-regular text-text-tertiary">
                Keys are encrypted at rest and validated directly with OpenRouter. Prompts and workspace context are sent to your selected model provider via OpenRouter.
              </p>
            </form>
          )}
        </SettingsCard>
      </div>

      {/* Everything below is strictly gated on a configured workspace key */}
      {hasCustomKey && (
        <>
          {/* Gateway & Key Limits (BoardUI Billing "Plan" card pattern) */}
          <div className="flex flex-col gap-2">
            <SettingsSectionLabel>Gateway & Key Limits</SettingsSectionLabel>
            <SettingsCard>
              <div className="flex min-h-[64px] w-full flex-col items-start justify-between gap-3 border-b border-separator-border py-3 pe-3 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-body-medium text-text-primary">OpenRouter AI Gateway</p>
                    <Chip
                      variant="caption"
                      color={circuitStatus === "CLOSED" ? "lime" : "yellow"}
                    >
                      {circuitStatus === "CLOSED"
                        ? "Healthy"
                        : `Circuit open (${data?.cooldownRemainingSec || 60}s)`}
                    </Chip>
                  </div>
                  <p className="text-body-2-regular text-text-secondary">
                    {keyInfo?.verified
                      ? keyInfo.isFreeTier
                        ? "Connected with a free-tier OpenRouter key."
                        : "Connected with a dedicated OpenRouter key."
                      : keyInfo?.error || "Unable to fetch live key metadata from OpenRouter."}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="small"
                  leadingIcon={RiRefreshLine}
                  disabled={loading}
                  onClick={() => fetchStats()}
                >
                  {loading ? "Refreshing..." : "Refresh"}
                </Button>
              </div>

              {keyInfo?.verified && (
                <div className="flex min-h-[60px] w-full flex-col items-start justify-between gap-3 border-b border-separator-border py-3 pe-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="text-body-regular text-text-primary">
                      {hasCreditCap ? "Key credit limit" : "Spend on this key"}
                    </p>
                    <p className="text-body-2-regular text-text-secondary tabular-nums">
                      {hasCreditCap
                        ? `${formatUsd(keyInfo.usageUsd)} of ${formatUsd(keyInfo.limitUsd)} used · ${formatUsd(keyInfo.limitRemainingUsd)} remaining${keyInfo.limitReset ? ` · resets ${keyInfo.limitReset}` : ""}`
                        : `${formatUsd(keyInfo.usageUsd)} total used · No credit cap set on this key`}
                    </p>
                  </div>
                  {hasCreditCap ? (
                    <div className="w-full shrink-0 sm:w-[180px]">
                      <ProgressTrack percentage={creditPercent} size="md" />
                    </div>
                  ) : (
                    <span className="shrink-0 font-mono text-body-medium text-text-primary tabular-nums">
                      {formatUsd(keyInfo.usageUsd)}
                    </span>
                  )}
                </div>
              )}

              {keyInfo?.verified &&
                (typeof keyInfo.usageDailyUsd === "number" ||
                  typeof keyInfo.usageMonthlyUsd === "number") && (
                  <SettingsRow
                    label="Recent key spend"
                    description="Reported live by OpenRouter for the active API key."
                  >
                    <div className="flex items-center gap-4 font-mono text-body-2-medium text-text-primary tabular-nums">
                      {typeof keyInfo.usageDailyUsd === "number" && (
                        <span>
                          <span className="font-sans text-text-secondary font-normal">Today </span>
                          {formatUsd(keyInfo.usageDailyUsd)}
                        </span>
                      )}
                      {typeof keyInfo.usageMonthlyUsd === "number" && (
                        <span>
                          <span className="font-sans text-text-secondary font-normal">Month </span>
                          {formatUsd(keyInfo.usageMonthlyUsd)}
                        </span>
                      )}
                    </div>
                  </SettingsRow>
                )}

              <SettingsRow
                label="Daily token budget"
                description="Soft daily workspace budget used for the meter below (10k–10M tokens)."
              >
                <Select
                  aria-label="Daily token budget"
                  size="sm"
                  className="min-w-[164px]"
                  isDisabled={savingBudget}
                  selectedKey={String(config.daily_token_budget || 250000)}
                  onSelectionChange={(key) => {
                    if (key) handleSaveBudget(String(key));
                  }}
                >
                  <SelectItem id="50000">50,000 / day</SelectItem>
                  <SelectItem id="100000">100,000 / day</SelectItem>
                  <SelectItem id="250000">250,000 / day</SelectItem>
                  <SelectItem id="500000">500,000 / day</SelectItem>
                  <SelectItem id="1000000">1,000,000 / day</SelectItem>
                  <SelectItem id="5000000">5,000,000 / day</SelectItem>
                </Select>
              </SettingsRow>

              <SettingsRow
                label="Workspace safeguards"
                description="Sliding-window rate limit (5 req/min/user) and concurrency cap (max 2 in-flight calls)."
              >
                <span className="font-mono text-body-2-medium text-text-secondary tabular-nums">
                  {formatNumber(dailyQuota?.requestsToday)} calls today
                </span>
              </SettingsRow>
            </SettingsCard>
          </div>

          {/* AI Intelligence & Routing (BoardUI Billing "AI credits" card pattern) */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-0.5 px-3">
              <p className="text-body-2-medium text-text-secondary">AI Intelligence & Routing</p>
              <p className="text-caption-1-regular text-text-tertiary">
                Active models routed for your workspace key.
              </p>
            </div>
            <SettingsCard>
              <div className="flex flex-col gap-2.5 border-b border-separator-border py-3.5 pe-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-title-3-semibold text-text-primary tabular-nums">
                      {formatNumber(summary.total_tokens)}
                    </span>
                    <span className="text-body-2-regular text-text-secondary tabular-nums">
                      tokens across {formatNumber(summary.total_requests)} requests · avg{" "}
                      {formatNumber(summary.avg_latency_ms || 0)}ms
                    </span>
                  </div>
                  <span className="text-body-2-medium text-text-secondary">{tierLabel}</span>
                </div>
                {tokenBudget > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <ProgressTrack percentage={tokenBudgetPercent} size="md" />
                    <div className="flex items-center justify-between text-caption-1-regular text-text-tertiary tabular-nums">
                      <span>{formatNumber(tokensToday)} tokens today</span>
                      <span>{formatNumber(tokenBudget)} daily workspace budget</span>
                    </div>
                  </div>
                )}
              </div>

              {capabilities.map((cap) => {
                const visual = CAPABILITY_ICON_MAP[cap.id] || {
                  icon: RiLineChartLine,
                  color: "bg-background-tertiary-default text-foreground-icon-secondary",
                };
                const Icon = visual.icon;
                const ctx = formatContextWindow(cap.contextLength);
                return (
                  <div
                    key={cap.id}
                    className="flex min-h-[54px] w-full items-center justify-between gap-3 border-b border-separator-border py-2.5 pe-3 last:border-b-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cx(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg",
                          visual.color,
                        )}
                      >
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <div className="flex min-w-0 flex-col">
                        <p className="truncate text-body-regular text-text-primary">{cap.title}</p>
                        <p className="truncate font-mono text-caption-1-regular text-text-secondary">
                          {cap.model}
                          {ctx ? ` · ${ctx}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-body-2-medium text-text-secondary">
                      {cap.tier}
                    </span>
                  </div>
                );
              })}
            </SettingsCard>
          </div>

          {/* Recent AI Activity */}
          <div className="flex flex-col gap-2">
            <SettingsSectionLabel>Recent AI Activity</SettingsSectionLabel>
            <SettingsCard>
              {recentLogs.length > 0 ? (
                recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex min-h-[46px] w-full flex-col justify-between gap-1 border-b border-separator-border py-2.5 pe-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-3"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="truncate text-body-regular capitalize text-text-primary">
                        {String(log.feature || "request").replace(/_/g, " ")}
                      </span>
                      <span className="shrink-0 font-mono text-caption-1-regular text-text-tertiary tabular-nums">
                        {new Date(log.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3.5 font-mono text-caption-1-regular text-text-secondary tabular-nums">
                      <span>{formatNumber(log.total_tokens)} tokens</span>
                      <span className="text-text-tertiary">{formatNumber(log.latency_ms)}ms</span>
                      <span
                        className={cx(
                          "font-sans text-caption-1-medium",
                          log.request_status === "success"
                            ? "text-status-lime-text"
                            : "text-status-yellow-text",
                        )}
                      >
                        {log.request_status}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <SettingsRow
                  label="No AI activity yet"
                  description="Requests made with this workspace key will appear here."
                />
              )}
            </SettingsCard>
          </div>
        </>
      )}

      <AlertDialog
        isOpen={isRemoveKeyConfirmOpen}
        onOpenChange={setIsRemoveKeyConfirmOpen}
        variant="danger"
        title="Remove OpenRouter API key?"
        description="AI features and live usage metrics will be hidden until another key is connected."
        confirmLabel="Remove key"
        pendingLabel="Removing..."
        cancelLabel="Cancel"
        onConfirm={confirmRemoveKey}
      />
    </div>
  );
}
