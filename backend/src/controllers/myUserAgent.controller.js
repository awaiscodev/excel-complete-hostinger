const prisma = require("../config/prisma");
const xlsx = require("xlsx");
const { isAdminLike, isSuperAdmin, getOwnerAdminId } = require("../utils/tenancy");

// The 4 tabs shown on the "My User Agent" page.
const CATEGORIES = ["web", "android", "iphone_safari", "iphone_chrome"];

const CATEGORY_LABELS = {
  web: "Web User Agent",
  android: "Android User Agent",
  iphone_safari: "iPhone Safari",
  iphone_chrome: "iPhone Chrome",
};

// Detect which tab a user-agent string belongs to (case-insensitive search).
//  - iPhone + CriOS  -> iPhone Chrome
//  - iPhone + Version -> iPhone Safari
//  - Android         -> Android
//  - Windows/Window  -> Web
const detectCategory = (raw) => {
  const ua = String(raw || "").toLowerCase();
  if (!ua) return null;

  const hasIphone = ua.includes("iphone");
  if (hasIphone && ua.includes("crios")) return "iphone_chrome";
  if (hasIphone && ua.includes("version")) return "iphone_safari";
  if (ua.includes("android")) return "android";
  if (ua.includes("windows") || ua.includes("window")) return "web";

  return null;
};

// Pull every user-agent-looking cell out of the uploaded sheet and tag it with a
// category. We scan ALL columns/rows so the admin can paste agents anywhere.
const parseUserAgentsFromFile = (filePath) => {
  const workbook = xlsx.readFile(filePath);
  const result = [];
  const seen = new Set();

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const rows = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: "" });

    for (const row of rows) {
      if (!Array.isArray(row)) continue;

      for (const cell of row) {
        const ua = String(cell || "").trim();
        if (ua.length < 15) continue;

        const category = detectCategory(ua);
        if (!category) continue;
        if (seen.has(ua)) continue;

        seen.add(ua);
        result.push({ category, userAgent: ua.slice(0, 512) });
      }
    }
  }

  return result;
};

const countByCategory = (agents) => {
  const counts = { web: 0, android: 0, iphone_safari: 0, iphone_chrome: 0 };
  for (const agent of agents) {
    if (counts[agent.category] != null) counts[agent.category] += 1;
  }
  return counts;
};

const shuffle = (list) => {
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// ---------- Admin: upload a sheet ----------
const uploadMyUserAgentSheet = async (req, res) => {
  try {
    if (!isAdminLike(req.user)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: "Please select an Excel/CSV sheet." });
    }

    const agents = parseUserAgentsFromFile(req.file.path);

    if (!agents.length) {
      return res.status(400).json({
        success: false,
        message: "No recognizable user-agents found (need Windows / Android / iPhone agents).",
      });
    }

    const makeActive = String(req.body.isActive) === "true" || req.body.isActive === true;

    if (makeActive) {
      await prisma.myUserAgentSheet.updateMany({
        where: { uploadedBy: req.user.id },
        data: { isActive: false },
      });
    }

    const sheet = await prisma.myUserAgentSheet.create({
      data: {
        name: req.file.originalname,
        fileName: req.file.filename,
        isActive: makeActive,
        uploadedBy: req.user.id,
      },
    });

    await prisma.myUserAgent.createMany({
      data: agents.map((a) => ({
        sheetId: sheet.id,
        category: a.category,
        userAgent: a.userAgent,
        uploadedBy: req.user.id,
      })),
    });

    return res.status(201).json({
      success: true,
      message: `Uploaded ${agents.length} user-agents.`,
      sheet: { ...sheet, counts: countByCategory(agents), total: agents.length },
    });
  } catch (error) {
    console.error("Upload My User Agent Sheet Error:", error);
    return res.status(500).json({ success: false, message: error.message || "Upload failed." });
  }
};

