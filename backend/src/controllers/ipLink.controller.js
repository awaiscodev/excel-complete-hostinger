const xlsx = require("xlsx");
const prisma = require("../config/prisma");
const fetch = require("node-fetch");
const { HttpsProxyAgent } = require("https-proxy-agent");
const { createIpSearchLog, formatIpLookupResponse, performIpLookup } = require("./ip.controller");

const normalizeKey = (key) => String(key || "").trim().toLowerCase();

const getCellValue = (row, key) => {
  const foundKey = Object.keys(row).find((item) => normalizeKey(item) === key);
  return foundKey ? String(row[foundKey] || "").trim() : "";
};

const parseProxyLink = (proxyLink) => {
  const cleanLink = String(proxyLink || "")
    .trim()
    .replace(/^https?:\/\//i, "");

  const parts = cleanLink.split(":");

  if (parts.length < 4) {
    const error = new Error("Proxy link format must be host:port:username:password.");
    error.statusCode = 400;
    throw error;
  }

  const host = parts[0];
  const port = parts[1];
  const username = parts.slice(2, -1).join(":");
  const password = parts[parts.length - 1];

  if (!host || !port || !username || !password) {
    const error = new Error("Invalid proxy link.");
    error.statusCode = 400;
    throw error;
  }

  return { host, port, username, password };
};

const isValidIp = (value) =>
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/.test(
    String(value || "").trim()
  );

const fetchText = async (url, options = {}) => {
  const response = await fetch(url, options);
  const text = await response.text();
  return { response, text };
};

const getProxyPublicIp = async (proxyLink) => {
  const proxy = parseProxyLink(proxyLink);

  const proxyUrl = `http://${encodeURIComponent(proxy.username)}:${encodeURIComponent(
    proxy.password
  )}@${proxy.host}:${proxy.port}`;

  const agent = new HttpsProxyAgent(proxyUrl);

  const endpoints = [
    "https://api.ipify.org",
    "https://icanhazip.com",
    "https://ifconfig.me/ip",
  ];

  let lastError = "Unable to extract IP from proxy.";

  for (const endpoint of endpoints) {
    try {
      const { response, text } = await fetchText(endpoint, {
        agent,
        timeout: 30000,
        headers: {
          "User-Agent": "SheetVault-IPLink/1.0",
          Accept: "text/plain",
        },
      });

      const ip = String(text || "").trim();

      if (response.ok && isValidIp(ip)) {
        return ip;
      }

      lastError = `Proxy IP service failed: ${response.status}`;
    } catch (error) {
      lastError = error.message;
    }
  }

  const error = new Error(lastError || "Proxy IP check failed.");
  error.statusCode = 400;
  throw error;
};

const lookupProxyIpInfo = async (proxyLink) => {
  const proxyIp = await getProxyPublicIp(proxyLink);
  return performIpLookup(proxyIp);
};

const uploadIpLinkSheet = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Please select Excel sheet." });
    }

    const workbook = xlsx.readFile(req.file.path);
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];
    const rows = xlsx.utils.sheet_to_json(worksheet, { defval: "" });

    if (!rows.length) {
      return res.status(400).json({ success: false, message: "Sheet is empty." });
    }

    const firstRow = rows[0];
    const baseLink = getCellValue(firstRow, "link");
    const baseIp = getCellValue(firstRow, "ip");
    const basePass = getCellValue(firstRow, "pass");

    if (!baseLink || !baseIp || !basePass) {
      return res.status(400).json({
        success: false,
        message: "Sheet must contain link, ip, pass columns.",
      });
    }

    const cleanRows = rows
      .map((row) => ({
        state: getCellValue(row, "state"),
        digits: getCellValue(row, "digits"),
      }))
      .filter((row) => row.state && row.digits);

    if (!cleanRows.length) {
      return res.status(400).json({
        success: false,
        message: "Sheet must contain state and digits data.",
      });
    }

    const sheet = await prisma.ipLinkSheet.create({
      data: {
        name: req.file.originalname,
        fileName: req.file.filename,
        baseLink,
        baseIp,
        basePass,
        uploadedBy: req.user.id,
        rows: { create: cleanRows },
      },
      include: { rows: true },
    });

    return res.status(201).json({
      success: true,
      message: "IP Link sheet uploaded successfully.",
      sheet,
    });
  } catch (error) {
    console.error("Upload IP Link Sheet Error:", error);
    return res.status(500).json({ success: false, message: "Unable to upload IP Link sheet." });
  }
};

const getIpLinkSheets = async (req, res) => {
  try {
    const sheets = await prisma.ipLinkSheet.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { rows: true, usages: true } },
      },
    });

    return res.status(200).json({ success: true, sheets });
  } catch (error) {
    console.error("Get IP Link Sheets Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load IP Link sheets." });
  }
};

const setActiveIpLinkSheet = async (req, res) => {
  try {
    const sheetId = Number(req.params.id);

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet selected." });
    }

    const sheet = await prisma.$transaction(async (tx) => {
      const existingSheet = await tx.ipLinkSheet.findUnique({ where: { id: sheetId } });

      if (!existingSheet) {
        throw new Error("SHEET_NOT_FOUND");
      }

      await tx.ipLinkSheet.updateMany({ data: { isActive: false } });
      return tx.ipLinkSheet.update({ where: { id: sheetId }, data: { isActive: true } });
    });

    return res.status(200).json({ success: true, message: "Active sheet updated.", sheet });
  } catch (error) {
    console.error("Set Active IP Link Sheet Error:", error);
    return res.status(500).json({ success: false, message: "Unable to set active sheet." });
  }
};

