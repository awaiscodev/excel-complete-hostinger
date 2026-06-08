// backend/src/controllers/ip.controller.js

const prisma = require("../config/prisma");

const getSheetAccessCondition = (sheetId, user) => {
  return user.role === "admin"
    ? { id: sheetId }
    : {
        id: sheetId,
        OR: [
          { uploadedBy: user.id },
          {
            access: {
              some: {
                userId: user.id,
              },
            },
          },
        ],
      };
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

const performIpLookup = async (ip) => {
  const token = process.env.IPINFO_TOKEN;

  if (!token) {
    const error = new Error("IPINFO_TOKEN missing in .env");
    error.statusCode = 500;
    throw error;
  }

  const response = await fetch(`https://ipinfo.io/${ip}/json?token=${token}`);
  const data = await response.json();

  if (!response.ok || data.error) {
    const error = new Error(data?.error?.message || "Invalid IP address");
    error.statusCode = response.status || 400;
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
    raw: data,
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
    latitude: data.latitude,
    longitude: data.longitude,
    lat: data.latitude,
    lon: data.longitude,
    loc: data.loc,
    isp: data.isp || data.org,
    org: data.org || data.isp,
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

    const sheet = await prisma.sheet.findFirst({
      where: getSheetAccessCondition(sheetId, req.user),
    });

    if (!sheet) {
      return res.status(404).json({
        success: false,
        message: "Sheet not found or access denied",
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
    const whereCondition =
      req.user.role === "admin" ? {} : { userId: req.user.id };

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
};