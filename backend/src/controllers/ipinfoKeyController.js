const prisma = require("../config/prisma");
const { isSuperAdmin } = require("../utils/tenancy");

const IPINFO_API_BASE_URL =
  process.env.IPINFO_API_BASE_URL || "https://ipinfo.io";

// Default monthly request allowance for an IPinfo token (free plan = 50k).
// Override per environment if needed.
const DEFAULT_IPINFO_MONTHLY_LIMIT = Number(
  process.env.IPINFO_MONTHLY_LIMIT || 50000
);

const isAdmin = (req) =>
  req.user?.role === "admin" ||
  req.user?.role === "ADMIN" ||
  req.user?.role === "super_admin";

const safeIpinfoKey = (item, extra = {}) => {
  const limit = Number(item.monthlyLimit || DEFAULT_IPINFO_MONTHLY_LIMIT);
  const used = Number(item.requestsUsed || 0);
  return {
    id: item.id,
    name: item.name,
    token: item.token || "",
    isActive: item.isActive,
    requestsUsed: used,
    monthlyLimit: limit,
    requestsRemain: Math.max(limit - used, 0),
    lastCheckedAt: item.lastCheckedAt,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    tokenStatus: extra.tokenStatus || item.status || "ok",
    tokenMessage: extra.tokenMessage || "",
  };
};

// Validate an IPinfo token against the IPinfo API.
// IPinfo does not expose remaining credits in its lookup response, so we use
// this only to confirm the token works; used/remaining are tracked locally.
const validateIpinfoToken = async (key) => {
  const baseUrl = IPINFO_API_BASE_URL.replace(/\/$/, "");
  const url = `${baseUrl}/8.8.8.8/json?token=${encodeURIComponent(key.token)}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json", "User-Agent": "Excel-Dashboard/1.0" },
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    let tokenStatus = "ok";
    let tokenMessage = "";

    if (response.status === 429) {
      tokenStatus = "warning";
      tokenMessage = "Monthly quota reached for this IPinfo token.";
    } else if (response.status === 401 || response.status === 403) {
      tokenStatus = "error";
      tokenMessage = "Invalid or unauthorized IPinfo token.";
    } else if (!response.ok || (payload && payload.error)) {
      tokenStatus = "error";
      tokenMessage =
        (payload && (payload.error?.message || payload.error)) ||
        `IPinfo error ${response.status}`;
    }

    const updated = await prisma.ipinfoKey.update({
      where: { id: key.id },
      data: { lastCheckedAt: new Date(), status: tokenStatus },
    });

    return safeIpinfoKey(updated, { tokenStatus, tokenMessage });
  } catch (error) {
    return safeIpinfoKey(key, {
      tokenStatus: "error",
      tokenMessage: error.message || "Token validation failed.",
    });
  }
};

const validateAllIpinfoKeys = async (ownerWhere = {}) => {
  const allKeys = await prisma.ipinfoKey.findMany({
    where: ownerWhere,
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
  });

  const result = [];
  for (const key of allKeys) {
    result.push(await validateIpinfoToken(key));
  }
  return result;
};

const listIpinfoKeys = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    // Adopt legacy tokens added directly in the backend (no owner) so the
    // super admin owns them. After this, every admin sees/uses ONLY their own.
    if (isSuperAdmin(req.user)) {
      await prisma.ipinfoKey.updateMany({
        where: { createdBy: null },
        data: { createdBy: req.user.id },
      });
    }

    const keys = await prisma.ipinfoKey.findMany({
      where: { createdBy: req.user.id },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    });

    return res.json({ success: true, keys: keys.map((k) => safeIpinfoKey(k)) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const createIpinfoKey = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const { name, token, isActive, monthlyLimit } = req.body;

    if (!name || !token) {
      return res
        .status(400)
        .json({ success: false, message: "Name and IPinfo token are required" });
    }

    if (isActive) {
      await prisma.ipinfoKey.updateMany({
        where: { createdBy: req.user.id },
        data: { isActive: false },
      });
    }

    const key = await prisma.ipinfoKey.create({
      data: {
        name: String(name).trim(),
        token: String(token).trim(),
        isActive: Boolean(isActive),
        monthlyLimit: monthlyLimit
          ? Number(monthlyLimit)
          : DEFAULT_IPINFO_MONTHLY_LIMIT,
        requestsUsed: 0,
        createdBy: req.user.id,
      },
    });

    const validated = await validateIpinfoToken(key);

    return res.status(201).json({
      success: true,
      message: "IPinfo token added successfully",
      key: validated,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const activateIpinfoKey = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const id = Number(req.params.id);
    const existing = await prisma.ipinfoKey.findUnique({ where: { id } });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Token not found" });
    }

    if (!isSuperAdmin(req.user) && existing.createdBy !== req.user.id) {
      return res
        .status(403)
        .json({ success: false, message: "You can only use your own tokens" });
    }

    const ownerId = existing.createdBy == null ? req.user.id : existing.createdBy;
    await prisma.ipinfoKey.updateMany({
      where: { createdBy: ownerId },
      data: { isActive: false },
    });

    const key = await prisma.ipinfoKey.update({
      where: { id },
      data: { isActive: true, createdBy: ownerId },
    });
    const validated = await validateIpinfoToken(key);

    return res.json({ success: true, message: "Token activated", key: validated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const syncIpinfoKey = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const id = Number(req.params.id);
    const key = await prisma.ipinfoKey.findUnique({ where: { id } });

    if (!key) {
      return res.status(404).json({ success: false, message: "Token not found" });
    }

    if (!isSuperAdmin(req.user) && key.createdBy !== req.user.id) {
      return res
        .status(403)
        .json({ success: false, message: "You can only use your own tokens" });
    }

    const validated = await validateIpinfoToken(key);
    return res.json({ success: true, message: "Token checked", key: validated });
  } catch (error) {
    return res
      .status(500)
      .json({ success: false, message: error.message || "Failed to check token" });
  }
};

const syncAllIpinfoKeys = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const keys = await validateAllIpinfoKeys(
      { createdBy: req.user.id }
    );

    return res.json({ success: true, message: "All tokens checked", keys });
  } catch (error) {
    return res
      .status(500)
      .json({ success: false, message: error.message || "Failed to check tokens" });
  }
};

const deleteIpinfoKey = async (req, res) => {
  try {
    if (!isAdmin(req)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const id = Number(req.params.id);
    const existing = await prisma.ipinfoKey.findUnique({ where: { id } });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Token not found" });
    }

    if (!isSuperAdmin(req.user) && existing.createdBy !== req.user.id) {
      return res
        .status(403)
        .json({ success: false, message: "You can only delete your own tokens" });
    }

    await prisma.ipinfoKey.delete({ where: { id } });
    return res.json({ success: true, message: "Token deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  listIpinfoKeys,
  createIpinfoKey,
  activateIpinfoKey,
  syncIpinfoKey,
  syncAllIpinfoKeys,
  deleteIpinfoKey,
  validateIpinfoToken,
};
