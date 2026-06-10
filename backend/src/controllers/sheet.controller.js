const xlsx = require("xlsx");
const ExcelJS = require("exceljs");
const prisma = require("../config/prisma");

const allowedStatuses = ["pending", "checked", "skipped", "invalid"];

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

const formatDate = (date) => {
  return date ? new Date(date).toISOString() : "";
};

const formatCheckedBy = (checker) => {
  return checker ? `${checker.name} (${checker.email})` : "";
};

const uploadSheet = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only admin can upload sheets" });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: "Excel file is required" });
    }

    const existingSheet = await prisma.sheet.findFirst({
  where: {
    name: req.file.originalname,
  },
});

if (existingSheet) {
  return res.status(409).json({
    success: false,
    message:
      "A sheet with this file name already exists. Please rename the file and upload again.",
  });
}

    const workbook = xlsx.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const rows = xlsx.utils.sheet_to_json(worksheet, { defval: "" });

    if (!rows.length) {
      return res.status(400).json({ success: false, message: "Excel sheet is empty" });
    }

    const sheet = await prisma.sheet.create({
      data: {
        name: req.file.originalname,
        fileName: req.file.filename,
        uploadedBy: req.user.id,
      },
    });

    const formattedRows = rows.map((row) => ({
      sheetId: sheet.id,
      rowData: row,
      status: "pending",
    }));

    await prisma.sheetRow.createMany({ data: formattedRows });

    return res.status(201).json({
      success: true,
      message: "Excel file uploaded successfully",
      sheet,
      totalRows: formattedRows.length,
    });
  } catch (error) {
    console.error("Upload Sheet Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to upload Excel file",
      error: error.message,
    });
  }
};

const getSheets = async (req, res) => {
  try {
    const whereCondition =
      req.user.role === "admin"
        ? {}
        : {
            OR: [
              { uploadedBy: req.user.id },
              { access: { some: { userId: req.user.id } } },
            ],
          };

    const sheets = await prisma.sheet.findMany({
      where: whereCondition,
      orderBy: { createdAt: "desc" },
      include: {
        uploader: { select: { id: true, name: true, email: true, role: true } },
        access: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
        },
        rows: { select: { id: true, status: true } },
        _count: { select: { rows: true } },
      },
    });

    const formattedSheets = sheets.map((sheet) => {
      const checked = sheet.rows.filter((row) => row.status === "checked").length;
      const pending = sheet.rows.filter((row) => row.status === "pending").length;
      const skipped = sheet.rows.filter((row) => row.status === "skipped").length;
      const invalid = sheet.rows.filter((row) => row.status === "invalid").length;

      return {
        ...sheet,
        rowCount: sheet._count.rows,
        totalRows: sheet._count.rows,
        checked,
        unchecked: pending + skipped + invalid,
        pending,
        skipped,
        invalid,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Sheets fetched successfully",
      totalSheets: formattedSheets.length,
      sheets: formattedSheets,
    });
  } catch (error) {
    console.error("Get Sheets Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch sheets",
      error: error.message,
    });
  }
};

const getSheetById = async (req, res) => {
  try {
    const sheetId = Number(req.params.id);

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
    }

    const sheet = await prisma.sheet.findFirst({
      where: getSheetAccessCondition(sheetId, req.user),
      include: {
        uploader: { select: { id: true, name: true, email: true, role: true } },
        access: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } },
          },
        },
      },
    });

    if (!sheet) {
      return res.status(404).json({
        success: false,
        message: "Sheet not found or access denied",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Sheet fetched successfully",
      sheet,
    });
  } catch (error) {
    console.error("Get Sheet By Id Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch sheet",
      error: error.message,
    });
  }
};

const getSheetRows = async (req, res) => {
  try {
    const sheetId = Number(req.params.id);
    const { status } = req.query;

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
    }

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Allowed: pending, checked, skipped, invalid",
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

    const rows = await prisma.sheetRow.findMany({
      where: { sheetId, ...(status ? { status } : {}) },
      orderBy: { id: "asc" },
      include: {
        checker: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Sheet rows fetched successfully",
      sheetId,
      status: status || "all",
      totalRows: rows.length,
      rows,
    });
  } catch (error) {
    console.error("Get Sheet Rows Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch sheet rows",
      error: error.message,
    });
  }
};

