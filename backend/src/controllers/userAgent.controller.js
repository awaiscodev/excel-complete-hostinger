const prisma = require("../config/prisma");

// ============================================================
// Helpers
// ============================================================

const randInt = (min, max) => {
  const lo = Math.min(Number(min), Number(max));
  const hi = Math.max(Number(min), Number(max));
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
};

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Ek REAL versions ki list se bina turant repeat kiye value uthata hai.
// Har batch ke liye list ko shuffle karke cycle karte hain - jab list
// khatam ho jaye to dobara shuffle karke chalu rakhte hain. Is se har
// generated link mein (jahan tak mumkin ho) ALAG real version aata hai.
const makeRotator = (list) => {
  const pool = Array.isArray(list) ? list.filter(Boolean) : [];
  let bag = [];
  return () => {
    if (!pool.length) return "";
    if (!bag.length) {
      bag = [...pool];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    return bag.pop();
  };
};

// Turns a textarea value (newline / comma separated) into a clean array.
const parseList = (value) =>
  String(value || "")
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);

// ============================================================
// WEB (desktop Chrome) user agents
// ============================================================

// Example: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36
// (KHTML, like Gecko) Chrome/148.0.7069.126 Safari/537.36
const buildUserAgent = (config) => {
  const vMin = Math.min(Number(config.versionMin), Number(config.versionMax));
  const vMax = Math.max(Number(config.versionMin), Number(config.versionMax));
  const sMin = Math.min(Number(config.versionStartMin), Number(config.versionStartMax));
  const sMax = Math.max(Number(config.versionStartMin), Number(config.versionStartMax));

  // Version # aur Version start row-wise pair hote hain (same offset).
  const maxOffset = Math.max(0, Math.min(vMax - vMin, sMax - sMin));
  const offset = randInt(0, maxOffset);

  const version = vMin + offset;
  const versionStart = sMin + offset;
  const randMid = randInt(config.randMidMin, config.randMidMax);
  const randEnd = randInt(config.randEndMin, config.randEndMax);

  return `${config.header}${version}${config.dotZero}${versionStart}${randMid}${config.midDot}${randEnd}${config.suffix}`;
};

const WEB_NUMERIC_FIELDS = [
  "versionMin",
  "versionMax",
  "versionStartMin",
  "versionStartMax",
  "randMidMin",
  "randMidMax",
  "randEndMin",
  "randEndMax",
];

const parseWebBody = (body) => {
  const data = {
    name: String(body.name || "").trim() || "Windows - Chrome",
    header: String(body.header ?? "").trim(),
    suffix: String(body.suffix ?? ""),
    dotZero: body.dotZero === undefined ? ".0." : String(body.dotZero),
    midDot: body.midDot === undefined ? "." : String(body.midDot),
    linksPerBatch: body.linksPerBatch ? Number(body.linksPerBatch) : 10,
  };
  for (const field of WEB_NUMERIC_FIELDS) data[field] = Number(body[field]);
  return data;
};

const validateWeb = (data) => {
  if (!data.header) return "Header text is required (e.g. the Mozilla/.../Chrome/ part).";
  for (const field of WEB_NUMERIC_FIELDS) {
    if (!Number.isFinite(data[field])) return `Invalid number for ${field}.`;
  }
  if (!Number.isFinite(data.linksPerBatch) || data.linksPerBatch < 1) data.linksPerBatch = 10;
  if (data.linksPerBatch > 100) data.linksPerBatch = 100;
  return null;
};

const getUserAgentConfigs = async (req, res) => {
  try {
    const configs = await prisma.userAgentConfig.findMany({ orderBy: { createdAt: "desc" } });
    return res.status(200).json({ success: true, configs });
  } catch (error) {
    console.error("Get User Agent Configs Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load user agent configs." });
  }
};

