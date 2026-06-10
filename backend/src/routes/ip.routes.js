const express = require("express");
const { lookupIp, lookupBulkIps, getIpLogs, deleteIpLogs } = require("../controllers/ip.controller");
const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.post("/lookup", protect, lookupIp);
router.post("/bulk-lookup", protect, lookupBulkIps);
router.get("/logs", protect, getIpLogs);
router.delete("/logs", protect, deleteIpLogs);

module.exports = router;
