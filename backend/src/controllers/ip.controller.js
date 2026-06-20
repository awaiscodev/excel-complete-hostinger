const prisma = require("../config/prisma");
const { mapWithConcurrency } = require("../utils/concurrency");
const { getOwnerAdminId } = require("../utils/tenancy");

const SCAMALYTICS_API_BASE_URL =
  process.env.SCAMALYTICS_API_BASE_URL || "https://api11.scamalytics.com/v3";

const getActiveScamalyticsKey = async (ownerAdminId = null) => {
  const activeWhere =
    ownerAdminId == null
      ? { isActive: true }
      : { isActive: true, createdBy: ownerAdminId };

  const activeKey = await prisma.ipApiKey.findFirst({
    where: activeWhere,
    orderBy: { updatedAt: "desc" },
  });

  // No .env fallback: every admin must add and activate their own key.
  return activeKey || null;
};

const getCurrentTimeByTimezone = (timezone) => {
  if (!timezone) return null;

  try {
    return new Date().toLocaleString("en-US", {
      timeZone: timezone,
      hour12: true,
    });
  } catch {
    return null;
  }
};

const toBoolean = (value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;

  const text = String(value || "").trim().toLowerCase();
  return ["yes", "true", "1", "y", "enabled", "detected"].includes(text);
};

const buildScamalyticsUrl = (ip, username, apiKey) => {
  const baseUrl = SCAMALYTICS_API_BASE_URL.replace(/\/$/, "");

  return `${baseUrl}/${encodeURIComponent(username)}/?key=${encodeURIComponent(
    apiKey
  )}&ip=${encodeURIComponent(ip)}`;
};

const normalizeScamalyticsData = (payload = {}, ip = "") => {
  const scam = payload.scamalytics || payload;

  const score =
    scam.scamalytics_score ??
    scam.score ??
    scam.fraud_score ??
    scam.risk_score ??
    scam.ip_score ??
    scam.fraudScore ??
    null;

  return {
    score:
      score === null || score === undefined || score === ""
        ? null
        : String(score),

    risk:
      scam.scamalytics_risk ||
      scam.risk ||
      scam.risk_level ||
      scam.riskLevel ||
      null,

    proxy:
      toBoolean(scam.scamalytics_proxy?.is_datacenter) ||
      toBoolean(scam.scamalytics_proxy?.is_vpn) ||
      toBoolean(scam.is_proxy) ||
      toBoolean(scam.public_proxy) ||
      toBoolean(scam.web_proxy) ||
      toBoolean(scam.proxy),

    vpn:
      toBoolean(scam.scamalytics_proxy?.is_vpn) ||
      toBoolean(scam.is_vpn) ||
      toBoolean(scam.anonymizing_vpn) ||
      toBoolean(scam.vpn),

    tor:
      toBoolean(scam.is_tor) ||
      toBoolean(scam.tor) ||
      toBoolean(scam.tor_exit_node),

    hosting:
      toBoolean(scam.scamalytics_proxy?.is_datacenter) ||
      toBoolean(scam.is_datacenter) ||
      toBoolean(scam.datacenter) ||
      toBoolean(scam.server) ||
      toBoolean(scam.is_server) ||
      toBoolean(scam.hosting),

    source: "Scamalytics",
    url:
      scam.scamalytics_url ||
      payload.scamalytics_url ||
      `https://scamalytics.com/ip/${ip}`,
    raw: payload,
  };
};