const createUserAgentConfig = async (req, res) => {
  try {
    const data = parseWebBody(req.body);
    const validationError = validateWeb(data);
    if (validationError) return res.status(400).json({ success: false, message: validationError });

    // Jo config save hoti hai wahi turant active ban jati hai.
    const config = await prisma.$transaction(async (tx) => {
      await tx.userAgentConfig.updateMany({ data: { isActive: false } });
      return tx.userAgentConfig.create({ data: { ...data, isActive: true, createdBy: req.user.id } });
    });

    return res.status(201).json({ success: true, message: "User agent config saved successfully.", config });
  } catch (error) {
    console.error("Create User Agent Config Error:", error);
    return res.status(500).json({ success: false, message: "Unable to save user agent config." });
  }
};

const updateUserAgentConfig = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Invalid config selected." });

    const data = parseWebBody(req.body);
    const validationError = validateWeb(data);
    if (validationError) return res.status(400).json({ success: false, message: validationError });

    const config = await prisma.$transaction(async (tx) => {
      await tx.userAgentConfig.updateMany({ data: { isActive: false } });
      return tx.userAgentConfig.update({ where: { id }, data: { ...data, isActive: true } });
    });

    return res.status(200).json({ success: true, message: "User agent config updated successfully.", config });
  } catch (error) {
    console.error("Update User Agent Config Error:", error);
    return res.status(500).json({ success: false, message: "Unable to update user agent config." });
  }
};

const setActiveUserAgentConfig = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Invalid config selected." });

    const config = await prisma.$transaction(async (tx) => {
      const existing = await tx.userAgentConfig.findUnique({ where: { id } });
      if (!existing) throw new Error("CONFIG_NOT_FOUND");
      await tx.userAgentConfig.updateMany({ data: { isActive: false } });
      return tx.userAgentConfig.update({ where: { id }, data: { isActive: true } });
    });

    return res.status(200).json({ success: true, message: "Active config updated.", config });
  } catch (error) {
    console.error("Set Active User Agent Config Error:", error);
    return res.status(500).json({ success: false, message: "Unable to set active config." });
  }
};

const deleteUserAgentConfig = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Invalid config selected." });
    await prisma.userAgentConfig.delete({ where: { id } });
    return res.status(200).json({ success: true, message: "Config deleted successfully." });
  } catch (error) {
    console.error("Delete User Agent Config Error:", error);
    return res.status(500).json({ success: false, message: "Unable to delete config." });
  }
};

const previewUserAgents = async (req, res) => {
  try {
    const data = parseWebBody(req.body);
    const validationError = validateWeb(data);
    if (validationError) return res.status(400).json({ success: false, message: validationError });

    const count = Math.min(Math.max(Number(req.body.count) || data.linksPerBatch || 10, 1), 100);
    const userAgents = Array.from({ length: count }, () => buildUserAgent(data));
    return res.status(200).json({ success: true, userAgents });
  } catch (error) {
    console.error("Preview User Agents Error:", error);
    return res.status(500).json({ success: false, message: "Unable to preview user agents." });
  }
};

const getActiveUserAgentConfig = async (req, res) => {
  try {
    const config = await prisma.userAgentConfig.findFirst({ where: { isActive: true } });
    if (!config) return res.status(404).json({ success: false, message: "No active user agent config found." });
    return res.status(200).json({
      success: true,
      config: { id: config.id, name: config.name, linksPerBatch: config.linksPerBatch },
    });
  } catch (error) {
    console.error("Get Active User Agent Config Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load active config." });
  }
};

const generateUserAgents = async (req, res) => {
  try {
    const config = await prisma.userAgentConfig.findFirst({ where: { isActive: true } });
    if (!config) return res.status(404).json({ success: false, message: "No active user agent config found." });

    const requested = Number(req.body.count) || config.linksPerBatch || 10;
    const count = Math.min(Math.max(requested, 1), 100);
    const userAgents = Array.from({ length: count }, () => buildUserAgent(config));

    return res.status(200).json({
      success: true,
      message: "User agents generated successfully.",
      config: { id: config.id, name: config.name },
      generatedAt: new Date().toISOString(),
      count: userAgents.length,
      userAgents,
    });
  } catch (error) {
    console.error("Generate User Agents Error:", error);
    return res.status(500).json({ success: false, message: "Unable to generate user agents." });
  }
};