const getSheetStatusCounts = async (req, res) => {
  try {
    const sheetId = Number(req.params.id);

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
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

    const groupedCounts = await prisma.sheetRow.groupBy({
      by: ["status"],
      where: { sheetId },
      _count: { status: true },
    });

    const counts = { pending: 0, checked: 0, skipped: 0, invalid: 0 };

    groupedCounts.forEach((item) => {
      counts[item.status] = item._count.status;
    });

    const totalRows = counts.pending + counts.checked + counts.skipped + counts.invalid;

    return res.status(200).json({
      success: true,
      message: "Sheet status counts fetched successfully",
      sheetId,
      totalRows,
      counts,
      checked: counts.checked,
      unchecked: counts.pending + counts.skipped + counts.invalid,
      pending: counts.pending,
      skipped: counts.skipped,
      invalid: counts.invalid,
    });
  } catch (error) {
    console.error("Get Sheet Status Counts Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch sheet status counts",
      error: error.message,
    });
  }
};

const exportSheetRowsToExcel = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only admin can export sheets" });
    }

    const sheetId = Number(req.params.id);

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
    }

    const sheet = await prisma.sheet.findFirst({
      where: getSheetAccessCondition(sheetId, req.user),
      include: {
        rows: {
          orderBy: { id: "asc" },
          include: {
            checker: { select: { id: true, name: true, email: true, role: true } },
          },
        },
      },
    });

    if (!sheet) {
      return res.status(404).json({
        success: false,
        message: "Sheet not found or access denied",
      });
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Sheet Rows");
    const rowDataKeys = new Set();

    sheet.rows.forEach((row) => {
      Object.keys(row.rowData || {}).forEach((key) => rowDataKeys.add(key));
    });

    worksheet.columns = [
      { header: "Row ID", key: "rowId", width: 12 },
      ...Array.from(rowDataKeys).map((key) => ({ header: key, key, width: 22 })),
      { header: "System Status", key: "systemStatus", width: 18 },
      { header: "Checked By", key: "checkedBy", width: 25 },
      { header: "Checked At", key: "checkedAt", width: 25 },
      { header: "Created At", key: "createdAt", width: 25 },
    ];

    worksheet.getRow(1).font = { bold: true };

    sheet.rows.forEach((row) => {
      worksheet.addRow({
        rowId: row.id,
        ...(row.rowData || {}),
        systemStatus: row.status,
        checkedBy: formatCheckedBy(row.checker),
        checkedAt: formatDate(row.checkedAt),
        createdAt: formatDate(row.createdAt),
      });
    });

    worksheet.views = [{ state: "frozen", ySplit: 1 }];

    const safeSheetName = sheet.name.replace(/[^\w.-]/g, "_");
    const fileName = `${safeSheetName}_export.xlsx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);

    await workbook.xlsx.write(res);
    return res.end();
  } catch (error) {
    console.error("Export Sheet Rows To Excel Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to export sheet rows to Excel",
      error: error.message,
    });
  }
};

const updateSheetRowStatus = async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    const rowId = Number(req.params.rowId);
    const { status, rowData } = req.body;

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
    }

    if (!rowId) {
      return res.status(400).json({ success: false, message: "Invalid row id" });
    }

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Allowed: pending, checked, skipped, invalid",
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

    const updatedRow = await prisma.sheetRow.update({
      where: { id: rowId },
      data: {
        status,
        rowData: {
          ...(row.rowData || {}),
          ...(rowData || {}),
        },
        checkedBy: req.user.id,
        checkedAt: new Date(),
      },
      include: {
        checker: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Row status updated successfully",
      row: updatedRow,
    });
  } catch (error) {
    console.error("Update Row Status Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update row status",
      error: error.message,
    });
  }
};

const deleteSheet = async (req, res) => {
  try {
    const sheetId = Number(req.params.id);

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
    }

    const sheet = await prisma.sheet.findUnique({
      where: { id: sheetId },
    });

    if (!sheet) {
      return res.status(404).json({ success: false, message: "Sheet not found" });
    }

    await prisma.sheetAccess.deleteMany({ where: { sheetId } });
    await prisma.sheetRow.deleteMany({ where: { sheetId } });
    await prisma.sheet.delete({ where: { id: sheetId } });

    return res.status(200).json({
      success: true,
      message: "Sheet deleted successfully",
    });
  } catch (error) {
    console.error("Delete Sheet Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete sheet",
      error: error.message,
    });
  }
};

const giveSheetAccess = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only admin can give sheet access" });
    }

    const sheetId = Number(req.params.id);
    const userId = Number(req.body.userId);

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
    }

    if (!userId) {
      return res.status(400).json({ success: false, message: "User id is required" });
    }

    const sheet = await prisma.sheet.findUnique({ where: { id: sheetId } });

    if (!sheet) {
      return res.status(404).json({ success: false, message: "Sheet not found" });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (user.role === "admin") {
      return res.status(400).json({
        success: false,
        message: "Admin already has access to all sheets",
      });
    }

    const existingAccess = await prisma.sheetAccess.findFirst({
      where: { sheetId, userId },
      include: {
        sheet: true,
        user: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    if (existingAccess) {
      return res.status(200).json({
        success: true,
        message: "User already has access to this sheet",
        access: existingAccess,
      });
    }

    const access = await prisma.sheetAccess.create({
      data: { sheetId, userId },
      include: {
        sheet: true,
        user: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    return res.status(201).json({
      success: true,
      message: "Sheet access granted successfully",
      access,
    });
  } catch (error) {
    console.error("Give Sheet Access Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to give sheet access",
      error: error.message,
    });
  }
};

const removeSheetAccess = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Only admin can remove sheet access" });
    }

    const sheetId = Number(req.params.id);
    const userId = Number(req.params.userId);

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
    }

    if (!userId) {
      return res.status(400).json({ success: false, message: "Invalid user id" });
    }

    const existingAccess = await prisma.sheetAccess.findFirst({
      where: { sheetId, userId },
    });

    if (!existingAccess) {
      return res.status(404).json({
        success: false,
        message: "Sheet access not found",
      });
    }

    await prisma.sheetAccess.delete({ where: { id: existingAccess.id } });

    return res.status(200).json({
      success: true,
      message: "Sheet access removed successfully",
    });
  } catch (error) {
    console.error("Remove Sheet Access Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to remove sheet access",
      error: error.message,
    });
  }
};

const getAdminSheetUserStats = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admin can view user work stats",
      });
    }

    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    const rows = await prisma.sheetRow.findMany({
      where: {
        checkedBy: {
          not: null,
        },
      },
      orderBy: {
        checkedAt: "desc",
      },
      include: {
        checker: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        sheet: {
          select: {
            id: true,
            name: true,
            fileName: true,
          },
        },
      },
    });

    const totalSheets = await prisma.sheet.count();

    const accessRows = await prisma.sheetAccess.groupBy({
      by: ["userId"],
      _count: { sheetId: true },
    });

    const checkedSheetRows = await prisma.sheetRow.findMany({
      where: { checkedBy: { not: null } },
      select: { checkedBy: true, sheetId: true },
      distinct: ["checkedBy", "sheetId"],
    });

    const accessMap = new Map(accessRows.map((item) => [item.userId, item._count.sheetId]));
    const workedSheetMap = new Map();

    checkedSheetRows.forEach((row) => {
      if (!row.checkedBy) return;
      const current = workedSheetMap.get(row.checkedBy) || new Set();
      current.add(row.sheetId);
      workedSheetMap.set(row.checkedBy, current);
    });

    const usersWithSheetStats = users.map((user) => ({
      ...user,
      totalSheets,
      accessSheets: user.role === "admin" ? totalSheets : accessMap.get(user.id) || 0,
      workedSheets: workedSheetMap.get(user.id)?.size || 0,
    }));

    const stats = rows.map((row) => ({
      rowId: row.id,
      sheetId: row.sheetId,
      sheetName: row.sheet?.name || "Unknown Sheet",
      status: row.status,
      checkedAt: row.checkedAt,
      checkedById: row.checker?.id || null,
      checkedBy: row.checker?.name || "",
      checkedByEmail: row.checker?.email || "",
      checkedByRole: row.checker?.role || "",
      totalSheets,
      accessSheets: row.checker?.role === "admin" ? totalSheets : accessMap.get(row.checker?.id) || 0,
      workedSheets: workedSheetMap.get(row.checker?.id)?.size || 0,
      rowData: row.rowData || {},
    }));

    return res.status(200).json({
      success: true,
      message: "User work stats fetched successfully",
      total: stats.length,
      totalSheets,
      users: usersWithSheetStats,
      stats,
    });
  } catch (error) {
    console.error("Get Admin Sheet User Stats Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user work stats",
      error: error.message,
    });
  }
};

module.exports = {
  uploadSheet,
  getSheets,
  getSheetById,
  getSheetRows,
  getSheetStatusCounts,
  exportSheetRowsToExcel,
  updateSheetRowStatus,
  giveSheetAccess,
  removeSheetAccess,
  deleteSheet,
  getAdminSheetUserStats,
};