// ---------- Admin: list sheets (own; super_admin sees all) ----------
const listMyUserAgentSheets = async (req, res) => {
  try {
    if (!isAdminLike(req.user)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const sheets = await prisma.myUserAgentSheet.findMany({
      where: isSuperAdmin(req.user) ? {} : { uploadedBy: req.user.id },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    });

    const ids = sheets.map((s) => s.id);
    const grouped = ids.length
      ? await prisma.myUserAgent.groupBy({
          by: ["sheetId", "category"],
          where: { sheetId: { in: ids } },
          _count: { _all: true },
        })
      : [];

    const countMap = {};
    for (const g of grouped) {
      if (!countMap[g.sheetId]) countMap[g.sheetId] = { web: 0, android: 0, iphone_safari: 0, iphone_chrome: 0 };
      if (countMap[g.sheetId][g.category] != null) countMap[g.sheetId][g.category] = g._count._all;
    }

    return res.json({
      success: true,
      sheets: sheets.map((s) => {
        const counts = countMap[s.id] || { web: 0, android: 0, iphone_safari: 0, iphone_chrome: 0 };
        const total = counts.web + counts.android + counts.iphone_safari + counts.iphone_chrome;
        return { ...s, counts, total };
      }),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ---------- Admin: set active sheet ----------
const setActiveMyUserAgentSheet = async (req, res) => {
  try {
    if (!isAdminLike(req.user)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const id = Number(req.params.id);
    const existing = await prisma.myUserAgentSheet.findUnique({ where: { id } });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Sheet not found" });
    }

    if (!isSuperAdmin(req.user) && existing.uploadedBy !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only use your own sheets" });
    }

    await prisma.myUserAgentSheet.updateMany({
      where: { uploadedBy: existing.uploadedBy },
      data: { isActive: false },
    });

    const sheet = await prisma.myUserAgentSheet.update({ where: { id }, data: { isActive: true } });

    return res.json({ success: true, message: "Active sheet updated", sheet });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ---------- Admin: delete sheet ----------
const deleteMyUserAgentSheet = async (req, res) => {
  try {
    if (!isAdminLike(req.user)) {
      return res.status(403).json({ success: false, message: "Admin only" });
    }

    const id = Number(req.params.id);
    const existing = await prisma.myUserAgentSheet.findUnique({ where: { id } });

    if (!existing) {
      return res.status(404).json({ success: false, message: "Sheet not found" });
    }

    if (!isSuperAdmin(req.user) && existing.uploadedBy !== req.user.id) {
      return res.status(403).json({ success: false, message: "You can only delete your own sheets" });
    }

    await prisma.myUserAgentSheet.delete({ where: { id } });

    return res.json({ success: true, message: "Sheet deleted" });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ---------- Any user: category counts of the owner-admin's active sheet ----------
const getActiveCategories = async (req, res) => {
  try {
    const ownerAdminId = getOwnerAdminId(req.user);

    const active = await prisma.myUserAgentSheet.findFirst({
      where: { isActive: true, uploadedBy: ownerAdminId },
      orderBy: { updatedAt: "desc" },
    });

    if (!active) {
      return res.json({ success: true, active: null, categories: [] });
    }

    const grouped = await prisma.myUserAgent.groupBy({
      by: ["category"],
      where: { sheetId: active.id },
      _count: { _all: true },
    });

    const countMap = {};
    for (const g of grouped) countMap[g.category] = g._count._all;

    return res.json({
      success: true,
      active: { id: active.id, name: active.name },
      categories: CATEGORIES.map((key) => ({
        key,
        label: CATEGORY_LABELS[key],
        count: countMap[key] || 0,
      })),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// ---------- Any user: generate random user-agents for a tab ----------
const generateMyUserAgents = async (req, res) => {
  try {
    const category = String(req.body.category || "").trim();
    if (!CATEGORIES.includes(category)) {
      return res.status(400).json({ success: false, message: "Invalid category" });
    }

    let count = Number(req.body.count || 10);
    if (!Number.isFinite(count) || count < 1) count = 1;
    if (count > 100) count = 100;

    const ownerAdminId = getOwnerAdminId(req.user);

    const active = await prisma.myUserAgentSheet.findFirst({
      where: { isActive: true, uploadedBy: ownerAdminId },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });

    if (!active) {
      return res.status(400).json({ success: false, message: "No active user-agent sheet. Ask your admin to upload one." });
    }

    // One indexed query; random selection done in memory for speed.
    const rows = await prisma.myUserAgent.findMany({
      where: { sheetId: active.id, category },
      select: { userAgent: true },
    });

    if (!rows.length) {
      return res.status(404).json({ success: false, message: "No user-agents found for this tab." });
    }

    const picked = shuffle(rows.map((r) => r.userAgent)).slice(0, count);

    return res.json({
      success: true,
      category,
      total: rows.length,
      userAgents: picked,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  uploadMyUserAgentSheet,
  listMyUserAgentSheets,
  setActiveMyUserAgentSheet,
  deleteMyUserAgentSheet,
  getActiveCategories,
  generateMyUserAgents,
};
