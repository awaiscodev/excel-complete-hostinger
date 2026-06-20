const prisma = require("../config/prisma");
const { isSuperAdmin } = require("../utils/tenancy");

const SCAMALYTICS_API_BASE_URL =
  process.env.SCAMALYTICS_API_BASE_URL || "https://api11.scamalytics.com/v3";

const isAdmin = (req) =>
  req.user?.role === "admin" ||
  req.user?.role === "ADMIN" ||
  req.user?.role === "super_admin";

const safeKey = (item, extra = {}) => ({
  id: item.id,
  name: item.name,
  username: item.username,
  ipinfoToken: item.ipinfoToken || "",
  isActive: item.isActive,
  creditsUsed: item.creditsUsed,
  creditsRemain: item.creditsRemain,
  lastCheckedAt: item.lastCheckedAt,
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
  creditStatus: extra.creditStatus || "ok",
  creditMessage: extra.creditMessage || "",
});

const parseJsonResponse = (rawText) => {
  try {
    return JSON.parse(rawText);
  } catch {
    return null;
  }
};

const syncCreditsForKey = async (key) => {
  const baseUrl = SCAMALYTICS_API_BASE_URL.replace(/\/$/, "");
  const url = `${baseUrl}/${encodeURIComponent(key.username)}/?key=${encodeURIComponent(
    key.apiKey
  )}&ip=8.8.8.8`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "Excel-Dashboard/1.0",
      },
    });

    const rawText = await response.text();
    const payload = parseJsonResponse(rawText);

    if (!payload) {
      return safeKey(key, {
        creditStatus: "error",
        creditMessage: "Invalid API response. Username/key may be wrong or API blocked the request.",
      });
    }

    const credits = payload.scamalytics?.credits || payload.credits;

    if (!response.ok) {
      return safeKey(key, {
        creditStatus: "error",
        creditMessage: payload.message || payload.error || `API error ${response.status}`,
      });
    }

    if (!credits) {
      return safeKey(key, {
        creditStatus: "warning",
        creditMessage: "Credits not found in API response.",
      });
    }

    const updated = await prisma.ipApiKey.update({
      where: { id: key.id },
      data: {
        creditsUsed: Number(credits.used || 0),
        creditsRemain: Number(credits.remaining || credits.remain || 0),
        lastCheckedAt: new Date(),
      },
    });

    return safeKey(updated, { creditStatus: "ok" });
  } catch (error) {
    return safeKey(key, {
      creditStatus: "error",
      creditMessage: error.message || "Credit sync failed.",
    });
  }
};

const syncAllKeysCredits = async (ownerWhere = {}) => {
  const allKeys = await prisma.ipApiKey.findMany({
    where: ownerWhere,
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  const syncedKeys = [];

  for (const key of allKeys) {
    const synced = await syncCreditsForKey(key);
    syncedKeys.push(synced);
  }

  return syncedKeys;
};

const listIpKeys = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    // Adopt legacy keys that were added directly in the backend (no owner)
    // so the super admin (workspace owner) becomes their owner. After this,
    // every admin sees and uses ONLY their own keys.
    if (isSuperAdmin(req.user)) {
      await prisma.ipApiKey.updateMany({
        where: { createdBy: null },
        data: { createdBy: req.user.id },
      });
    }

    const keys = await prisma.ipApiKey.findMany({
      where: { createdBy: req.user.id },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    });

    return res.json({
      success: true,
      keys: keys.map((key) => safeKey(key)),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const createIpKey = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const { name, username, apiKey, ipinfoToken, isActive } = req.body;

    if (!name || !username || !apiKey) {
      return res.status(400).json({
        success: false,
        message: "Name, username and API key are required",
      });
    }

    if (isActive) {
      await prisma.ipApiKey.updateMany({
        where: { createdBy: req.user.id },
        data: { isActive: false },
      });
    }

    const key = await prisma.ipApiKey.create({
      data: {
        name: String(name).trim(),
        username: String(username).trim(),
        apiKey: String(apiKey).trim(),
        ipinfoToken: ipinfoToken ? String(ipinfoToken).trim() : null,
        isActive: Boolean(isActive),
        createdBy: req.user.id,
      },
    });

    const synced = await syncCreditsForKey(key);

    return res.status(201).json({
      success: true,
      message: "IP key added successfully",
      key: synced,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const activateIpKey = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const id = Number(req.params.id);
    const existing = await prisma.ipApiKey.findUnique({ where: { id } });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Key not found" });
    }

    if (!isSuperAdmin(req.user) && existing.createdBy !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only use your own keys" });
    }

    const ownerId = existing.createdBy == null ? req.user.id : existing.createdBy;
    await prisma.ipApiKey.updateMany({
      where: { createdBy: ownerId },
      data: { isActive: false },
    });

    const key = await prisma.ipApiKey.update({ where: { id }, data: { isActive: true, createdBy: ownerId } });
    const synced = await syncCreditsForKey(key);

    return res.json({ success: true, message: "Key activated", key: synced });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const syncIpKeyCredits = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const id = Number(req.params.id);
    const key = await prisma.ipApiKey.findUnique({ where: { id } });

    if (!key) {
      return res.status(404).json({ success: false, message: "Key not found" });
    }

    if (!isSuperAdmin(req.user) && key.createdBy !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only use your own keys" });
    }

    const synced = await syncCreditsForKey(key);

    return res.json({ success: true, message: "Credits synced", key: synced });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to sync credits",
    });
  }
};

const syncAllIpKeysCredits = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const keys = await syncAllKeysCredits(
      { createdBy: req.user.id }
    );

    return res.json({
      success: true,
      message: "All credits synced",
      keys,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to sync all credits",
    });
  }
};

const deleteIpKey = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const id = Number(req.params.id);
    const existing = await prisma.ipApiKey.findUnique({ where: { id } });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Key not found" });
    }

    if (!isSuperAdmin(req.user) && existing.createdBy !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only delete your own keys" });
    }

    await prisma.ipApiKey.delete({ where: { id } });

    return res.json({ success: true, message: "Key deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  listIpKeys,
  createIpKey,
  activateIpKey,
  syncIpKeyCredits,
  syncAllIpKeysCredits,
  deleteIpKey,
  syncCreditsForKey,
};
