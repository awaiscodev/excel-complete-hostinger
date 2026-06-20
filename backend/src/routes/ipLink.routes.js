const express = require("express");
const {
  uploadIpLinkSheet,
  getIpLinkSheets,
  setActiveIpLinkSheet,
  deleteIpLinkSheet,
  getIpLinkOptions,
  generateIpLink,
  checkGeneratedIpLink,
  checkBulkGeneratedIpLinks,
  generateBulkIpLinks,
} = require("../controllers/ipLink.controller");

const { uploadExcel } = require("../middleware/upload.middleware");
const { protect, allowRoles } = require("../middleware/auth.middleware");

const router = express.Router();

router.post("/upload", protect, allowRoles("admin"), uploadExcel.single("file"), uploadIpLinkSheet);
router.get("/sheets", protect, allowRoles("admin"), getIpLinkSheets);
router.patch("/sheets/:id/active", protect, allowRoles("admin"), setActiveIpLinkSheet);
router.delete("/sheets/:id", protect, allowRoles("admin"), deleteIpLinkSheet);
router.get("/options", protect, getIpLinkOptions);
router.post("/generate", protect, generateIpLink);
router.post("/check-proxy", protect, checkGeneratedIpLink);
router.post("/bulk-check-proxy", protect, checkBulkGeneratedIpLinks);
router.post("/generate-bulk", protect, generateBulkIpLinks);

module.exports = router;
