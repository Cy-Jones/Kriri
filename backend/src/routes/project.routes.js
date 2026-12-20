const express = require("express");
const router = express.Router();
const projectController = require("../controllers/project.controller");
const {
  verifyToken,
  requireMinimumRole,
} = require("../middleware/auth.middleware");

// All project routes require authentication
router.use(verifyToken);

// Guests (scoped in controller) and Viewers+ can view projects
router.get("/", requireMinimumRole("Guest"), projectController.getAllProjects);
router.get(
  "/:id",
  requireMinimumRole("Guest"),
  projectController.getProjectById,
);

// Members and above can create and update projects
router.post("/", requireMinimumRole("Member"), projectController.createProject);
router.put(
  "/:id",
  requireMinimumRole("Member"),
  projectController.updateProject,
);
router.post(
  "/:id/resources/upload",
  requireMinimumRole("Member"),
  projectController.uploadProjectResource,
);
router.delete(
  "/:id",
  requireMinimumRole("Project Manager"),
  projectController.deleteProject,
);

module.exports = router;
