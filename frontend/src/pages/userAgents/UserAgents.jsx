import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowLeft,
  FaSyncAlt,
  FaCopy,
  FaSave,
  FaTrash,
  FaCheckCircle,
  FaEdit,
  FaEye,
  FaCog,
  FaListUl,
  FaRobot,
  FaAndroid,
  FaApple,
} from "react-icons/fa";
import "./UserAgents.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const REFRESH_INTERVAL_MS = 60 * 1000; // every 1 minute

// ------------------------------------------------------------
// WEB (desktop Chrome)
// ------------------------------------------------------------
const WEB_DEFAULT_FORM = {
  id: null,
  name: "Windows - Chrome",
  header:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/",
  suffix: " Safari/537.36",
  dotZero: ".0.",
  midDot: ".",
  versionMin: 146,
  versionMax: 149,
  versionStartMin: 68,
  versionStartMax: 71,
  randMidMin: 11,
  randMidMax: 200,
  randEndMin: 100,
  randEndMax: 130,
  linksPerBatch: 10,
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
  "linksPerBatch",
];

const webBuildPayload = (form) => {
  const payload = {
    name: form.name,
    header: form.header,
    suffix: form.suffix,
    dotZero: form.dotZero,
    midDot: form.midDot,
  };
  WEB_NUMERIC_FIELDS.forEach((field) => (payload[field] = Number(form[field])));
  return payload;
};

const webFromConfig = (c) => ({
  id: c.id,
  name: c.name,
  header: c.header,
  suffix: c.suffix,
  dotZero: c.dotZero,
  midDot: c.midDot,
  versionMin: c.versionMin,
  versionMax: c.versionMax,
  versionStartMin: c.versionStartMin,
  versionStartMax: c.versionStartMax,
  randMidMin: c.randMidMin,
  randMidMax: c.randMidMax,
  randEndMin: c.randEndMin,
  randEndMax: c.randEndMax,
  linksPerBatch: c.linksPerBatch,
});

const webDescribe = (c) =>
  `Chrome ${c.versionMin}-${c.versionMax} \u2022 version start ${c.versionStartMin}-${c.versionStartMax} \u2022 batch ${c.linksPerBatch}`;

// ------------------------------------------------------------
// ANDROID (mobile Chrome)
// ------------------------------------------------------------
const ANDROID_DEFAULT_FORM = {
  id: null,
  name: "Android - Chrome (Mobile)",
  osPrefix: "Mozilla/5.0 (Linux; Android ",
  webkitPart: ") AppleWebKit/537.36 (KHTML, like Gecko) Chrome/",
  suffix: " Mobile Safari/537.36",
  dotZero: ".0.",
  midDot: ".",
  models: "SM-A736U\nSM-N986U\nMi 14 Pro",
  androidVersionMin: 11,
  androidVersionMax: 15,
  versionMin: 138,
  versionMax: 142,
  versionStartMin: 0,
  versionStartMax: 70,
  randMidMin: 11,
  randMidMax: 199,
  randEndMin: 100,
  randEndMax: 199,
  linksPerBatch: 10,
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
  "linksPerBatch",
];

const androidBuildPayload = (form) => {
  const payload = {
    name: form.name,
    osPrefix: form.osPrefix,
    webkitPart: form.webkitPart,
    suffix: form.suffix,
    dotZero: form.dotZero,
    midDot: form.midDot,
    models: form.models,
  };
  ANDROID_NUMERIC_FIELDS.forEach((field) => (payload[field] = Number(form[field])));
  return payload;
};

const androidFromConfig = (c) => ({
  id: c.id,
  name: c.name,
  osPrefix: c.osPrefix,
  webkitPart: c.webkitPart,
  suffix: c.suffix,
  dotZero: c.dotZero,
  midDot: c.midDot,
  models: c.models,
  androidVersionMin: c.androidVersionMin,
  androidVersionMax: c.androidVersionMax,
  versionMin: c.versionMin,
  versionMax: c.versionMax,
  versionStartMin: c.versionStartMin,
  versionStartMax: c.versionStartMax,
  randMidMin: c.randMidMin,
  randMidMax: c.randMidMax,
  randEndMin: c.randEndMin,
  randEndMax: c.randEndMax,
  linksPerBatch: c.linksPerBatch,
});

