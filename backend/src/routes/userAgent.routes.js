const express = require("express");
const {
  // web
  getUserAgentConfigs,
  createUserAgentConfig,
  updateUserAgentConfig,
  setActiveUserAgentConfig,
  deleteUserAgentConfig,
  previewUserAgents,
  getActiveUserAgentConfig,
  generateUserAgents,
  // android
  getAndroidConfigs,
  createAndroidConfig,
  updateAndroidConfig,
  setActiveAndroidConfig,
  deleteAndroidConfig,
  previewAndroidUserAgents,
  generateAndroidUserAgents,
  // iphone (safari + chrome)
  iphoneSafari,
  iphoneChrome,
} = require("../controllers/userAgent.controller");

const { protect, allowRoles } = require("../middleware/auth.middleware");

const router = express.Router();

// ---------- WEB (desktop Chrome) ----------
// Admin: manage configs (header + ranges + values)
router.get("/configs", protect, allowRoles("admin"), getUserAgentConfigs);
router.post("/configs", protect, allowRoles("admin"), createUserAgentConfig);
router.put("/configs/:id", protect, allowRoles("admin"), updateUserAgentConfig);
router.patch("/configs/:id/active", protect, allowRoles("admin"), setActiveUserAgentConfig);
router.delete("/configs/:id", protect, allowRoles("admin"), deleteUserAgentConfig);
router.post("/preview", protect, allowRoles("admin"), previewUserAgents);
// Shared / user: active config info + generate batch
router.get("/active", protect, getActiveUserAgentConfig);
router.post("/generate", protect, generateUserAgents);

// ---------- ANDROID (mobile Chrome) ----------
router.get("/android/configs", protect, allowRoles("admin"), getAndroidConfigs);
router.post("/android/configs", protect, allowRoles("admin"), createAndroidConfig);
router.put("/android/configs/:id", protect, allowRoles("admin"), updateAndroidConfig);
router.patch("/android/configs/:id/active", protect, allowRoles("admin"), setActiveAndroidConfig);
router.delete("/android/configs/:id", protect, allowRoles("admin"), deleteAndroidConfig);
router.post("/android/preview", protect, allowRoles("admin"), previewAndroidUserAgents);
// Shared / user: generate batch
router.post("/android/generate", protect, generateAndroidUserAgents);

// ---------- iPHONE - SAFARI ----------
router.get("/iphone-safari/configs", protect, allowRoles("admin"), iphoneSafari.list);
router.post("/iphone-safari/configs", protect, allowRoles("admin"), iphoneSafari.create);
router.put("/iphone-safari/configs/:id", protect, allowRoles("admin"), iphoneSafari.update);
router.patch("/iphone-safari/configs/:id/active", protect, allowRoles("admin"), iphoneSafari.setActive);
router.delete("/iphone-safari/configs/:id", protect, allowRoles("admin"), iphoneSafari.remove);
router.post("/iphone-safari/preview", protect, allowRoles("admin"), iphoneSafari.preview);
router.post("/iphone-safari/generate", protect, iphoneSafari.generate);

// ---------- iPHONE - CHROME (CriOS) ----------
router.get("/iphone-chrome/configs", protect, allowRoles("admin"), iphoneChrome.list);
router.post("/iphone-chrome/configs", protect, allowRoles("admin"), iphoneChrome.create);
router.put("/iphone-chrome/configs/:id", protect, allowRoles("admin"), iphoneChrome.update);
router.patch("/iphone-chrome/configs/:id/active", protect, allowRoles("admin"), iphoneChrome.setActive);
router.delete("/iphone-chrome/configs/:id", protect, allowRoles("admin"), iphoneChrome.remove);
router.post("/iphone-chrome/preview", protect, allowRoles("admin"), iphoneChrome.preview);
router.post("/iphone-chrome/generate", protect, iphoneChrome.generate);

module.exports = router;