const performScamalyticsLookup = async (ip, ownerAdminId = null, preloadedKey) => {
  const activeKey =
    preloadedKey !== undefined ? preloadedKey : await getActiveScamalyticsKey(ownerAdminId);

  if (!activeKey) {
    console.log("Scamalytics skipped: no active key found");

    return {
      score: null,
      risk: null,
      proxy: false,
      vpn: false,
      tor: false,
      hosting: false,
      source: "Scamalytics",
      url: null,
      raw: null,
    };
  }

  const url = buildScamalyticsUrl(ip, activeKey.username, activeKey.apiKey);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "Excel-Dashboard/1.0",
      },
    });

    const rawText = await response.text();

    console.log("========== SCAMALYTICS DEBUG ==========");
    console.log("URL:", url.replace(activeKey.apiKey, "HIDDEN_API_KEY"));
    console.log("Status:", response.status);
    console.log("Content-Type:", response.headers.get("content-type"));
    console.log("Response First 1000:");
    console.log(rawText.substring(0, 1000));
    console.log("=======================================");

    let payload;

    try {
      payload = JSON.parse(rawText);
    } catch {
      console.error(
        "Scamalytics API Error: Invalid JSON response from Scamalytics API"
      );

      return {
        score: null,
        risk: null,
        proxy: false,
        vpn: false,
        tor: false,
        hosting: false,
        source: "Scamalytics",
        url,
        raw: {
          error: "Invalid JSON response from Scamalytics API",
          status: response.status,
          response: rawText.substring(0, 1000),
        },
      };
    }

    const credits = payload.scamalytics?.credits || payload.credits;

    if (activeKey.id && credits) {
      await prisma.ipApiKey.update({
        where: { id: activeKey.id },
        data: {
          creditsUsed: Number(credits.used || 0),
          creditsRemain: Number(credits.remaining || 0),
          lastCheckedAt: new Date(),
        },
      });
    }

    if (!response.ok) {
      console.error("Scamalytics API Error:", payload);

      return {
        score: null,
        risk: null,
        proxy: false,
        vpn: false,
        tor: false,
        hosting: false,
        source: "Scamalytics",
        url,
        raw: payload,
      };
    }

    return normalizeScamalyticsData(payload, ip);
  } catch (error) {
    console.error("Scamalytics API Fetch Error:", error.message);

    return {
      score: null,
      risk: null,
      proxy: false,
      vpn: false,
      tor: false,
      hosting: false,
      source: "Scamalytics",
      url,
      raw: {
        error: error.message,
      },
    };
  }
};

const getActiveIpinfoToken = async (ownerAdminId = null) => {
  try {
    return await prisma.ipinfoKey.findFirst({
      where: {
        isActive: true,
        ...(ownerAdminId == null ? {} : { createdBy: ownerAdminId }),
      },
    });
  } catch {
    return null;
  }
};

const performIpLookup = async (ip, ownerAdminId = null) => {
  const ownerKey = await getActiveScamalyticsKey(ownerAdminId);
  const activeIpinfoKey = await getActiveIpinfoToken(ownerAdminId);
  const token = activeIpinfoKey?.token || ownerKey?.ipinfoToken || "";

  if (!token) {
    const error = new Error(
      "No IPinfo token found. Add your IPinfo token in IP Key Changer."
    );
    error.statusCode = 400;
    throw error;
  }

  const [ipInfoResponse, scamalytics] = await Promise.all([
    fetch(`https://ipinfo.io/${encodeURIComponent(ip)}/json?token=${token}`),
    performScamalyticsLookup(ip, ownerAdminId, ownerKey),
  ]);

  const data = await ipInfoResponse.json();

  if (!ipInfoResponse.ok || data.error) {
    const error = new Error(data?.error?.message || "Invalid IP address");
    error.statusCode = ipInfoResponse.status || 400;
    throw error;
  }

  const [latitude, longitude] = data.loc ? data.loc.split(",") : [null, null];

  if (activeIpinfoKey?.id) {
    try {
      await prisma.ipinfoKey.update({
        where: { id: activeIpinfoKey.id },
        data: { requestsUsed: { increment: 1 }, lastCheckedAt: new Date() },
      });
    } catch (usageError) {
      // never block a lookup because of usage tracking
    }
  }

  return {
    ip: data.ip || ip,
    country: data.country || null,
    region: data.region || null,
    state: data.region || null,
    city: data.city || null,
    postal: data.postal || null,
    zip: data.postal || null,
    timezone: data.timezone || null,
    currentTime: getCurrentTimeByTimezone(data.timezone),
    latitude: latitude || null,
    longitude: longitude || null,
    loc: data.loc || null,
    org: data.org || null,
    isp: data.org || null,
    asn: data.org || null,

    score: scamalytics.score,
    risk: scamalytics.risk,
    proxy: scamalytics.proxy,
    vpn: scamalytics.vpn,
    tor: scamalytics.tor,
    hosting: scamalytics.hosting,
    proxyVpnSource: scamalytics.source,
    scamalyticsUrl: scamalytics.url,

    raw: {
      ipinfo: data,
      scamalytics: scamalytics.raw,
    },
  };
};

