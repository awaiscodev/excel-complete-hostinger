const express = require("express");
const {
  uploadMyUserAgentSheet,
  listMyUserAgentSheets,
  setActiveMyUserAgentSheet,
  deleteMyUserAgentSheet,
  getActiveCategories,
  generateMyUserAgents,
} = require("../controllers/myUserAgent.controller");

const { uploadExcel } = require("../middleware/upload.middleware");
const { protect, allowRoles } = require("../middleware/auth.middleware");

const router = express.Router();

// Admin: manage sheets
router.post("/upload", protect, allowRoles("admin"), uploadExcel.single("file"), uploadMyUserAgentSheet);
router.get("/sheets", protect, allowRoles("admin"), listMyUserAgentSheets);
router.patch("/sheets/:id/active", protect, allowRoles("admin"), setActiveMyUserAgentSheet);
router.delete("/sheets/:id", protect, allowRoles("admin"), deleteMyUserAgentSheet);

// Any logged-in user: read categories + generate random agents per tab
router.get("/categories", protect, getActiveCategories);
router.post("/generate", protect, generateMyUserAgents);

module.exports = router;