const androidDescribe = (c) =>
  `Android ${c.androidVersionMin}-${c.androidVersionMax} \u2022 Chrome ${c.versionMin}-${c.versionMax} \u2022 batch ${c.linksPerBatch}`;

// ------------------------------------------------------------
// iPHONE - SAFARI (real version lists)
// ------------------------------------------------------------
const IPHONE_SAFARI_DEFAULT_FORM = {
  id: null,
  name: "iPhone - Safari",
  osPrefix: "Mozilla/5.0 (iPhone; CPU iPhone OS ",
  midPart: " like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/",
  suffix: " Mobile/15E148 Safari/604.1",
  iosVersions: "18.1.2\n18.0\n18.3\n17.6.1\n16.7.10\n15.8.3\n14.8.1",
  safariVersions: "18.2.1\n18.0\n18.2\n17.6\n16.6\n15.6.1",
  linksPerBatch: 10,
};

const countList = (value) =>
  String(value || "")
    .split(/[\n,]/)
    .map((x) => x.trim())
    .filter(Boolean).length;

const iphoneSafariBuildPayload = (form) => ({
  name: form.name,
  osPrefix: form.osPrefix,
  midPart: form.midPart,
  suffix: form.suffix,
  iosVersions: form.iosVersions,
  safariVersions: form.safariVersions,
  linksPerBatch: Number(form.linksPerBatch),
});

const iphoneSafariFromConfig = (c) => ({
  id: c.id,
  name: c.name,
  osPrefix: c.osPrefix,
  midPart: c.midPart,
  suffix: c.suffix,
  iosVersions: c.iosVersions,
  safariVersions: c.safariVersions,
  linksPerBatch: c.linksPerBatch,
});

const iphoneSafariDescribe = (c) =>
  `${countList(c.iosVersions)} iOS / ${countList(c.safariVersions)} Safari versions / batch ${c.linksPerBatch}`;

// ------------------------------------------------------------
// iPHONE - CHROME (CriOS, real version lists)
// ------------------------------------------------------------
const IPHONE_CHROME_DEFAULT_FORM = {
  id: null,
  name: "iPhone - Chrome",
  osPrefix: "Mozilla/5.0 (iPhone; CPU iPhone OS ",
  midPart: " like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/",
  suffix: " Mobile/15E148 Safari/604.1",
  dotZero: ".0.",
  midDot: ".",
  iosVersions: "18.2.2\n18.2\n18.0\n17.6.1\n16.7.10\n15.0.1",
  versionMin: 130,
  versionMax: 140,
  versionStartMin: 60,
  versionStartMax: 72,
  randMidMin: 11,
  randMidMax: 99,
  randEndMin: 100,
  randEndMax: 220,
  linksPerBatch: 10,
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
  "linksPerBatch",
];

const iphoneChromeBuildPayload = (form) => {
  const payload = {
    name: form.name,
    osPrefix: form.osPrefix,
    midPart: form.midPart,
    suffix: form.suffix,
    dotZero: form.dotZero,
    midDot: form.midDot,
    iosVersions: form.iosVersions,
  };
  IPHONE_CHROME_NUMERIC_FIELDS.forEach((field) => (payload[field] = Number(form[field])));
  return payload;
};

const iphoneChromeFromConfig = (c) => ({
  id: c.id,
  name: c.name,
  osPrefix: c.osPrefix,
  midPart: c.midPart,
  suffix: c.suffix,
  dotZero: c.dotZero,
  midDot: c.midDot,
  iosVersions: c.iosVersions,
  versionMin: c.versionMin,
  versionMax: c.versionMax,
  versionStartMin: c.versionStartMin,
  versionStartMax: c.versionStartMax,
  randMidMin: c.randMidMin,
  randMidMax: c.randMidMax,
  randEndMin: c.randEndMin,
  randEndMax: c.randEndMax,
  linksPerBatch: c.linksPerBatch,
});

const iphoneChromeDescribe = (c) =>
  `${countList(c.iosVersions)} iOS / CriOS ${c.versionMin}-${c.versionMax} / batch ${c.linksPerBatch}`;