// ============================================================
// ANDROID (mobile Chrome) user agents
// ============================================================

// Example: Mozilla/5.0 (Linux; Android 12; SM-N986U) AppleWebKit/537.36
// (KHTML, like Gecko) Chrome/139.0.7027.186 Mobile Safari/537.36
const buildAndroidUserAgent = (config) => {
  const models = parseList(config.models);
  const model = models.length ? pickRandom(models) : "";
  const androidVersion = randInt(config.androidVersionMin, config.androidVersionMax);

  // Version # aur Version start row-wise pair hote hain (same offset = 1st <-> 1st).
  const vMin = Math.min(Number(config.versionMin), Number(config.versionMax));
  const vMax = Math.max(Number(config.versionMin), Number(config.versionMax));
  const sMin = Math.min(Number(config.versionStartMin), Number(config.versionStartMax));
  const sMax = Math.max(Number(config.versionStartMin), Number(config.versionStartMax));
  const maxOffset = Math.max(0, Math.min(vMax - vMin, sMax - sMin));
  const offset = randInt(0, maxOffset);
  const version = vMin + offset;
  const versionStart = sMin + offset;

  const randMid = randInt(config.randMidMin, config.randMidMax);
  const randEnd = randInt(config.randEndMin, config.randEndMax);

  return `${config.osPrefix}${androidVersion}; ${model}${config.webkitPart}${version}${config.dotZero}${versionStart}${randMid}${config.midDot}${randEnd}${config.suffix}`;
};

const ANDROID_NUMERIC_FIELDS = [
  "androidVersionMin",
  "androidVersionMax",
  "versionMin",
  "versionMax",
  "versionStartMin",
  "versionStartMax",
  "randMidMin",
  "randMidMax",
  "randEndMin",
  "randEndMax",
];

const parseAndroidBody = (body) => {
  const data = {
    name: String(body.name || "").trim() || "Android - Chrome",
    osPrefix: body.osPrefix === undefined ? "Mozilla/5.0 (Linux; Android " : String(body.osPrefix),
    webkitPart:
      body.webkitPart === undefined
        ? ") AppleWebKit/537.36 (KHTML, like Gecko) Chrome/"
        : String(body.webkitPart),
    suffix: body.suffix === undefined ? " Mobile Safari/537.36" : String(body.suffix),
    dotZero: body.dotZero === undefined ? ".0." : String(body.dotZero),
    midDot: body.midDot === undefined ? "." : String(body.midDot),
    models: String(body.models ?? "").trim(),
    linksPerBatch: body.linksPerBatch ? Number(body.linksPerBatch) : 10,
  };
  for (const field of ANDROID_NUMERIC_FIELDS) data[field] = Number(body[field]);
  return data;
};

const validateAndroid = (data) => {
  if (!data.osPrefix) return "OS prefix is required (e.g. 'Mozilla/5.0 (Linux; Android ').";
  if (!data.webkitPart) return "WebKit/Chrome part is required.";
  if (parseList(data.models).length === 0) return "At least one device model is required.";
  for (const field of ANDROID_NUMERIC_FIELDS) {
    if (!Number.isFinite(data[field])) return `Invalid number for ${field}.`;
  }
  if (!Number.isFinite(data.linksPerBatch) || data.linksPerBatch < 1) data.linksPerBatch = 10;
  if (data.linksPerBatch > 100) data.linksPerBatch = 100;
  return null;
};

const getAndroidConfigs = async (req, res) => {
  try {
    const configs = await prisma.androidUserAgentConfig.findMany({ orderBy: { createdAt: "desc" } });
    return res.status(200).json({ success: true, configs });
  } catch (error) {
    console.error("Get Android Configs Error:", error);
    return res.status(500).json({ success: false, message: "Unable to load android configs." });
  }
};

