// backend/src/routes/ip.routes.js

const express = require("express");
const { lookupIp, getIpLogs } = require("../controllers/ip.controller");
const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.post("/lookup", protect, lookupIp);

router.get("/logs", protect, getIpLogs);

module.exports = router;