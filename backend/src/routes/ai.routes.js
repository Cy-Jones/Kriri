const express = require("express");
const router = express.Router();
const aiController = require("../controllers/ai.controller");
const { verifyToken, requireMinimumRole } = require("../middleware/auth.middleware");

// All AI endpoints require authenticated workspace scope
router.use(verifyToken);

// Conversation & Chat (Viewers get read-only access; Guests blocked)
router.post("/chat", requireMinimumRole("Viewer"), aiController.chat);
router.post("/stream", requireMinimumRole("Viewer"), aiController.streamChat);
router.get("/conversations", requireMinimumRole("Viewer"), aiController.getConversations);
router.post("/conversations", requireMinimumRole("Viewer"), aiController.createConversation);
router.get(
  "/conversations/:conversationId/messages",
  requireMinimumRole("Viewer"),
  aiController.getMessages,
);
router.post(
  "/conversations/:conversationId/messages",
  requireMinimumRole("Viewer"),
  aiController.appendMessage,
);
router.post(
  "/messages/:messageId/translate",
  requireMinimumRole("Viewer"),
  aiController.translateMessage,
);
router.patch(
  "/conversations/:conversationId",
  requireMinimumRole("Viewer"),
  aiController.updateConversation,
);
router.delete(
  "/conversations/:conversationId",
  requireMinimumRole("Viewer"),
  aiController.deleteConversation,
);

// Project Blueprint & Description Generation (Members and above)
router.post(
  "/projects/blueprint",
  requireMinimumRole("Member"),
  aiController.generateProjectBlueprintEndpoint,
);

// Smart Task Intelligence (Members and above)
router.post("/tasks/generate", requireMinimumRole("Member"), aiController.generateTask);

// Project & Team Intelligence (Viewers and above)
router.get(
  "/projects/:projectId/health",
  requireMinimumRole("Viewer"),
  aiController.getProjectHealth,
);
router.get("/workload", requireMinimumRole("Viewer"), aiController.getTeamWorkload);
router.post("/reports/generate", requireMinimumRole("Viewer"), aiController.generateReport);

// Agentic Workflows & Tool Execution (Viewers limited to read-only tools inside controller)
router.post("/tools/execute", requireMinimumRole("Viewer"), aiController.executeTool);

// Document Intelligence (RAG) (Members and above)
router.post("/documents", requireMinimumRole("Member"), aiController.uploadDocument);

// Workspace Agent Personalization Settings (persisted in PostgreSQL)
router.get("/agent-settings", requireMinimumRole("Viewer"), aiController.getAgentSettings);
router.patch("/agent-settings", requireMinimumRole("Member"), aiController.updateAgentSettings);

// Usage Accounting & Observability Dashboard (Admin & Owner only)
router.get("/usage", requireMinimumRole("Admin"), aiController.getUsageStats);
router.patch("/config", requireMinimumRole("Admin"), aiController.updateAIConfig);

module.exports = router;