const createAndroidConfig = async (req, res) => {
  try {
    const data = parseAndroidBody(req.body);
    const validationError = validateAndroid(data);
    if (validationError) return res.status(400).json({ success: false, message: validationError });

    const config = await prisma.$transaction(async (tx) => {
      await tx.androidUserAgentConfig.updateMany({ data: { isActive: false } });
      return tx.androidUserAgentConfig.create({ data: { ...data, isActive: true, createdBy: req.user.id } });
    });

    return res.status(201).json({ success: true, message: "Android config saved successfully.", config });
  } catch (error) {
    console.error("Create Android Config Error:", error);
    return res.status(500).json({ success: false, message: "Unable to save android config." });
  }
};

const updateAndroidConfig = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Invalid config selected." });

    const data = parseAndroidBody(req.body);
    const validationError = validateAndroid(data);
    if (validationError) return res.status(400).json({ success: false, message: validationError });

    const config = await prisma.$transaction(async (tx) => {
      await tx.androidUserAgentConfig.updateMany({ data: { isActive: false } });
      return tx.androidUserAgentConfig.update({ where: { id }, data: { ...data, isActive: true } });
    });

    return res.status(200).json({ success: true, message: "Android config updated successfully.", config });
  } catch (error) {
    console.error("Update Android Config Error:", error);
    return res.status(500).json({ success: false, message: "Unable to update android config." });
  }
};

const setActiveAndroidConfig = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Invalid config selected." });

    const config = await prisma.$transaction(async (tx) => {
      const existing = await tx.androidUserAgentConfig.findUnique({ where: { id } });
      if (!existing) throw new Error("CONFIG_NOT_FOUND");
      await tx.androidUserAgentConfig.updateMany({ data: { isActive: false } });
      return tx.androidUserAgentConfig.update({ where: { id }, data: { isActive: true } });
    });

    return res.status(200).json({ success: true, message: "Active android config updated.", config });
  } catch (error) {
    console.error("Set Active Android Config Error:", error);
    return res.status(500).json({ success: false, message: "Unable to set active android config." });
  }
};

const deleteAndroidConfig = async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: "Invalid config selected." });
    await prisma.androidUserAgentConfig.delete({ where: { id } });
    return res.status(200).json({ success: true, message: "Android config deleted successfully." });
  } catch (error) {
    console.error("Delete Android Config Error:", error);
    return res.status(500).json({ success: false, message: "Unable to delete android config." });
  }
};

const previewAndroidUserAgents = async (req, res) => {
  try {
    const data = parseAndroidBody(req.body);
    const validationError = validateAndroid(data);
    if (validationError) return res.status(400).json({ success: false, message: validationError });

    const count = Math.min(Math.max(Number(req.body.count) || data.linksPerBatch || 10, 1), 100);
    const userAgents = Array.from({ length: count }, () => buildAndroidUserAgent(data));
    return res.status(200).json({ success: true, userAgents });
  } catch (error) {
    console.error("Preview Android User Agents Error:", error);
    return res.status(500).json({ success: false, message: "Unable to preview android user agents." });
  }
};

const generateAndroidUserAgents = async (req, res) => {
  try {
    const config = await prisma.androidUserAgentConfig.findFirst({ where: { isActive: true } });
    if (!config) return res.status(404).json({ success: false, message: "No active android config found." });

    const requested = Number(req.body.count) || config.linksPerBatch || 10;
    const count = Math.min(Math.max(requested, 1), 100);
    const userAgents = Array.from({ length: count }, () => buildAndroidUserAgent(config));

    return res.status(200).json({
      success: true,
      message: "Android user agents generated successfully.",
      config: { id: config.id, name: config.name },
      generatedAt: new Date().toISOString(),
      count: userAgents.length,
      userAgents,
    });
  } catch (error) {
    console.error("Generate Android User Agents Error:", error);
    return res.status(500).json({ success: false, message: "Unable to generate android user agents." });
  }
};