const createIpSearchLog = async (userId, ip, data) => {
  return prisma.ipSearchLog.create({
    data: {
      userId,
      ip,
      country: data.country || null,
      state: data.state || data.region || null,
      city: data.city || null,
      isp: data.isp || data.org || null,
      rawData: data.raw || data,
    },
  });
};

const formatIpLookupResponse = (data) => {
  return {
    score: data.score ?? null,
    fraudScore: data.score ?? null,
    scamalytics_score: data.score ?? null,
    risk: data.risk ?? null,

    ip: data.ip,
    country: data.country,
    state: data.state || data.region,
    region: data.region || data.state,
    city: data.city,
    postal: data.postal,
    zip: data.zip || data.postal,
    timezone: data.timezone,
    currentTime: data.currentTime,
    current_time: data.currentTime,
    isp: data.isp || data.org,
    org: data.org || data.isp,
    latitude: data.latitude,
    longitude: data.longitude,
    lat: data.latitude,
    lon: data.longitude,
    loc: data.loc,
    asn: data.asn || data.org || data.isp,

    proxy: Boolean(data.proxy),
    vpn: Boolean(data.vpn),
    tor: Boolean(data.tor),
    hosting: Boolean(data.hosting),
    isProxy: Boolean(data.proxy),
    isVpn: Boolean(data.vpn),
    isTor: Boolean(data.tor),
    isHosting: Boolean(data.hosting),

    proxyVpnSource: data.proxyVpnSource || "Scamalytics",
    scamalyticsUrl: data.scamalyticsUrl || null,
  };
};

const lookupIp = async (req, res) => {
  try {
    const { ip } = req.body;

    if (!ip) {
      return res.status(400).json({
        success: false,
        message: "IP address is required",
      });
    }

    const data = await performIpLookup(ip, getOwnerAdminId(req.user));
    const log = await createIpSearchLog(req.user.id, ip, data);

    return res.status(200).json({
      success: true,
      message: "IP lookup successful",
      data: formatIpLookupResponse(data),
      log,
    });
  } catch (error) {
    console.error("IP Lookup Error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to lookup IP",
    });
  }
};

const lookupIpFromSheetRow = async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    const rowId = Number(req.params.rowId);

    if (!sheetId || !rowId) {
      return res.status(400).json({
        success: false,
        message: "Invalid sheet id or row id",
      });
    }

    const row = await prisma.sheetRow.findFirst({
      where: { id: rowId, sheetId },
    });

    if (!row) {
      return res.status(404).json({
        success: false,
        message: "Row not found in this sheet",
      });
    }

    const ip =
      row.rowData["IP Address"] ||
      row.rowData.ip ||
      row.rowData.IP ||
      row.rowData.Ip ||
      row.rowData.ip_address;

    if (!ip) {
      return res.status(400).json({
        success: false,
        message: "IP address not found in this row",
      });
    }

    const data = await performIpLookup(ip, getOwnerAdminId(req.user));
    const log = await createIpSearchLog(req.user.id, ip, data);

    return res.status(200).json({
      success: true,
      message: "IP lookup from sheet row successful",
      sheetId,
      rowId,
      ip,
      data: formatIpLookupResponse(data),
      log,
    });
  } catch (error) {
    console.error("IP Lookup From Sheet Row Error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to lookup IP from sheet row",
    });
  }
};

