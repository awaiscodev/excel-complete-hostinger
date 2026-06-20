const express = require("express");
const {
  uploadSheet,
  getSheets,
  getSheetById,
  getSheetRows,
  getSheetRowById,
  getRealtimeVersion,
  getSheetStatusCounts,
  exportSheetRowsToExcel,
  giveSheetAccess,
  removeSheetAccess,
  updateSheetRowStatus,
  bulkUpdateRowStatus,
  claimSheetRow,
  deleteSheet,
  getAdminSheetUserStats,
  updateSheetFields,
} = require("../controllers/sheet.controller");

const { lookupIpFromSheetRow } = require("../controllers/ip.controller");
const { uploadExcel } = require("../middleware/upload.middleware");
const { protect, allowRoles } = require("../middleware/auth.middleware");

const router = express.Router();

router.post(
  "/upload",
  protect,
  allowRoles("admin"),
  uploadExcel.single("file"),
  uploadSheet
);

router.get("/", protect, getSheets);

router.get("/realtime/version", protect, getRealtimeVersion);

router.get(
  "/admin/sheet-user-stats",
  protect,
  allowRoles("admin"),
  getAdminSheetUserStats
);

router.get("/:id/rows", protect, getSheetRows);

router.get("/:sheetId/rows/:rowId", protect, getSheetRowById);

router.get("/:id/status-counts", protect, getSheetStatusCounts);

router.get(
  "/:id/export/excel",
  protect,
  allowRoles("admin"),
  exportSheetRowsToExcel
);

router.get("/:id", protect, getSheetById);

router.patch("/:sheetId/rows/bulk-status", protect, bulkUpdateRowStatus);

router.patch("/:sheetId/rows/:rowId/status", protect, updateSheetRowStatus);

router.post("/:sheetId/rows/:rowId/claim", protect, claimSheetRow);

router.post("/:sheetId/rows/:rowId/ip-lookup", protect, lookupIpFromSheetRow);

router.post("/:id/access", protect, allowRoles("admin"), giveSheetAccess);

router.delete(
  "/:id/access/:userId",
  protect,
  allowRoles("admin"),
  removeSheetAccess
);

router.delete("/:id", protect, allowRoles("admin"), deleteSheet);

router.patch("/:id/fields", protect, allowRoles("admin"), updateSheetFields);

module.exports = router;