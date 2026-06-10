const prisma = require("../config/prisma");

const SCAMALYTICS_API_BASE_URL =
  process.env.SCAMALYTICS_API_BASE_URL || "https://api11.scamalytics.com/v3";

const isAdmin = (req) => req.user?.role === "admin" || req.user?.role === "ADMIN";

const safeKey = (item, extra = {}) => ({
  id: item.id,
  name: item.name,
  username: item.username,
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

const syncAllKeysCredits = async () => {
  const allKeys = await prisma.ipApiKey.findMany({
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

    const keys = await syncAllKeysCredits();

    return res.json({
      success: true,
      keys,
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

    const { name, username, apiKey, isActive } = req.body;

    if (!name || !username || !apiKey) {
      return res.status(400).json({
        success: false,
        message: "Name, username and API key are required",
      });
    }

    if (isActive) {
      await prisma.ipApiKey.updateMany({ data: { isActive: false } });
    }

    const key = await prisma.ipApiKey.create({
      data: {
        name: String(name).trim(),
        username: String(username).trim(),
        apiKey: String(apiKey).trim(),
        isActive: Boolean(isActive),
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

    await prisma.ipApiKey.updateMany({ data: { isActive: false } });

    const key = await prisma.ipApiKey.update({ where: { id }, data: { isActive: true } });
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

    const keys = await syncAllKeysCredits();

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