const lookupBulkIps = async (req, res) => {
  try {
    const input = req.body.ips || req.body.ipList || req.body.bulkIps || req.body.text || "";
    const ips = Array.isArray(input)
      ? input
      : String(input)
          .split(/[\n,\s]+/)
          .map((item) => item.trim())
          .filter(Boolean);

    const uniqueIps = [...new Set(ips)].slice(0, 200);

    if (!uniqueIps.length) {
      return res.status(400).json({ success: false, message: "Please enter at least one IP." });
    }

    const ownerAdminId = getOwnerAdminId(req.user);

    const results = await mapWithConcurrency(uniqueIps, 8, async (ip) => {
      try {
        const data = await performIpLookup(ip, ownerAdminId);
        await createIpSearchLog(req.user.id, ip, data);
        return { success: true, input: ip, ...formatIpLookupResponse(data) };
      } catch (error) {
        return {
          success: false,
          input: ip,
          ip,
          error: error.message || "Lookup failed",
        };
      }
    });

    return res.status(200).json({
      success: true,
      message: "Bulk IP lookup completed",
      total: results.length,
      results,
    });
  } catch (error) {
    console.error("Bulk IP Lookup Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Bulk IP lookup failed",
    });
  }
};

const getIpLogs = async (req, res) => {
  try {
    let whereCondition;
    if (req.user.role === "super_admin") {
      // super admin sees every log
      whereCondition = {};
    } else if (req.user.role === "admin" || req.user.role === "ADMIN") {
      // an admin only sees logs of the users they created (and their own)
      const ownUsers = await prisma.user.findMany({
        where: { createdById: req.user.id },
        select: { id: true },
      });
      const allowedUserIds = [req.user.id, ...ownUsers.map((u) => u.id)];
      whereCondition = { userId: { in: allowedUserIds } };
    } else {
      whereCondition = { userId: req.user.id };
    }

    const logs = await prisma.ipSearchLog.findMany({
      where: whereCondition,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });

    return res.status(200).json({
      success: true,
      message: "IP logs fetched successfully",
      totalLogs: logs.length,
      logs,
    });
  } catch (error) {
    console.error("Get IP Logs Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch IP logs",
      error: error.message,
    });
  }
};

const deleteIpLogs = async (req, res) => {
  try {
    if (!(req.user.role === "admin" || req.user.role === "ADMIN" || req.user.role === "super_admin")) {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    const ids = Array.isArray(req.body.ids)
      ? req.body.ids.map((id) => Number(id)).filter(Boolean)
      : [];

    if (!ids.length) {
      return res.status(400).json({ success: false, message: "No logs selected for delete." });
    }

    let deleteWhere = { id: { in: ids } };
    if (req.user.role !== "super_admin") {
      // an admin can only delete logs of their own users (or self)
      const ownUsers = await prisma.user.findMany({
        where: { createdById: req.user.id },
        select: { id: true },
      });
      const allowedUserIds = [req.user.id, ...ownUsers.map((u) => u.id)];
      deleteWhere = { id: { in: ids }, userId: { in: allowedUserIds } };
    }

    const result = await prisma.ipSearchLog.deleteMany({
      where: deleteWhere,
    });

    return res.status(200).json({
      success: true,
      message: `${result.count} logs deleted successfully.`,
      deletedCount: result.count,
    });
  } catch (error) {
    console.error("Delete IP Logs Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete IP logs",
      error: error.message,
    });
  }
};

module.exports = {
  lookupIp,
  lookupIpFromSheetRow,
  lookupBulkIps,
  getIpLogs,
  deleteIpLogs,
  performIpLookup,
  performScamalyticsLookup,
  createIpSearchLog,
  formatIpLookupResponse,
};