// ============================================================
// iPHONE (Safari + Chrome) user agents
// ============================================================
//
// iPhone ke liye versions ko range se random banane ke bajaye admin REAL
// versions ki list (newline / comma separated) deta hai. Is se jo bhi version
// link mein aata hai wo hamesha real-exist karta hai.
//
// Safari example:
//   Mozilla/5.0 (iPhone; CPU iPhone OS 18_1_2 like Mac OS X)
//   AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2.1 Mobile/15E148 Safari/604.1
// Chrome (CriOS) example:
//   Mozilla/5.0 (iPhone; CPU iPhone OS 18_2_2 like Mac OS X)
//   AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0.6979.195 Mobile/15E148 Safari/604.1

const toUnderscoreVersion = (value) => String(value || "").trim().replace(/\./g, "_");

// Har config ke liye per-batch "pickers" (rotators) banate hain taake ek hi
// batch ke andar versions repeat na hon (jahan tak list allow kare).
const makeIphoneSafariPickers = (config) => ({
  ios: makeRotator(parseList(config.iosVersions)),
  safari: makeRotator(parseList(config.safariVersions)),
});

const makeIphoneChromePickers = (config) => ({
  ios: makeRotator(parseList(config.iosVersions)),
});

// pickers optional hai: agar na do to single-shot ke liye khud bana lega.
const buildIphoneSafariUserAgent = (config, pickers) => {
  const p = pickers || makeIphoneSafariPickers(config);
  const ios = toUnderscoreVersion(p.ios() || "18.0");
  const safari = p.safari() || "18.0";
  return `${config.osPrefix}${ios}${config.midPart}${safari}${config.suffix}`;
};

const buildIphoneChromeUserAgent = (config, pickers) => {
  const p = pickers || makeIphoneChromePickers(config);
  const ios = toUnderscoreVersion(p.ios() || "18.0");

  // CriOS version ab web/android ki tarah range (min-max) se banti hai.
  const vMin = Math.min(Number(config.versionMin), Number(config.versionMax));
  const vMax = Math.max(Number(config.versionMin), Number(config.versionMax));
  const sMin = Math.min(Number(config.versionStartMin), Number(config.versionStartMax));
  const sMax = Math.max(Number(config.versionStartMin), Number(config.versionStartMax));
  // Version # aur Version start row-wise pair hote hain (same offset).
  const maxOffset = Math.max(0, Math.min(vMax - vMin, sMax - sMin));
  const offset = randInt(0, maxOffset);
  const version = vMin + offset;
  const versionStart = sMin + offset;
  const randMid = randInt(config.randMidMin, config.randMidMax);
  const randEnd = randInt(config.randEndMin, config.randEndMax);

  const chrome = `${version}${config.dotZero}${versionStart}${randMid}${config.midDot}${randEnd}`;
  return `${config.osPrefix}${ios}${config.midPart}${chrome}${config.suffix}`;
};

const parseIphoneSafariBody = (body) => ({
  name: String(body.name || "").trim() || "iPhone - Safari",
  osPrefix:
    body.osPrefix === undefined ? "Mozilla/5.0 (iPhone; CPU iPhone OS " : String(body.osPrefix),
  midPart:
    body.midPart === undefined
      ? " like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/"
      : String(body.midPart),
  suffix: body.suffix === undefined ? " Mobile/15E148 Safari/604.1" : String(body.suffix),
  iosVersions: String(body.iosVersions ?? "").trim(),
  safariVersions: String(body.safariVersions ?? "").trim(),
  linksPerBatch: body.linksPerBatch ? Number(body.linksPerBatch) : 10,
});

const validateIphoneSafari = (data) => {
  if (!data.osPrefix) return "OS prefix is required.";
  if (!data.midPart) return "Middle (AppleWebKit/Version) part is required.";
  if (parseList(data.iosVersions).length === 0) return "At least one real iOS version is required.";
  if (parseList(data.safariVersions).length === 0) return "At least one real Safari version is required.";
  if (!Number.isFinite(data.linksPerBatch) || data.linksPerBatch < 1) data.linksPerBatch = 10;
  if (data.linksPerBatch > 100) data.linksPerBatch = 100;
  return null;
};

