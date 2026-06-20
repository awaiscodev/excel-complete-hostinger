import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowLeft,
  FaCloudUploadAlt,
  FaCheckCircle,
  FaTrash,
  FaSyncAlt,
  FaCopy,
  FaRobot,
} from "react-icons/fa";
import "./MyUserAgents.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
const SHOW_COUNT = 5;

const TABS = [
  { key: "web", label: "Web User Agent", hint: "Windows" },
  { key: "android", label: "Android User Agent", hint: "Android" },
  { key: "iphone_safari", label: "iPhone Safari", hint: "iPhone + Version" },
  { key: "iphone_chrome", label: "iPhone Chrome", hint: "iPhone + CriOS" },
];

function MyUserAgents() {
  const user = useMemo(() => JSON.parse(localStorage.getItem("user") || "{}"), []);
  const isAdmin =
    user.role === "admin" || user.role === "ADMIN" || user.role === "super_admin";

  const [sheets, setSheets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeSheetName, setActiveSheetName] = useState("");
  const [activeTab, setActiveTab] = useState("web");
  const [results, setResults] = useState([]);
  const [file, setFile] = useState(null);
  const [makeActive, setMakeActive] = useState(true);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");

  const autoGenDone = useRef(false);

  const token = () => localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token()}`,
        ...(options.headers || {}),
      },
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "Request failed.");
    return data;
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      const data = await request("/api/my-user-agents/categories");
      setCategories(data.categories || []);
      setActiveSheetName(data.active ? data.active.name : "");
    } catch (error) {
      setMessage(error.message || "Unable to load categories.");
    }
  }, [request]);

  const loadSheets = useCallback(async () => {
    if (!isAdmin) return;
    try {
      setLoading(true);
      const data = await request("/api/my-user-agents/sheets");
      setSheets(data.sheets || []);
    } catch (error) {
      setMessage(error.message || "Unable to load sheets.");
    } finally {
      setLoading(false);
    }
  }, [request, isAdmin]);

  const generate = useCallback(
    async (tabKey) => {
      try {
        setGenerating(true);
        setMessage("");
        setActiveTab(tabKey);
        const data = await request("/api/my-user-agents/generate", {
          method: "POST",
          body: JSON.stringify({ category: tabKey, count: SHOW_COUNT }),
        });
        setResults(data.userAgents || []);
      } catch (error) {
        setResults([]);
        setMessage(error.message || "Unable to generate.");
      } finally {
        setGenerating(false);
      }
    },
    [request]
  );

  useEffect(() => {
    loadCategories();
    loadSheets();
  }, [loadCategories, loadSheets]);

  // Auto show random user-agents on first load / page refresh.
  useEffect(() => {
    if (!autoGenDone.current && categories.length) {
      autoGenDone.current = true;
      generate(activeTab);
    }
  }, [categories, activeTab, generate]);

  const handleUpload = async (event) => {
    event.preventDefault();
    if (!file) {
      setMessage("Please choose a sheet first.");
      return;
    }
    try {
      setUploading(true);
      setMessage("");
      const body = new FormData();
      body.append("file", file);
      body.append("isActive", String(makeActive));

      const response = await fetch(`${API_BASE_URL}/api/my-user-agents/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token()}` },
        body,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Upload failed.");

      setMessage(data.message || "Sheet uploaded.");
      setFile(null);
      event.target.reset();
      autoGenDone.current = false;
      await loadSheets();
      await loadCategories();
    } catch (error) {
      setMessage(error.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const activateSheet = async (id) => {
    try {
      await request(`/api/my-user-agents/sheets/${id}/active`, { method: "PATCH" });
      autoGenDone.current = false;
      await loadSheets();
      await loadCategories();
      setMessage("Active sheet updated.");
    } catch (error) {
      setMessage(error.message || "Unable to activate sheet.");
    }
  };

  const deleteSheet = async (id) => {
    try {
      await request(`/api/my-user-agents/sheets/${id}`, { method: "DELETE" });
      await loadSheets();
      await loadCategories();
      setMessage("Sheet deleted.");
    } catch (error) {
      setMessage(error.message || "Unable to delete sheet.");
    }
  };

  const copyOne = (text) => {
    navigator.clipboard?.writeText(text).then(
      () => setMessage("Copied!"),
      () => setMessage("Copy failed.")
    );
  };

  const copyAll = () => {
    if (!results.length) return;
    navigator.clipboard?.writeText(results.join("\n")).then(
      () => setMessage("All copied!"),
      () => setMessage("Copy failed.")
    );
  };

  const countFor = (key) => {
    const found = categories.find((c) => c.key === key);
    return found ? found.count : 0;
  };

  const activeLabel = TABS.find((t) => t.key === activeTab)?.label || "";

  return (
    <div className="mua-page">
      <div className="mua-topbar">
        <Link to="/dashboard" className="mua-back"><FaArrowLeft /> Back</Link>
        <button type="button" onClick={() => { autoGenDone.current = false; loadCategories(); loadSheets(); }} disabled={loading}>
          <FaSyncAlt /> {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <section className="mua-hero">
        <div>
          <span><FaRobot /> My User Agent</span>
          <h1>My User Agent</h1>
          <p>Upload one sheet of user-agents. They are auto-sorted into the 4 tabs below and shown randomly.</p>
        </div>
        <div className="mua-active-pill">
          <small>Active sheet</small>
          <strong>{activeSheetName || "None"}</strong>
        </div>
      </section>

      {message && <div className="mua-message">{message}</div>}

      {isAdmin && (
        <section className="mua-admin">
          <div className="mua-upload">
            <h2><FaCloudUploadAlt /> Upload Sheet</h2>
            <form onSubmit={handleUpload}>
              <label className="mua-dropzone">
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
                <FaCloudUploadAlt />
                <strong>{file ? file.name : "Choose Excel File"}</strong>
                <small>Supported formats: .xlsx, .xls, .csv</small>
              </label>

              <label className="mua-check">
                <input type="checkbox" checked={makeActive} onChange={(e) => setMakeActive(e.target.checked)} />
                Make active now
              </label>

              <button type="submit" className="mua-upload-btn" disabled={uploading}>
                {uploading ? "Uploading..." : "Upload Sheet"}
              </button>
            </form>
          </div>

          <div className="mua-sheets">
            <h2>Saved Sheets</h2>
            {sheets.length ? (
              <div className="mua-sheet-cards">
                {sheets.map((s) => (
                  <article className={`mua-sheet-card ${s.isActive ? "active" : ""}`} key={s.id}>
                    <div className="mua-sheet-head">
                      <h3>{s.name}</h3>
                      {s.isActive && <b><FaCheckCircle /> Active</b>}
                    </div>
                    <div className="mua-sheet-counts">
                      <span>Web: {s.counts?.web ?? 0}</span>
                      <span>Android: {s.counts?.android ?? 0}</span>
                      <span>Safari: {s.counts?.iphone_safari ?? 0}</span>
                      <span>Chrome: {s.counts?.iphone_chrome ?? 0}</span>
                    </div>
                    <div className="mua-sheet-actions">
                      <button type="button" onClick={() => activateSheet(s.id)} disabled={s.isActive}>Set Active</button>
                      <button type="button" className="danger" onClick={() => deleteSheet(s.id)}><FaTrash /></button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mua-empty">No sheets uploaded yet.</div>
            )}
          </div>
        </section>
      )}

      <section className="mua-tabs-wrap">
        <div className="mua-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`mua-tab ${activeTab === tab.key ? "active" : ""}`}
              onClick={() => generate(tab.key)}
            >
              <strong>{tab.label}</strong>
              <small>{tab.hint} · {countFor(tab.key)}</small>
            </button>
          ))}
        </div>

        <div className="mua-results-head">
          <span>
            {generating
              ? "Shuffling..."
              : results.length
              ? `Showing ${results.length} random ${activeLabel}`
              : "Pick a tab to see random user-agents"}
          </span>
          <div className="mua-results-actions">
            <button type="button" onClick={() => generate(activeTab)} disabled={generating}>
              <FaSyncAlt /> Shuffle
            </button>
            {results.length > 0 && (
              <button type="button" className="soft" onClick={copyAll}><FaCopy /> Copy All</button>
            )}
          </div>
        </div>

        <div className="mua-results">
          {results.length ? (
            results.map((ua, idx) => (
              <div className="mua-result-row" key={`${idx}-${ua.slice(0, 12)}`}>
                <code>{ua}</code>
                <button type="button" onClick={() => copyOne(ua)} title="Copy"><FaCopy /></button>
              </div>
            ))
          ) : (
            <div className="mua-empty">Pick a tab and it will show random user-agents.</div>
          )}
        </div>
      </section>
    </div>
  );
}

export default MyUserAgents;
