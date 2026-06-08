const express = require("express");

const {
  getProfile,
  getAllUsers,
  createUserByAdmin,
  updateUserByAdmin,
  deleteUserByAdmin,
  updateMyProfile,
} = require("../controllers/user.controller");

const { protect, allowRoles } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/profile", protect, getProfile);
router.put("/profile", protect, updateMyProfile);

router.get("/", protect, allowRoles("admin"), getAllUsers);
router.post("/", protect, allowRoles("admin"), createUserByAdmin);
router.put("/:id", protect, allowRoles("admin"), updateUserByAdmin);
router.delete("/:id", protect, allowRoles("admin"), deleteUserByAdmin);

module.exports = router;