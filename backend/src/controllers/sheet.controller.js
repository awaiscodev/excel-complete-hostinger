const xlsx = require("xlsx");
const ExcelJS = require("exceljs");
const prisma = require("../config/prisma");
const { bumpRealtimeVersion, readRealtimeVersion } = require("../utils/realtime");

const allowedStatuses = ["pending", "reserved", "checked", "skipped", "invalid"];

const isAdminLike = (user) => user?.role === "admin" || user?.role === "super_admin";

const getSheetAccessCondition = (sheetId, user) => {
  // Super admin can open any sheet.
  if (user?.role === "super_admin") {
    return { id: sheetId };
  }
  // An admin can only open the sheets they uploaded themselves.
  if (user?.role === "admin") {
    return { id: sheetId, uploadedBy: user.id };
  }
  // A normal user can open sheets they uploaded or were granted access to.
  return {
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
    if (!isAdminLike(req.user)) {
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
      req.user.role === "super_admin"
        ? {}
        : req.user.role === "admin"
        ? { uploadedBy: req.user.id }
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
        _count: { select: { rows: true } },
      },
    });

    // Fast status counts: one aggregate query instead of loading every row of every sheet.
    const sheetIds = sheets.map((sheet) => sheet.id);
    const grouped = sheetIds.length
      ? await prisma.sheetRow.groupBy({
          by: ["sheetId", "status"],
          where: { sheetId: { in: sheetIds } },
          _count: { _all: true },
        })
      : [];

    const countsBySheet = new Map();
    grouped.forEach((item) => {
      const current = countsBySheet.get(item.sheetId) || {};
      current[item.status] = (current[item.status] || 0) + item._count._all;
      countsBySheet.set(item.sheetId, current);
    });

    const formattedSheets = sheets.map((sheet) => {
      const counts = countsBySheet.get(sheet.id) || {};
      const checked = counts.checked || 0;
      const pending = counts.pending || 0;
      const reserved = counts.reserved || 0;
      const skipped = counts.skipped || 0;
      const invalid = counts.invalid || 0;

      return {
        ...sheet,
        rowCount: sheet._count.rows,
        totalRows: sheet._count.rows,
        checked,
        unchecked: pending + reserved + skipped + invalid,
        pending,
        reserved,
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
      sheet: { ...sheet, fieldDefs: coerceFieldDefs(sheet.fieldDefs) },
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

    const counts = { pending: 0, reserved: 0, checked: 0, skipped: 0, invalid: 0 };

    groupedCounts.forEach((item) => {
      counts[item.status] = item._count.status;
    });

    const totalRows =
      counts.pending + counts.reserved + counts.checked + counts.skipped + counts.invalid;

    return res.status(200).json({
      success: true,
      message: "Sheet status counts fetched successfully",
      sheetId,
      totalRows,
      counts,
      checked: counts.checked,
      unchecked: counts.pending + counts.reserved + counts.skipped + counts.invalid,
      pending: counts.pending,
      reserved: counts.reserved,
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
    if (!isAdminLike(req.user)) {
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

const coerceFieldDefs = (value) => {
  let v = value;
  for (let i = 0; i < 3 && typeof v === "string"; i++) {
    try {
      v = JSON.parse(v);
    } catch {
      return [];
    }
  }
  return Array.isArray(v) ? v : [];
};

const normalizeFieldDefs = (value) => {
  if (!Array.isArray(value)) return null;
  const seen = new Set();
  const unique = [];
  for (const raw of value) {
    const name = String(raw == null ? "" : raw).trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(name);
  }
  return unique;
};

const updateSheetFields = async (req, res) => {
  try {
    const sheetId = Number(req.params.id);
    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
    }

    const fields = normalizeFieldDefs(req.body && req.body.fields);
    if (!fields || fields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one column name.",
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

    const updated = await prisma.sheet.update({
      where: { id: sheetId },
      data: { fieldDefs: JSON.stringify(fields) },
    });

    return res.status(200).json({
      success: true,
      message: "Columns updated successfully",
      fieldDefs: fields,
    });
  } catch (error) {
    console.error("Update Sheet Fields Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update columns",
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
        checkedBy: status === "pending" ? null : req.user.id,
        checkedAt: status === "pending" ? null : new Date(),
      },
      include: {
        checker: { select: { id: true, name: true, email: true, role: true } },
      },
    });

    bumpRealtimeVersion();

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

    // Only the owning admin (or super admin) may delete a sheet.
    if (!isAdminLike(req.user)) {
      return res.status(403).json({ success: false, message: "Only admin can delete sheets" });
    }
    if (req.user.role !== "super_admin" && sheet.uploadedBy !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only delete your own sheets" });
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
    if (!isAdminLike(req.user)) {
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

    // An admin can only grant access to sheets they own (super admin: any).
    if (req.user.role !== "super_admin" && sheet.uploadedBy !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only manage your own sheets" });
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
        grantedBy: { select: { id: true, name: true, email: true, role: true } },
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
      data: { sheetId, userId, grantedById: req.user.id },
      include: {
        sheet: true,
        user: { select: { id: true, name: true, email: true, role: true } },
        grantedBy: { select: { id: true, name: true, email: true, role: true } },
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
    if (!isAdminLike(req.user)) {
      return res
        .status(403)
        .json({ success: false, message: "Only admin can remove sheet access" });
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

    // An admin can only manage access for sheets they own (super admin: any).
    if (req.user.role !== "super_admin") {
      const ownedSheet = await prisma.sheet.findFirst({
        where: { id: sheetId, uploadedBy: req.user.id },
        select: { id: true },
      });
      if (!ownedSheet) {
        return res.status(403).json({ success: false, message: "You can only manage your own sheets" });
      }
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
    if (!isAdminLike(req.user)) {
      return res.status(403).json({
        success: false,
        message: "Only admin can view user work stats",
      });
    }

    // Super admin sees everything; an admin only sees their own sheets/users.
    const isSuper = req.user.role === "super_admin";

    const ownSheets = await prisma.sheet.findMany({
      where: isSuper ? {} : { uploadedBy: req.user.id },
      select: { id: true },
    });
    const ownSheetIds = ownSheets.map((sheet) => sheet.id);
    const rowSheetFilter = isSuper ? {} : { sheetId: { in: ownSheetIds } };

    const users = await prisma.user.findMany({
      where: isSuper ? {} : { role: "user", createdById: req.user.id },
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
        ...rowSheetFilter,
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

    const totalSheets = isSuper ? await prisma.sheet.count() : ownSheetIds.length;

    const accessRows = await prisma.sheetAccess.groupBy({
      by: ["userId"],
      where: isSuper ? {} : { sheetId: { in: ownSheetIds } },
      _count: { sheetId: true },
    });

    const checkedSheetRows = await prisma.sheetRow.findMany({
      where: { checkedBy: { not: null }, ...rowSheetFilter },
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
      accessSheets:
        row.checker?.role === "admin" ? totalSheets : accessMap.get(row.checker?.id) || 0,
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

// (duplicate module.exports removed - consolidated at end of file)

const getSheetRowById = async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    const rowId = Number(req.params.rowId);

    if (!sheetId || !rowId) {
      return res.status(400).json({ success: false, message: "Invalid sheet/row id" });
    }

    const sheet = await prisma.sheet.findFirst({
      where: getSheetAccessCondition(sheetId, req.user),
    });

    if (!sheet) {
      return res.status(404).json({ success: false, message: "Sheet not found or access denied" });
    }

    const row = await prisma.sheetRow.findFirst({
      where: { id: rowId, sheetId },
      include: { checker: { select: { id: true, name: true, email: true, role: true } } },
    });

    if (!row) {
      return res.status(404).json({ success: false, message: "Row not found" });
    }

    return res.status(200).json({ success: true, row, fieldDefs: coerceFieldDefs(sheet.fieldDefs) });
  } catch (error) {
    console.error("Get Sheet Row Error:", error);
    return res.status(500).json({ success: false, message: "Unable to fetch row" });
  }
};

const getRealtimeVersion = async (req, res) => {
  return res.status(200).json({ success: true, version: readRealtimeVersion() });
};

const claimSheetRow = async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    const rowId = Number(req.params.rowId);

    if (!sheetId || !rowId) {
      return res.status(400).json({ success: false, message: "Invalid sheet/row id" });
    }

    const sheet = await prisma.sheet.findFirst({
      where: getSheetAccessCondition(sheetId, req.user),
    });

    if (!sheet) {
      return res.status(404).json({ success: false, message: "Sheet not found or access denied" });
    }

    const row = await prisma.sheetRow.findFirst({
      where: { id: rowId, sheetId },
      include: { checker: { select: { id: true, name: true, email: true } } },
    });

    if (!row) {
      return res.status(404).json({ success: false, message: "Row not found in this sheet" });
    }

    const takenMessage =
      "This data is already being used by another user. Please select a different one.";
    const currentStatus = String(row.status || "pending").toLowerCase();

    // Already claimed/checked: allow the same user to reopen, block everyone else.
    if (currentStatus !== "pending") {
      if (row.checkedBy === req.user.id) {
        return res.status(200).json({ success: true, alreadyMine: true });
      }
      return res.status(409).json({
        success: false,
        code: "ROW_TAKEN",
        message: takenMessage,
        takenBy: row.checker ? row.checker.name || row.checker.email : "another user",
      });
    }

    const now = new Date().toLocaleString();
    const userLabel =
      (req.body && req.body.userLabel) || req.user.name || req.user.email || "Unknown";

    // Atomic claim: only succeeds while the row is still pending.
    const result = await prisma.sheetRow.updateMany({
      where: { id: rowId, sheetId, status: "pending" },
      data: {
        status: "reserved",
        checkedBy: req.user.id,
        checkedAt: new Date(),
        rowData: {
          ...(row.rowData || {}),
          Date: now,
          "User ID": userLabel,
        },
      },
    });

    // Lost the race (another user claimed it in the same moment).
    if (result.count === 0) {
      const latest = await prisma.sheetRow.findFirst({
        where: { id: rowId, sheetId },
        include: { checker: { select: { id: true, name: true, email: true } } },
      });
      return res.status(409).json({
        success: false,
        code: "ROW_TAKEN",
        message: takenMessage,
        takenBy:
          latest && latest.checker ? latest.checker.name || latest.checker.email : "another user",
      });
    }

    bumpRealtimeVersion();

    return res.status(200).json({ success: true, claimed: true, message: "Row reserved." });
  } catch (error) {
    console.error("Claim Sheet Row Error:", error);
    return res.status(500).json({ success: false, message: "Failed to claim row" });
  }
};

const bulkUpdateRowStatus = async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    const { rowIds, status } = req.body;

    if (!sheetId) {
      return res.status(400).json({ success: false, message: "Invalid sheet id" });
    }

    if (!Array.isArray(rowIds) || rowIds.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Please select at least one row." });
    }

    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Allowed: pending, reserved, checked, skipped, invalid",
      });
    }

    const sheet = await prisma.sheet.findFirst({
      where: getSheetAccessCondition(sheetId, req.user),
    });

    if (!sheet) {
      return res
        .status(404)
        .json({ success: false, message: "Sheet not found or access denied" });
    }

    const ids = rowIds.map(Number).filter(Boolean);

    // Moving rows back to pending releases them (clears the checker) so they
    // become available again. For other statuses, record who set it.
    const data =
      status === "pending"
        ? { status, checkedBy: null, checkedAt: null }
        : { status, checkedBy: req.user.id, checkedAt: new Date() };

    const result = await prisma.sheetRow.updateMany({
      where: { id: { in: ids }, sheetId },
      data,
    });

    bumpRealtimeVersion();

    return res.status(200).json({
      success: true,
      message: `${result.count} row(s) updated.`,
      count: result.count,
      status,
    });
  } catch (error) {
    console.error("Bulk Update Row Status Error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update rows", error: error.message });
  }
};

module.exports = {
  getRealtimeVersion,
  claimSheetRow,
  uploadSheet,
  getSheets,
  getSheetById,
  getSheetRows,
  getSheetRowById,   // ✅ ye zaroor ho
  getSheetStatusCounts,
  exportSheetRowsToExcel,
  updateSheetRowStatus,
  bulkUpdateRowStatus,
  updateSheetFields,
  giveSheetAccess,
  removeSheetAccess,
  deleteSheet,
  getAdminSheetUserStats,
};