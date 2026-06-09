const xlsx = require("xlsx");
const prisma = require("../config/prisma");

const normalizeKey = (key) => String(key || "").trim().toLowerCase();

const getCellValue = (row, key) => {
  const foundKey = Object.keys(row).find((item) => normalizeKey(item) === key);
  return foundKey ? String(row[foundKey] || "").trim() : "";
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

module.exports = {
  uploadIpLinkSheet,
  getIpLinkSheets,
  setActiveIpLinkSheet,
  deleteIpLinkSheet,
  getIpLinkOptions,
  generateIpLink,
};
