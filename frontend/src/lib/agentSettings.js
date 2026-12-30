const LEGACY_AGENT_INSTRUCTIONS =
  "Focus on clean code, idiomatic React and Tailwind CSS patterns, and concise explanations.";

export const DEFAULT_AGENT_INSTRUCTIONS =
  "Break work into clear tasks with owners, priorities, and target dates. Keep status updates concise and action-oriented.";

export const DEFAULT_AGENT_SETTINGS = {
  tone: "concise",
  reasoning_depth: "balanced",
  cross_session_memory: true,
  auto_subtasks: true,
  arch_blueprints: true,
  clarifying_decisions: true,
  proactive_risk: true,
  custom_instructions: DEFAULT_AGENT_INSTRUCTIONS,
};

/**
 * Mirrors server-backed workspace Agent settings into localStorage as a warm
 * cache so the Settings UI renders instantly before the network reply arrives.
 */
export function writeAgentSettingsCache(settings) {
  if (typeof window === "undefined" || !settings) return;
  try {
    localStorage.setItem("kriri-agent-tone", settings.tone || DEFAULT_AGENT_SETTINGS.tone);
    localStorage.setItem(
      "kriri-agent-instructions",
      typeof settings.custom_instructions === "string"
        ? settings.custom_instructions
        : DEFAULT_AGENT_INSTRUCTIONS,
    );
    localStorage.setItem(
      "kriri-agent-reasoning-depth",
      settings.reasoning_depth || DEFAULT_AGENT_SETTINGS.reasoning_depth,
    );
    localStorage.setItem("kriri-agent-memory", String(settings.cross_session_memory !== false));
    localStorage.setItem("kriri-agent-auto-subtasks", String(settings.auto_subtasks !== false));
    localStorage.setItem("kriri-agent-arch-blueprints", String(settings.arch_blueprints !== false));
    localStorage.setItem(
      "kriri-agent-clarifying-decisions",
      String(settings.clarifying_decisions !== false),
    );
    localStorage.setItem("kriri-agent-proactive-risk", String(settings.proactive_risk !== false));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

/**
 * Reads cached Kriri Agent personalization settings so both `/agent` and
 * `AIAssistantModal` send a fallback payload alongside the backend's
 * authoritative PostgreSQL workspace `agent_settings` record.
 */
export function getAgentChatSettingsPayload() {
  if (typeof window === "undefined") return {};
  try {
    const rawInstructions = localStorage.getItem("kriri-agent-instructions");
    const customInstructions =
      !rawInstructions || rawInstructions === LEGACY_AGENT_INSTRUCTIONS
        ? DEFAULT_AGENT_INSTRUCTIONS
        : rawInstructions;

    return {
      custom_instructions: customInstructions || undefined,
      tone: localStorage.getItem("kriri-agent-tone") || "concise",
      reasoning_depth: localStorage.getItem("kriri-agent-reasoning-depth") || "balanced",
      cross_session_memory: localStorage.getItem("kriri-agent-memory") !== "false",
      auto_subtasks: localStorage.getItem("kriri-agent-auto-subtasks") !== "false",
      arch_blueprints: localStorage.getItem("kriri-agent-arch-blueprints") !== "false",
      clarifying_decisions:
        localStorage.getItem("kriri-agent-clarifying-decisions") !== "false",
      proactive_risk: localStorage.getItem("kriri-agent-proactive-risk") !== "false",
    };
  } catch {
    return {};
  }
}
