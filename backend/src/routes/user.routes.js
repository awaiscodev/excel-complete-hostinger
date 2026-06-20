const express = require("express");

const {
  getProfile,
  getAllUsers,
  createUserByAdmin,
  updateUserByAdmin,
  deleteUserByAdmin,
  updateMyProfile,
  getAdminAuditReport,
} = require("../controllers/user.controller");

const { protect, allowRoles } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/profile", protect, getProfile);
router.put("/profile", protect, updateMyProfile);

// Super admin audit report
router.get("/admin-audit", protect, allowRoles("super_admin"), getAdminAuditReport);

router.get("/", protect, allowRoles("admin"), getAllUsers);
router.post("/", protect, allowRoles("admin"), createUserByAdmin);
router.put("/:id", protect, allowRoles("admin"), updateUserByAdmin);
router.delete("/:id", protect, allowRoles("admin"), deleteUserByAdmin);

module.exports = router;