const IPHONE_CHROME_NUMERIC_FIELDS = [
  "versionMin",
  "versionMax",
  "versionStartMin",
  "versionStartMax",
  "randMidMin",
  "randMidMax",
  "randEndMin",
  "randEndMax",
];

const parseIphoneChromeBody = (body) => {
  const data = {
    name: String(body.name || "").trim() || "iPhone - Chrome",
    osPrefix:
      body.osPrefix === undefined ? "Mozilla/5.0 (iPhone; CPU iPhone OS " : String(body.osPrefix),
    midPart:
      body.midPart === undefined
        ? " like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/"
        : String(body.midPart),
    suffix: body.suffix === undefined ? " Mobile/15E148 Safari/604.1" : String(body.suffix),
    dotZero: body.dotZero === undefined ? ".0." : String(body.dotZero),
    midDot: body.midDot === undefined ? "." : String(body.midDot),
    iosVersions: String(body.iosVersions ?? "").trim(),
    linksPerBatch: body.linksPerBatch ? Number(body.linksPerBatch) : 10,
  };
  for (const field of IPHONE_CHROME_NUMERIC_FIELDS) data[field] = Number(body[field]);
  return data;
};

const validateIphoneChrome = (data) => {
  if (!data.osPrefix) return "OS prefix is required.";
  if (!data.midPart) return "Middle (AppleWebKit/CriOS) part is required.";
  if (parseList(data.iosVersions).length === 0) return "At least one real iOS version is required.";
  for (const field of IPHONE_CHROME_NUMERIC_FIELDS) {
    if (!Number.isFinite(data[field])) return `Invalid number for ${field}.`;
  }
  if (!Number.isFinite(data.linksPerBatch) || data.linksPerBatch < 1) data.linksPerBatch = 10;
  if (data.linksPerBatch > 100) data.linksPerBatch = 100;
  return null;
};

