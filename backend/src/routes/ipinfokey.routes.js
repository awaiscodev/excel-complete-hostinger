const express = require("express");
const {
  listIpinfoKeys,
  createIpinfoKey,
  activateIpinfoKey,
  syncIpinfoKey,
  syncAllIpinfoKeys,
  deleteIpinfoKey,
} = require("../controllers/ipinfoKeyController");

const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(protect);

router.get("/", listIpinfoKeys);
router.post("/", createIpinfoKey);
router.post("/sync-all", syncAllIpinfoKeys);
router.post("/:id/sync", syncIpinfoKey);
router.patch("/:id/activate", activateIpinfoKey);
router.delete("/:id", deleteIpinfoKey);

module.exports = router;