const deleteIpLinkSheet = async (req, res) => {
  try {
    const sheetId = Number(req.params.id);

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet selected." });
    }

    await prisma.ipLinkSheet.delete({ where: { id: sheetId } });
    return res.status(200).json({ success: true, message: "Sheet deleted successfully." });
  } catch (error) {
    console.error("Delete IP Link Sheet Error:", error);
    return res.status(500).json({ success: false, message: "Unable to delete sheet." });
  }
};

const getIpLinkOptions = async (req, res) => {
  try {
    const sheet = await prisma.ipLinkSheet.findFirst({
      where: { isActive: true },
      include: {
        rows: {
          orderBy: { id: "asc" },
          select: { id: true, state: true, digits: true },
        },
      },
    });

    if (!sheet) {
      return res.status(404).json({ success: false, message: "No active IP Link sheet found." });
    }

    const states = [...new Set(sheet.rows.map((row) => row.state).filter(Boolean))];
    const digits = [...new Set(sheet.rows.map((row) => row.digits).filter(Boolean))];

    return res.status(200).json({
      success: true,
      sheet: { id: sheet.id, name: sheet.name },
      rows: sheet.rows,
      states,
      digits,
    });
  } catch (error) {
    console.error("Get IP Link Options Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load IP Link options." });
  }
};

const generateIpLink = async (req, res) => {
  try {
    const { state, digits } = req.body;

    if (!state || !digits) {
      return res.status(400).json({ success: false, message: "Please select state and digits." });
    }

    const sheet = await prisma.ipLinkSheet.findFirst({
      where: { isActive: true },
      include: {
        rows: {
          orderBy: { id: "asc" },
          select: { id: true, state: true, digits: true },
        },
      },
    });

    if (!sheet) {
      return res.status(404).json({ success: false, message: "No active IP Link sheet found." });
    }

    const stateExists = sheet.rows.some((row) => row.state === state);
    const digitsExists = sheet.rows.some((row) => row.digits === digits);

    if (!stateExists || !digitsExists) {
      return res.status(400).json({
        success: false,
        message: "Selected state or digits does not exist in active sheet.",
      });
    }

    const finalLink = `${sheet.baseLink}${state}${sheet.baseIp}${digits}${sheet.basePass}`;
    const usageRow = sheet.rows[0];

    if (usageRow) {
      await prisma.ipLinkUsage.create({
        data: {
          sheetId: sheet.id,
          rowId: usageRow.id,
          userId: req.user.id,
          finalLink,
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Link generated successfully.",
      finalLink,
    });
  } catch (error) {
    console.error("Generate IP Link Error:", error);
    return res.status(500).json({ success: false, message: "Unable to generate IP Link." });
  }
};

const checkGeneratedIpLink = async (req, res) => {
  try {
    const { proxyLink, finalLink } = req.body;
    const linkToCheck = proxyLink || finalLink;

    if (!linkToCheck) {
      return res.status(400).json({ success: false, message: "Generated link is required." });
    }

    const data = await lookupProxyIpInfo(linkToCheck);

    if (!data.ip) {
      return res.status(400).json({ success: false, message: "IP not found from proxy link." });
    }

    const log = await createIpSearchLog(req.user.id, data.ip, data);

    return res.status(200).json({
      success: true,
      message: "Proxy IP checked successfully.",
      extractedIp: data.ip,
      data: formatIpLookupResponse(data),
      log,
    });
  } catch (error) {
    console.error("Check Generated IP Link Error:", error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Unable to check generated IP link.",
    });
  }
};

const checkBulkGeneratedIpLinks = async (req, res) => {
  try {
    const input = req.body.links || req.body.proxyLinks || req.body.text || "";
    const links = Array.isArray(input)
      ? input
      : String(input)
          .split(/[\n,]+/)
          .map((item) => item.trim())
          .filter(Boolean);

    const uniqueLinks = [...new Set(links)].slice(0, 100);

    if (!uniqueLinks.length) {
      return res.status(400).json({ success: false, message: "Please enter at least one proxy link." });
    }

    const results = [];

    for (const proxyLink of uniqueLinks) {
      try {
        const data = await lookupProxyIpInfo(proxyLink);
        const log = await createIpSearchLog(req.user.id, data.ip, {
          ...data,
          raw: { ...(data.raw || {}), sourceLink: proxyLink, lookupType: "bulk-link" },
        });

        results.push({
          success: true,
          input: proxyLink,
          finalLink: proxyLink,
          extractedIp: data.ip,
          ...formatIpLookupResponse(data),
          logId: log.id,
        });
      } catch (error) {
        results.push({
          success: false,
          input: proxyLink,
          finalLink: proxyLink,
          error: error.message || "Link lookup failed",
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Bulk link lookup completed",
      total: results.length,
      results,
    });
  } catch (error) {
    console.error("Bulk Generated IP Link Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Bulk link lookup failed",
    });
  }
};

module.exports = {
  uploadIpLinkSheet,
  getIpLinkSheets,
  setActiveIpLinkSheet,
  deleteIpLinkSheet,
  getIpLinkOptions,
  generateIpLink,
  checkGeneratedIpLink,
  checkBulkGeneratedIpLinks,
};