// ------------------------------------------------------------
// Shared hook: one generator + admin config manager per type
// ------------------------------------------------------------
function useAgentTab({
  basePath,
  defaultForm,
  buildPayload,
  fromConfig,
  isAdmin,
  enabled,
  headers,
  jsonHeaders,
  setMessage,
  setError,
}) {
  const [activeConfig, setActiveConfig] = useState(null);
  const [userAgents, setUserAgents] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [copiedIndex, setCopiedIndex] = useState(null);

  const [configs, setConfigs] = useState([]);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState([]);
  const [pendingDelete, setPendingDelete] = useState(null);
  const initRef = useRef(false);

  const generate = async () => {
    setGenerating(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}${basePath}/generate`, {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify({}),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to generate user agents.");
      setUserAgents(data.userAgents || []);
      setActiveConfig(data.config || null);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  // Generate when tab becomes active + auto refresh every 1 minute.
  useEffect(() => {
    if (!enabled) return;
    generate();
    const timer = setInterval(generate, REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  const loadConfigs = async () => {
    if (!isAdmin) return;
    const response = await fetch(`${API_BASE_URL}${basePath}/configs`, { headers });
    const data = await response.json();
    if (response.ok) {
      const list = data.configs || [];
      setConfigs(list);
      // Pehli dafa: jo config active hai uski real value form mein show ho jaye.
      if (!initRef.current) {
        const active = list.find((c) => c.isActive);
        if (active) setForm(fromConfig(active));
        initRef.current = true;
      }
    }
  };

  useEffect(() => {
    if (!isAdmin || !enabled) return;
    loadConfigs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, enabled]);

  const handleFormChange = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const resetForm = () => setForm(defaultForm);

  const handleCopy = async (text, index) => {
    await navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 1200);
  };

  const handleCopyAll = async () => {
    if (!userAgents.length) return;
    await navigator.clipboard.writeText(userAgents.join("\n"));
    setMessage("All user agents copied.");
    setTimeout(() => setMessage(""), 1500);
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const isEdit = Boolean(form.id);
      const url = isEdit
        ? `${API_BASE_URL}${basePath}/configs/${form.id}`
        : `${API_BASE_URL}${basePath}/configs`;
      const response = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: jsonHeaders,
        body: JSON.stringify(buildPayload(form)),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save config.");
      setMessage(data.message || "Config saved. Active config update ho gaya.");
      resetForm();
      await loadConfigs();
      await generate();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEditConfig = (config) => {
    setForm(fromConfig(config));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSetActive = async (id) => {
    const response = await fetch(`${API_BASE_URL}${basePath}/configs/${id}/active`, {
      method: "PATCH",
      headers,
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.message || "Unable to set active config.");
      return;
    }
    setMessage("Active config updated.");
    await loadConfigs();
    await generate();
  };

  // Custom modal-based delete (browser ka default confirm hata diya).
  const requestDelete = (config) => setPendingDelete(config);
  const cancelDelete = () => setPendingDelete(null);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    setPendingDelete(null);
    setError("");
    setMessage("");
    const response = await fetch(`${API_BASE_URL}${basePath}/configs/${id}`, {
      method: "DELETE",
      headers,
    });
    const data = await response.json();
    if (!response.ok) {
      setError(data.message || "Unable to delete config.");
      return;
    }
    setMessage("Config deleted.");
    if (form.id === id) resetForm();
    await loadConfigs();
  };

  const handlePreview = async () => {
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}${basePath}/preview`, {
        method: "POST",
        headers: jsonHeaders,
        body: JSON.stringify({ ...buildPayload(form), count: Number(form.linksPerBatch) || 10 }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to preview.");
      setPreview(data.userAgents || []);
    } catch (err) {
      setError(err.message);
    }
  };

  return {
    activeConfig,
    userAgents,
    generating,
    lastUpdated,
    copiedIndex,
    configs,
    form,
    saving,
    preview,
    generate,
    handleCopy,
    handleCopyAll,
    handleFormChange,
    resetForm,
    handleSaveConfig,
    handleEditConfig,
    handleSetActive,
    pendingDelete,
    requestDelete,
    confirmDelete,
    cancelDelete,
    handlePreview,
  };
}

// ------------------------------------------------------------
// Presentational pieces (module scope so inputs keep focus)
// ------------------------------------------------------------
function ConfirmModal({ title, message, confirmLabel = "Confirm", onConfirm, onCancel }) {
  return (
    <div className="ua-modal-overlay" onClick={onCancel}>
      <div className="ua-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ua-modal-icon">
          <FaTrash />
        </div>
        <h3>{title}</h3>
        {message && <p>{message}</p>}
        <div className="ua-modal-actions">
          <button type="button" className="ua-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="ua-btn danger" onClick={onConfirm}>
            <FaTrash /> {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function GeneratedLinks({ tab }) {
  return (
    <div className="ua-card ua-generator-card">
      <div className="ua-card-title">
        <FaListUl />
        <h2>Generated Links</h2>
        {tab.activeConfig && <span className="ua-config-pill">{tab.activeConfig.name}</span>}
      </div>

      <div className="ua-generator-meta">
        <span>
          {tab.userAgents.length} links
          {tab.lastUpdated ? ` \u2022 updated ${tab.lastUpdated.toLocaleTimeString()}` : ""}
        </span>
        <button
          type="button"
          className="ua-copy-all"
          onClick={tab.handleCopyAll}
          disabled={!tab.userAgents.length}
        >
          <FaCopy /> Copy all
        </button>
      </div>

      {tab.userAgents.length === 0 ? (
        <p className="ua-empty">
          {tab.generating ? "Generating..." : "No active config found. Admin ko config save karni hogi."}
        </p>
      ) : (
        <ol className="ua-link-list">
          {tab.userAgents.map((ua, index) => (
            <li key={index} className="ua-link-item">
              <code>{ua}</code>
              <button
                type="button"
                className="ua-link-copy"
                onClick={() => tab.handleCopy(ua, index)}
                title="Copy"
              >
                {tab.copiedIndex === index ? <FaCheckCircle /> : <FaCopy />}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function PreviewList({ preview }) {
  if (!preview.length) return null;
  return (
    <div className="ua-preview">
      <h3>Preview</h3>
      <ol className="ua-link-list">
        {preview.map((ua, index) => (
          <li key={index} className="ua-link-item">
            <code>{ua}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}

function RangeGroup({ label, minKey, maxKey, form, onChange }) {
  return (
    <div className="ua-range-group">
      <span className="ua-range-label">{label}</span>
      <div className="ua-range-inputs">
        <input type="number" value={form[minKey]} onChange={(e) => onChange(minKey, e.target.value)} />
        <span>to</span>
        <input type="number" value={form[maxKey]} onChange={(e) => onChange(maxKey, e.target.value)} />
      </div>
    </div>
  );
}

function SavedConfigs({ tab, describe }) {
  return (
    <div className="ua-card">
      <div className="ua-card-title">
        <FaListUl />
        <h2>Saved Configs</h2>
      </div>
      <div className="ua-config-list">
        {tab.configs.length === 0 ? (
          <p className="ua-empty">No configs yet.</p>
        ) : (
          tab.configs.map((config) => (
            <div key={config.id} className="ua-config-item">
              <div>
                <h3>
                  {config.name}
                  {config.isActive && <span className="ua-active-tag">Active</span>}
                </h3>
                <p>{describe(config)}</p>
              </div>
              <div className="ua-config-actions">
                {!config.isActive && (
                  <button type="button" onClick={() => tab.handleSetActive(config.id)}>
                    <FaCheckCircle /> Set Active
                  </button>
                )}
                <button type="button" onClick={() => tab.handleEditConfig(config)}>
                  <FaEdit /> Edit
                </button>
                <button type="button" className="danger" onClick={() => tab.requestDelete(config)}>
                  <FaTrash /> Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>
      {tab.pendingDelete && (
        <ConfirmModal
          title="Delete this config?"
          message={`"${tab.pendingDelete.name}" permanently delete ho jayega.`}
          confirmLabel="Delete"
          onConfirm={tab.confirmDelete}
          onCancel={tab.cancelDelete}
        />
      )}
    </div>
  );
}

function WebConfigForm({ tab }) {
  const { form, handleFormChange, handleSaveConfig, handlePreview, resetForm, saving, preview } = tab;
  return (
    <div className="ua-card">
      <div className="ua-card-title">
        <FaCog />
        <h2>{form.id ? "Edit Config" : "Add Config"}</h2>
      </div>
      <form className="ua-form" onSubmit={handleSaveConfig}>
        <div className="ua-field full">
          <label>Config Name</label>
          <input value={form.name} onChange={(e) => handleFormChange("name", e.target.value)} placeholder="Windows - Chrome" />
        </div>
        <div className="ua-field full">
          <label>Header (before version)</label>
          <input value={form.header} onChange={(e) => handleFormChange("header", e.target.value)} placeholder="Mozilla/5.0 (...) Chrome/" />
        </div>
        <div className="ua-field">
          <label>Suffix (after last number)</label>
          <input value={form.suffix} onChange={(e) => handleFormChange("suffix", e.target.value)} placeholder=" Safari/537.36" />
        </div>
        <div className="ua-field">
          <label>Links per batch</label>
          <input type="number" value={form.linksPerBatch} onChange={(e) => handleFormChange("linksPerBatch", e.target.value)} min={1} max={100} />
        </div>
        <div className="ua-field">
          <label>Dot-zero part</label>
          <input value={form.dotZero} onChange={(e) => handleFormChange("dotZero", e.target.value)} placeholder=".0." />
        </div>
        <div className="ua-field">
          <label>Mid dot part</label>
          <input value={form.midDot} onChange={(e) => handleFormChange("midDot", e.target.value)} placeholder="." />
        </div>
        <RangeGroup label="Version # range" minKey="versionMin" maxKey="versionMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Version start range" minKey="versionStartMin" maxKey="versionStartMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Random 11-200 range" minKey="randMidMin" maxKey="randMidMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Final random range" minKey="randEndMin" maxKey="randEndMax" form={form} onChange={handleFormChange} />
        <div className="ua-form-actions">
          <button type="submit" className="ua-btn primary" disabled={saving}>
            <FaSave /> {saving ? "Saving..." : form.id ? "Update Config" : "Save Config"}
          </button>
          <button type="button" className="ua-btn" onClick={handlePreview}>
            <FaEye /> Preview
          </button>
          {form.id && (
            <button type="button" className="ua-btn" onClick={resetForm}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <PreviewList preview={preview} />
    </div>
  );
}

function AndroidConfigForm({ tab }) {
  const { form, handleFormChange, handleSaveConfig, handlePreview, resetForm, saving, preview } = tab;
  return (
    <div className="ua-card">
      <div className="ua-card-title">
        <FaCog />
        <h2>{form.id ? "Edit Android Config" : "Add Android Config"}</h2>
      </div>
      <form className="ua-form" onSubmit={handleSaveConfig}>
        <div className="ua-field full">
          <label>Config Name</label>
          <input value={form.name} onChange={(e) => handleFormChange("name", e.target.value)} placeholder="Android - Chrome (Mobile)" />
        </div>
        <div className="ua-field full">
          <label>OS prefix (before Android version)</label>
          <input value={form.osPrefix} onChange={(e) => handleFormChange("osPrefix", e.target.value)} placeholder="Mozilla/5.0 (Linux; Android " />
        </div>
        <div className="ua-field full">
          <label>WebKit / Chrome part (after model)</label>
          <input value={form.webkitPart} onChange={(e) => handleFormChange("webkitPart", e.target.value)} placeholder=") AppleWebKit/537.36 (KHTML, like Gecko) Chrome/" />
        </div>
        <div className="ua-field full">
          <label>Device models (one per line, randomly picked)</label>
          <textarea
            className="ua-textarea"
            rows={4}
            value={form.models}
            onChange={(e) => handleFormChange("models", e.target.value)}
            placeholder={"SM-A736U\nSM-N986U\nMi 14 Pro"}
          />
        </div>
        <div className="ua-field">
          <label>Suffix (after last number)</label>
          <input value={form.suffix} onChange={(e) => handleFormChange("suffix", e.target.value)} placeholder=" Mobile Safari/537.36" />
        </div>
        <div className="ua-field">
          <label>Links per batch</label>
          <input type="number" value={form.linksPerBatch} onChange={(e) => handleFormChange("linksPerBatch", e.target.value)} min={1} max={100} />
        </div>
        <div className="ua-field">
          <label>Dot-zero part</label>
          <input value={form.dotZero} onChange={(e) => handleFormChange("dotZero", e.target.value)} placeholder=".0." />
        </div>
        <div className="ua-field">
          <label>Mid dot part</label>
          <input value={form.midDot} onChange={(e) => handleFormChange("midDot", e.target.value)} placeholder="." />
        </div>
        <RangeGroup label="Android version range" minKey="androidVersionMin" maxKey="androidVersionMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Version # range" minKey="versionMin" maxKey="versionMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Version start range" minKey="versionStartMin" maxKey="versionStartMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Random 11-200 range" minKey="randMidMin" maxKey="randMidMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Final random range" minKey="randEndMin" maxKey="randEndMax" form={form} onChange={handleFormChange} />
        <div className="ua-form-actions">
          <button type="submit" className="ua-btn primary" disabled={saving}>
            <FaSave /> {saving ? "Saving..." : form.id ? "Update Config" : "Save Config"}
          </button>
          <button type="button" className="ua-btn" onClick={handlePreview}>
            <FaEye /> Preview
          </button>
          {form.id && (
            <button type="button" className="ua-btn" onClick={resetForm}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <PreviewList preview={preview} />
    </div>
  );
}

function IphoneConfigForm({ tab, titleNoun, midLabel, versionKey, versionLabel, versionPlaceholder, hint }) {
  const { form, handleFormChange, handleSaveConfig, handlePreview, resetForm, saving, preview } = tab;
  return (
    <div className="ua-card">
      <div className="ua-card-title">
        <FaCog />
        <h2>{form.id ? `Edit ${titleNoun} Config` : `Add ${titleNoun} Config`}</h2>
      </div>
      {hint && <p className="ua-hint">{hint}</p>}
      <form className="ua-form" onSubmit={handleSaveConfig}>
        <div className="ua-field full">
          <label>Config Name</label>
          <input value={form.name} onChange={(e) => handleFormChange("name", e.target.value)} placeholder={titleNoun} />
        </div>
        <div className="ua-field full">
          <label>OS prefix (before iOS version)</label>
          <input value={form.osPrefix} onChange={(e) => handleFormChange("osPrefix", e.target.value)} placeholder="Mozilla/5.0 (iPhone; CPU iPhone OS " />
        </div>
        <div className="ua-field full">
          <label>{midLabel}</label>
          <input value={form.midPart} onChange={(e) => handleFormChange("midPart", e.target.value)} />
        </div>
        <div className="ua-field full">
          <label>Real iOS versions (one per line)</label>
          <textarea
            className="ua-textarea"
            rows={5}
            value={form.iosVersions}
            onChange={(e) => handleFormChange("iosVersions", e.target.value)}
            placeholder={"18.1.2\n18.0\n17.6.1"}
          />
        </div>
        <div className="ua-field full">
          <label>{versionLabel}</label>
          <textarea
            className="ua-textarea"
            rows={5}
            value={form[versionKey]}
            onChange={(e) => handleFormChange(versionKey, e.target.value)}
            placeholder={versionPlaceholder}
          />
        </div>
        <div className="ua-field">
          <label>Suffix (after version)</label>
          <input value={form.suffix} onChange={(e) => handleFormChange("suffix", e.target.value)} placeholder=" Mobile/15E148 Safari/604.1" />
        </div>
        <div className="ua-field">
          <label>Links per batch</label>
          <input type="number" value={form.linksPerBatch} onChange={(e) => handleFormChange("linksPerBatch", e.target.value)} min={1} max={100} />
        </div>
        <div className="ua-form-actions">
          <button type="submit" className="ua-btn primary" disabled={saving}>
            <FaSave /> {saving ? "Saving..." : form.id ? "Update Config" : "Save Config"}
          </button>
          <button type="button" className="ua-btn" onClick={handlePreview}>
            <FaEye /> Preview
          </button>
          {form.id && (
            <button type="button" className="ua-btn" onClick={resetForm}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <PreviewList preview={preview} />
    </div>
  );
}

function IphoneChromeConfigForm({ tab }) {
  const { form, handleFormChange, handleSaveConfig, handlePreview, resetForm, saving, preview } = tab;
  return (
    <div className="ua-card">
      <div className="ua-card-title">
        <FaCog />
        <h2>{form.id ? "Edit iPhone Chrome Config" : "Add iPhone Chrome Config"}</h2>
      </div>
      <form className="ua-form" onSubmit={handleSaveConfig}>
        <div className="ua-field full">
          <label>Config Name</label>
          <input value={form.name} onChange={(e) => handleFormChange("name", e.target.value)} placeholder="iPhone - Chrome" />
        </div>
        <div className="ua-field full">
          <label>OS prefix (before iOS version)</label>
          <input value={form.osPrefix} onChange={(e) => handleFormChange("osPrefix", e.target.value)} placeholder="Mozilla/5.0 (iPhone; CPU iPhone OS " />
        </div>
        <div className="ua-field full">
          <label>Middle part (AppleWebKit ... CriOS/)</label>
          <input value={form.midPart} onChange={(e) => handleFormChange("midPart", e.target.value)} />
        </div>
        <div className="ua-field full">
          <label>Real iOS versions (one per line)</label>
          <textarea
            className="ua-textarea"
            rows={5}
            value={form.iosVersions}
            onChange={(e) => handleFormChange("iosVersions", e.target.value)}
            placeholder={"18.2.2\n18.0\n17.6.1"}
          />
        </div>
        <div className="ua-field">
          <label>Suffix (after version)</label>
          <input value={form.suffix} onChange={(e) => handleFormChange("suffix", e.target.value)} placeholder=" Mobile/15E148 Safari/604.1" />
        </div>
        <div className="ua-field">
          <label>Links per batch</label>
          <input type="number" value={form.linksPerBatch} onChange={(e) => handleFormChange("linksPerBatch", e.target.value)} min={1} max={100} />
        </div>
        <div className="ua-field">
          <label>Dot-zero part</label>
          <input value={form.dotZero} onChange={(e) => handleFormChange("dotZero", e.target.value)} placeholder=".0." />
        </div>
        <div className="ua-field">
          <label>Mid dot part</label>
          <input value={form.midDot} onChange={(e) => handleFormChange("midDot", e.target.value)} placeholder="." />
        </div>
        <RangeGroup label="CriOS version # range" minKey="versionMin" maxKey="versionMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Version start range" minKey="versionStartMin" maxKey="versionStartMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Random 11-200 range" minKey="randMidMin" maxKey="randMidMax" form={form} onChange={handleFormChange} />
        <RangeGroup label="Final random range" minKey="randEndMin" maxKey="randEndMax" form={form} onChange={handleFormChange} />
        <div className="ua-form-actions">
          <button type="submit" className="ua-btn primary" disabled={saving}>
            <FaSave /> {saving ? "Saving..." : form.id ? "Update Config" : "Save Config"}
          </button>
          <button type="button" className="ua-btn" onClick={handlePreview}>
            <FaEye /> Preview
          </button>
          {form.id && (
            <button type="button" className="ua-btn" onClick={resetForm}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <PreviewList preview={preview} />
    </div>
  );
}

const TABS = [
  { id: "web", label: "Web User Agent", title: "Web User Agents", icon: <FaRobot /> },
  { id: "android", label: "Android User Agent", title: "Android User Agents", icon: <FaAndroid /> },
  { id: "iphone-safari", label: "iPhone Safari agents", title: "iPhone Safari User Agents", icon: <FaApple /> },
  { id: "iphone-chrome", label: "iPhone Chrome agents", title: "iPhone Chrome User Agents", icon: <FaApple /> },
];

function UserAgents() {
  const token = localStorage.getItem("token") || localStorage.getItem("authToken");
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = user.role === "admin" || user.role === "ADMIN";

  const [activeTab, setActiveTab] = useState("web");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  const jsonHeaders = useMemo(
    () => ({ ...headers, "Content-Type": "application/json" }),
    [headers]
  );

  const webTab = useAgentTab({
    basePath: "/api/user-agents",
    defaultForm: WEB_DEFAULT_FORM,
    buildPayload: webBuildPayload,
    fromConfig: webFromConfig,
    isAdmin,
    enabled: activeTab === "web",
    headers,
    jsonHeaders,
    setMessage,
    setError,
  });

  const androidTab = useAgentTab({
    basePath: "/api/user-agents/android",
    defaultForm: ANDROID_DEFAULT_FORM,
    buildPayload: androidBuildPayload,
    fromConfig: androidFromConfig,
    isAdmin,
    enabled: activeTab === "android",
    headers,
    jsonHeaders,
    setMessage,
    setError,
  });

  const iphoneSafariTab = useAgentTab({
    basePath: "/api/user-agents/iphone-safari",
    defaultForm: IPHONE_SAFARI_DEFAULT_FORM,
    buildPayload: iphoneSafariBuildPayload,
    fromConfig: iphoneSafariFromConfig,
    isAdmin,
    enabled: activeTab === "iphone-safari",
    headers,
    jsonHeaders,
    setMessage,
    setError,
  });

  const iphoneChromeTab = useAgentTab({
    basePath: "/api/user-agents/iphone-chrome",
    defaultForm: IPHONE_CHROME_DEFAULT_FORM,
    buildPayload: iphoneChromeBuildPayload,
    fromConfig: iphoneChromeFromConfig,
    isAdmin,
    enabled: activeTab === "iphone-chrome",
    headers,
    jsonHeaders,
    setMessage,
    setError,
  });

  // Tab badalne par purana message/error clear kar do.
  useEffect(() => {
    setMessage("");
    setError("");
  }, [activeTab]);

  const currentTab = TABS.find((t) => t.id === activeTab) || TABS[0];
  const refreshTarget =
    activeTab === "web"
      ? webTab
      : activeTab === "android"
      ? androidTab
      : activeTab === "iphone-safari"
      ? iphoneSafariTab
      : activeTab === "iphone-chrome"
      ? iphoneChromeTab
      : null;
  const refreshing = refreshTarget ? refreshTarget.generating : false;

  return (
    <div className="ua-page">
      {/* Top bar: short back \u2022 page name \u2022 refresh */}
      <div className="ua-topbar">
        <Link to="/dashboard" className="ua-back-btn" title="Back">
          <FaArrowLeft />
          <span>Back</span>
        </Link>
        <h1 className="ua-topbar-title">
          {currentTab.icon}
          {currentTab.title}
        </h1>
        <button
          type="button"
          className="ua-refresh-btn"
          onClick={() => refreshTarget && refreshTarget.generate()}
          disabled={!refreshTarget || refreshing}
        >
          <FaSyncAlt className={refreshing ? "spin" : ""} />
          {refreshing ? "Generating..." : "Refresh Now"}
        </button>
      </div>

      {/* Tabs (user + admin dono ke liye) */}
      <div className="ua-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`ua-tab ${activeTab === t.id ? "active" : ""}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {message && <div className="ua-alert success">{message}</div>}
      {error && <div className="ua-alert error">{error}</div>}

      {/* ---------- WEB ---------- */}
      {activeTab === "web" && (
        <>
          <GeneratedLinks tab={webTab} />
          {isAdmin && (
            <>
              <WebConfigForm tab={webTab} />
              <SavedConfigs tab={webTab} describe={webDescribe} />
            </>
          )}
        </>
      )}

      {/* ---------- ANDROID ---------- */}
      {activeTab === "android" && (
        <>
          <GeneratedLinks tab={androidTab} />
          {isAdmin && (
            <>
              <AndroidConfigForm tab={androidTab} />
              <SavedConfigs tab={androidTab} describe={androidDescribe} />
            </>
          )}
        </>
      )}

      {/* ---------- IPHONE SAFARI ---------- */}
      {activeTab === "iphone-safari" && (
        <>
          <GeneratedLinks tab={iphoneSafariTab} />
          {isAdmin && (
            <>
              <IphoneConfigForm
                tab={iphoneSafariTab}
                titleNoun="iPhone Safari"
                midLabel="Middle part (AppleWebKit ... Version/)"
                versionKey="safariVersions"
                versionLabel="Real Safari versions (one per line)"
                versionPlaceholder={"18.2.1\n18.0\n17.6"}
              />
              <SavedConfigs tab={iphoneSafariTab} describe={iphoneSafariDescribe} />
            </>
          )}
        </>
      )}

      {/* ---------- IPHONE CHROME ---------- */}
      {activeTab === "iphone-chrome" && (
        <>
          <GeneratedLinks tab={iphoneChromeTab} />
          {isAdmin && (
            <>
              <IphoneChromeConfigForm tab={iphoneChromeTab} />
              <SavedConfigs tab={iphoneChromeTab} describe={iphoneChromeDescribe} />
            </>
          )}
        </>
      )}
    </div>
  );
}

export default UserAgents;
