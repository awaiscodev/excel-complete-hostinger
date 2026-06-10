// backend/src/controllers/ip.controller.js

const prisma = require("../config/prisma");

const SCAMALYTICS_USERNAME =
  process.env.SCAMALYTICS_USERNAME || "6a289fe50f8bf";

const SCAMALYTICS_API_KEY =
  process.env.SCAMALYTICS_API_KEY ||
  "e1e526d68827f2deb62fc693b895122ba45420b6745ecc415b2f6d650cef90d6";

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

const normalizeScamalyticsData = (payload = {}, ip = "") => {
  const score =
    payload.score ??
    payload.scamalytics_score ??
    payload.fraud_score ??
    payload.risk_score ??
    payload.ip_score ??
    null;

  return {
    score: score === null || score === undefined || score === "" ? null : String(score),
    risk: payload.risk || payload.risk_level || null,

    proxy:
      toBoolean(payload.is_proxy) ||
      toBoolean(payload.public_proxy) ||
      toBoolean(payload.web_proxy) ||
      toBoolean(payload.proxy),

    vpn:
      toBoolean(payload.is_vpn) ||
      toBoolean(payload.anonymizing_vpn) ||
      toBoolean(payload.vpn),

    tor:
      toBoolean(payload.is_tor) ||
      toBoolean(payload.tor) ||
      toBoolean(payload.tor_exit_node),

    hosting:
      toBoolean(payload.is_datacenter) ||
      toBoolean(payload.datacenter) ||
      toBoolean(payload.server) ||
      toBoolean(payload.is_server) ||
      toBoolean(payload.hosting),

    source: "Scamalytics",
    url: payload.scamalytics_url || `https://scamalytics.com/ip/${ip}`,
    raw: payload,
  };
};

const performScamalyticsLookup = async (ip) => {
  try {
    const response = await fetch(
      `https://scamalytics.com/ip/${encodeURIComponent(ip)}`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0",
          Accept: "text/html",
        },
      }
    );

    const html = await response.text();

    console.log("SCAM STATUS:", response.status);
console.log("HTML LENGTH:", html.length);
console.log("HAS FRAUD SCORE:", html.includes("Fraud Score"));
console.log("FIRST 500:", html.substring(0, 500));

    const scoreMatch =
      html.match(/Fraud Score:\s*(\d+)/i) ||
      html.match(/Fraud Score[^0-9]*(\d+)/i);

    const score = scoreMatch ? scoreMatch[1] : null;

    const proxy =
      /Public Proxy[\s\S]{0,100}?Yes/i.test(html) ||
      /Web Proxy[\s\S]{0,100}?Yes/i.test(html);

    const vpn =
      /Anonymizing VPN[\s\S]{0,100}?Yes/i.test(html);

    const tor =
      /Tor Exit Node[\s\S]{0,100}?Yes/i.test(html);

    const hosting =
      /Server[\s\S]{0,100}?Yes/i.test(html);

    return {
      score,
      risk: null,
      proxy,
      vpn,
      tor,
      hosting,
      source: "Scamalytics",
      url: `https://scamalytics.com/ip/${ip}`,
      raw: null,
    };
  } catch (error) {
    console.log("Scamalytics Scrape Error:", error.message);

    return {
      score: null,
      risk: null,
      proxy: false,
      vpn: false,
      tor: false,
      hosting: false,
      source: "Scamalytics",
      url: `https://scamalytics.com/ip/${ip}`,
      raw: null,
    };
  }
};

const performIpLookup = async (ip) => {
  const token = process.env.IPINFO_TOKEN;

  if (!token) {
    const error = new Error("IPINFO_TOKEN missing in .env");
    error.statusCode = 500;
    throw error;
  }

  const [ipInfoResponse, scamalytics] = await Promise.all([
    fetch(`https://ipinfo.io/${ip}/json?token=${token}`),
    performScamalyticsLookup(ip),
  ]);

  const data = await ipInfoResponse.json();

  if (!ipInfoResponse.ok || data.error) {
    const error = new Error(data?.error?.message || "Invalid IP address");
    error.statusCode = ipInfoResponse.status || 400;
    throw error;
  }

  const [latitude, longitude] = data.loc ? data.loc.split(",") : [null, null];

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

    const data = await performIpLookup(ip);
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
      row.rowData["ip"] ||
      row.rowData["IP"] ||
      row.rowData["Ip"] ||
      row.rowData["ip_address"];

    if (!ip) {
      return res.status(400).json({
        success: false,
        message: "IP address not found in this row",
      });
    }

    const data = await performIpLookup(ip);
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

const getIpLogs = async (req, res) => {
  try {
    const whereCondition = req.user.role === "admin" ? {} : { userId: req.user.id };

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

module.exports = {
  lookupIp,
  lookupIpFromSheetRow,
  getIpLogs,
  performIpLookup,
  performScamalyticsLookup,
  createIpSearchLog,
  formatIpLookupResponse,
};