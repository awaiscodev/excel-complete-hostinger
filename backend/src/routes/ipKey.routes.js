const express = require("express");
const {
  listIpKeys,
  createIpKey,
  activateIpKey,
  syncIpKeyCredits,
  syncAllIpKeysCredits,
  deleteIpKey,
} = require("../controllers/ipKeyController");

const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(protect);

router.get("/", listIpKeys);
router.post("/", createIpKey);
router.post("/sync-all", syncAllIpKeysCredits);
router.post("/:id/sync", syncIpKeyCredits);
router.patch("/:id/activate", activateIpKey);
router.delete("/:id", deleteIpKey);

module.exports = router;
