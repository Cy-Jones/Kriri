const express = require("express");
const router = express.Router();
const workspaceController = require("../controllers/workspace.controller");
const {
  verifyToken,
  requireMinimumRole,
} = require("../middleware/auth.middleware");

// All workspace routes require authentication
router.use(verifyToken);

// Any authenticated user can potentially create a workspace if Clerk lets them
router.post("/", workspaceController.createWorkspace);

// Any authenticated user can list the workspaces they belong to
router.get("/", workspaceController.getUserWorkspaces);
router.get(
  "/current/summary",
  requireMinimumRole("Guest"),
  workspaceController.getCurrentWorkspaceSummary,
);
router.get(
  "/current/analytics",
  requireMinimumRole("Viewer"),
  workspaceController.getCurrentWorkspaceAnalytics,
);
router.get(
  "/current/analytics/drilldown",
  requireMinimumRole("Viewer"),
  workspaceController.getAnalyticsDrilldown,
);
router.get(
  "/current/notifications",
  requireMinimumRole("Guest"),
  workspaceController.getCurrentWorkspaceNotifications,
);
router.patch(
  "/current/notifications/:id/read",
  requireMinimumRole("Guest"),
  workspaceController.markNotificationAsRead,
);
router.patch(
  "/current/notifications/:id/snooze",
  requireMinimumRole("Guest"),
  workspaceController.snoozeNotification,
);
router.post(
  "/current/notifications/mark-all-read",
  requireMinimumRole("Guest"),
  workspaceController.markAllNotificationsAsRead,
);
router.delete(
  "/current/notifications/:id",
  requireMinimumRole("Guest"),
  workspaceController.deleteNotification,
);
router.get(
  "/check-slug",
  requireMinimumRole("Viewer"),
  workspaceController.checkSlugAvailability,
);
router.get(
  "/current",
  requireMinimumRole("Guest"),
  workspaceController.getCurrentWorkspace,
);
router.patch(
  "/current",
  requireMinimumRole("Admin"),
  workspaceController.updateCurrentWorkspace,
);
router.post(
  "/current/logo",
  requireMinimumRole("Admin"),
  workspaceController.uploadWorkspaceLogo,
);
router.delete(
  "/current/logo",
  requireMinimumRole("Admin"),
  workspaceController.removeWorkspaceLogo,
);
router.get(
  "/current/storage",
  requireMinimumRole("Member"),
  workspaceController.getWorkspaceStorage,
);
router.delete(
  "/current/storage/:projectId/:resourceId",
  requireMinimumRole("Member"),
  workspaceController.deleteWorkspaceStorageResource,
);
router.get(
  "/current/export",
  requireMinimumRole("Admin"),
  workspaceController.exportWorkspaceData,
);
router.post(
  "/current/transfer-ownership",
  requireMinimumRole("Admin"),
  workspaceController.transferWorkspaceOwnership,
);
router.delete(
  "/current",
  requireMinimumRole("Owner"),
  workspaceController.deleteCurrentWorkspace,
);
router.get(
  "/:id",
  requireMinimumRole("Guest"),
  workspaceController.getWorkspaceDetails,
);

// Viewers and above can view workspace member directory (Guests cannot browse directory)
router.get(
  "/:id/members",
  requireMinimumRole("Viewer"),
  workspaceController.getWorkspaceMembers,
);

// Only Admins can update roles
router.put(
  "/:id/members/:userId/role",
  requireMinimumRole("Admin"),
  workspaceController.updateWorkspaceMemberRole,
);

// Only Admins can remove members
router.delete(
  "/:id/members/:userId",
  requireMinimumRole("Admin"),
  workspaceController.removeWorkspaceMember,
);

module.exports = router;