// Safari aur Chrome dono ka CRUD/preview/generate ek jaisa hai, isliye factory.
const makeIphoneController = ({ modelName, parseBody, validate, build, makePickers, label }) => {
  const list = async (req, res) => {
    try {
      const configs = await prisma[modelName].findMany({ orderBy: { createdAt: "desc" } });
      return res.status(200).json({ success: true, configs });
    } catch (error) {
      console.error(`Get ${label} Configs Error:`, error);
      return res.status(500).json({ success: false, message: `Unable to load ${label} configs.` });
    }
  };

  const create = async (req, res) => {
    try {
      const data = parseBody(req.body);
      const validationError = validate(data);
      if (validationError) return res.status(400).json({ success: false, message: validationError });
      const config = await prisma.$transaction(async (tx) => {
        await tx[modelName].updateMany({ data: { isActive: false } });
        return tx[modelName].create({ data: { ...data, isActive: true, createdBy: req.user.id } });
      });
      return res.status(201).json({ success: true, message: `${label} config saved successfully.`, config });
    } catch (error) {
      console.error(`Create ${label} Config Error:`, error);
      return res.status(500).json({ success: false, message: `Unable to save ${label} config.` });
    }
  };

  const update = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json({ success: false, message: "Invalid config selected." });
      const data = parseBody(req.body);
      const validationError = validate(data);
      if (validationError) return res.status(400).json({ success: false, message: validationError });
      const config = await prisma.$transaction(async (tx) => {
        await tx[modelName].updateMany({ data: { isActive: false } });
        return tx[modelName].update({ where: { id }, data: { ...data, isActive: true } });
      });
      return res.status(200).json({ success: true, message: `${label} config updated successfully.`, config });
    } catch (error) {
      console.error(`Update ${label} Config Error:`, error);
      return res.status(500).json({ success: false, message: `Unable to update ${label} config.` });
    }
  };

  const setActive = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json({ success: false, message: "Invalid config selected." });
      const config = await prisma.$transaction(async (tx) => {
        const existing = await tx[modelName].findUnique({ where: { id } });
        if (!existing) throw new Error("CONFIG_NOT_FOUND");
        await tx[modelName].updateMany({ data: { isActive: false } });
        return tx[modelName].update({ where: { id }, data: { isActive: true } });
      });
      return res.status(200).json({ success: true, message: `Active ${label} config updated.`, config });
    } catch (error) {
      console.error(`Set Active ${label} Config Error:`, error);
      return res.status(500).json({ success: false, message: `Unable to set active ${label} config.` });
    }
  };

  const remove = async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json({ success: false, message: "Invalid config selected." });
      await prisma[modelName].delete({ where: { id } });
      return res.status(200).json({ success: true, message: `${label} config deleted successfully.` });
    } catch (error) {
      console.error(`Delete ${label} Config Error:`, error);
      return res.status(500).json({ success: false, message: `Unable to delete ${label} config.` });
    }
  };

  const preview = async (req, res) => {
    try {
      const data = parseBody(req.body);
      const validationError = validate(data);
      if (validationError) return res.status(400).json({ success: false, message: validationError });
      const count = Math.min(Math.max(Number(req.body.count) || data.linksPerBatch || 10, 1), 100);
      const pickers = makePickers(data);
      const userAgents = Array.from({ length: count }, () => build(data, pickers));
      return res.status(200).json({ success: true, userAgents });
    } catch (error) {
      console.error(`Preview ${label} User Agents Error:`, error);
      return res.status(500).json({ success: false, message: `Unable to preview ${label} user agents.` });
    }
  };

  const generate = async (req, res) => {
    try {
      const config = await prisma[modelName].findFirst({ where: { isActive: true } });
      if (!config) return res.status(404).json({ success: false, message: `No active ${label} config found.` });
      const requested = Number(req.body.count) || config.linksPerBatch || 10;
      const count = Math.min(Math.max(requested, 1), 100);
      const pickers = makePickers(config);
      const userAgents = Array.from({ length: count }, () => build(config, pickers));
      return res.status(200).json({
        success: true,
        message: `${label} user agents generated successfully.`,
        config: { id: config.id, name: config.name },
        generatedAt: new Date().toISOString(),
        count: userAgents.length,
        userAgents,
      });
    } catch (error) {
      console.error(`Generate ${label} User Agents Error:`, error);
      return res.status(500).json({ success: false, message: `Unable to generate ${label} user agents.` });
    }
  };

  return { list, create, update, setActive, remove, preview, generate };
};

const iphoneSafari = makeIphoneController({
  modelName: "iphoneSafariConfig",
  parseBody: parseIphoneSafariBody,
  validate: validateIphoneSafari,
  build: buildIphoneSafariUserAgent,
  makePickers: makeIphoneSafariPickers,
  label: "iPhone Safari",
});

const iphoneChrome = makeIphoneController({
  modelName: "iphoneChromeConfig",
  parseBody: parseIphoneChromeBody,
  validate: validateIphoneChrome,
  build: buildIphoneChromeUserAgent,
  makePickers: makeIphoneChromePickers,
  label: "iPhone Chrome",
});

module.exports = {
  // web
  getUserAgentConfigs,
  createUserAgentConfig,
  updateUserAgentConfig,
  setActiveUserAgentConfig,
  deleteUserAgentConfig,
  previewUserAgents,
  getActiveUserAgentConfig,
  generateUserAgents,
  // android
  getAndroidConfigs,
  createAndroidConfig,
  updateAndroidConfig,
  setActiveAndroidConfig,
  deleteAndroidConfig,
  previewAndroidUserAgents,
  generateAndroidUserAgents,
  // iphone (safari + chrome) controller groups
  iphoneSafari,
  iphoneChrome,
};
