import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowLeft,
  FaCheckCircle,
  FaExclamationCircle,
  FaGlobe,
  FaKey,
  FaPlus,
  FaSyncAlt,
  FaTrash,
} from "react-icons/fa";
import "./IPKeyChanger.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const emptyScam = { name: "", username: "", apiKey: "", isActive: false };
const emptyIpinfo = { name: "", token: "", isActive: false };

function IPKeyChanger() {
  const [scamKeys, setScamKeys] = useState([]);
  const [ipinfoKeys, setIpinfoKeys] = useState([]);
  const [scamForm, setScamForm] = useState(emptyScam);
  const [ipinfoForm, setIpinfoForm] = useState(emptyIpinfo);
  const [loading, setLoading] = useState(false);
  const [savingScam, setSavingScam] = useState(false);
  const [savingIpinfo, setSavingIpinfo] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("info");

  const token = () =>
    localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  const scamStats = useMemo(() => {
    const active = scamKeys.find((item) => item.isActive);
    const totalUsed = scamKeys.reduce((sum, i) => sum + Number(i.creditsUsed || 0), 0);
    const totalRemain = scamKeys.reduce((sum, i) => sum + Number(i.creditsRemain || 0), 0);
    return { active, total: scamKeys.length, totalUsed, totalRemain };
  }, [scamKeys]);

  const ipinfoStats = useMemo(() => {
    const active = ipinfoKeys.find((item) => item.isActive);
    const totalUsed = ipinfoKeys.reduce((sum, i) => sum + Number(i.requestsUsed || 0), 0);
    const totalRemain = ipinfoKeys.reduce((sum, i) => sum + Number(i.requestsRemain || 0), 0);
    return { active, total: ipinfoKeys.length, totalUsed, totalRemain };
  }, [ipinfoKeys]);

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

  // On load (and refresh) we sync-all so every key/token shows its real,
  // up-to-date value. Falls back to a plain list if sync is unavailable.
  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");
      const [scam, ipinfo] = await Promise.all([
        request("/api/ip-keys/sync-all", { method: "POST" }).catch(() =>
          request("/api/ip-keys")
        ),
        request("/api/ipinfo-keys/sync-all", { method: "POST" }).catch(() =>
          request("/api/ipinfo-keys")
        ),
      ]);
      setScamKeys(scam.keys || []);
      setIpinfoKeys(ipinfo.keys || []);
    } catch (error) {
      setMessageType("error");
      setMessage(error.message || "Unable to load data.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    const timer = window.setTimeout(() => loadAll(), 0);
    return () => window.clearTimeout(timer);
  }, [loadAll]);

  const onScamChange = (event) => {
    const { name, value, checked, type } = event.target;
    setScamForm((c) => ({ ...c, [name]: type === "checkbox" ? checked : value }));
  };

  const onIpinfoChange = (event) => {
    const { name, value, checked, type } = event.target;
    setIpinfoForm((c) => ({ ...c, [name]: type === "checkbox" ? checked : value }));
  };

  const submitScam = async (event) => {
    event.preventDefault();
    if (!scamForm.name.trim() || !scamForm.username.trim() || !scamForm.apiKey.trim()) {
      setMessageType("error");
      setMessage("Scamalytics: Name, Username and API Key are all required.");
      return;
    }
    try {
      setSavingScam(true);
      setMessage("");
      const data = await request("/api/ip-keys", {
        method: "POST",
        body: JSON.stringify(scamForm),
      });
      setScamKeys((current) => [
        data.key,
        ...current.filter((item) => item.id !== data.key.id),
      ]);
      setScamForm(emptyScam);
      setMessageType("success");
      setMessage(data.message || "Scamalytics API key added successfully!");
    } catch (error) {
      setMessageType("error");
      setMessage(error.message || "Unable to save Scamalytics key.");
    } finally {
      setSavingScam(false);
    }
  };

  const submitIpinfo = async (event) => {
    event.preventDefault();
    if (!ipinfoForm.name.trim() || !ipinfoForm.token.trim()) {
      setMessageType("error");
      setMessage("IPinfo: Name and Token are both required.");
      return;
    }
    try {
      setSavingIpinfo(true);
      setMessage("");
      const data = await request("/api/ipinfo-keys", {
        method: "POST",
        body: JSON.stringify(ipinfoForm),
      });
      setIpinfoKeys((current) => [
        data.key,
        ...current.filter((item) => item.id !== data.key.id),
      ]);
      setIpinfoForm(emptyIpinfo);
      setMessageType("success");
      setMessage(data.message || "IPinfo token added successfully!");
    } catch (error) {
      setMessageType("error");
      setMessage(error.message || "Unable to save IPinfo token.");
    } finally {
      setSavingIpinfo(false);
    }
  };

  const activate = async (kind, id) => {
    const base = kind === "scam" ? "/api/ip-keys" : "/api/ipinfo-keys";
    const setList = kind === "scam" ? setScamKeys : setIpinfoKeys;
    try {
      setMessage("");
      const data = await request(`${base}/${id}/activate`, { method: "PATCH" });
      setList((current) =>
        current.map((item) =>
          item.id === id ? data.key : { ...item, isActive: false }
        )
      );
      setMessage("Active selection updated.");
    } catch (error) {
      setMessageType("error");
      setMessage(error.message || "Unable to activate.");
    }
  };

  const syncOne = async (kind, id) => {
    const base = kind === "scam" ? "/api/ip-keys" : "/api/ipinfo-keys";
    const setList = kind === "scam" ? setScamKeys : setIpinfoKeys;
    try {
      const data = await request(`${base}/${id}/sync`, { method: "POST" });
      setList((current) => current.map((item) => (item.id === id ? data.key : item)));
    } catch (error) {
      setMessageType("error");
      setMessage(error.message || "Unable to sync.");
    }
  };

  const remove = async (kind, id) => {
    const base = kind === "scam" ? "/api/ip-keys" : "/api/ipinfo-keys";
    const setList = kind === "scam" ? setScamKeys : setIpinfoKeys;
    try {
      await request(`${base}/${id}`, { method: "DELETE" });
      setList((current) => current.filter((item) => item.id !== id));
      setMessage("Removed.");
    } catch (error) {
      setMessageType("error");
      setMessage(error.message || "Unable to delete.");
    }
  };

  const formatDate = (value) => {
    if (!value) return "Never";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Never" : date.toLocaleString();
  };

  return (
    <div className="ip-key-page">
      <div className="ip-key-topbar">
        <Link to="/dashboard" className="ip-key-back">
          <FaArrowLeft /> Back
        </Link>
        <button type="button" onClick={loadAll} disabled={loading}>
          <FaSyncAlt /> {loading ? "Refreshing..." : "Refresh All"}
        </button>
      </div>

      <section className="ip-key-hero">
        <div>
          <span>
            <FaKey /> API &amp; Token Manager
          </span>
          <h1>IP Key Changer</h1>
        </div>
      </section>

      {message && (
        <div className={`ip-key-message ip-key-message-${messageType}`}>
          {messageType === "success" && <FaCheckCircle />}
          {messageType === "error" && <FaExclamationCircle />}
          <span>{message}</span>
        </div>
      )}

      {/* SUMMARY: two separate 3-box stat sets */}
      <section className="ip-key-summary">
        <div className="ip-key-summary-card scam">
          <header>
            <FaKey /> Scamalytics
          </header>
          <div className="ip-key-summary-boxes">
            <div>
              <strong>{scamStats.total}</strong>
              <small>Total Keys</small>
            </div>
            <div>
              <strong>{scamStats.totalUsed}</strong>
              <small>Credits Used</small>
            </div>
            <div>
              <strong>{scamStats.totalRemain}</strong>
              <small>Credits Left</small>
            </div>
          </div>
          <p className="ip-key-summary-active">
            Active: <b>{scamStats.active ? scamStats.active.name : "None"}</b>
          </p>
        </div>

        <div className="ip-key-summary-card ipinfo">
          <header>
            <FaGlobe /> IPinfo
          </header>
          <div className="ip-key-summary-boxes">
            <div>
              <strong>{ipinfoStats.total}</strong>
              <small>Total Tokens</small>
            </div>
            <div>
              <strong>{ipinfoStats.totalUsed}</strong>
              <small>Requests Used</small>
            </div>
            <div>
              <strong>{ipinfoStats.totalRemain}</strong>
              <small>Requests Left</small>
            </div>
          </div>
          <p className="ip-key-summary-active">
            Active: <b>{ipinfoStats.active ? ipinfoStats.active.name : "None"}</b>
          </p>
        </div>
      </section>

      {/* TWO SEPARATE FORMS, EACH WITH ITS OWN BUTTON */}
      <section className="ip-key-forms">
        <form className="ip-key-form" onSubmit={submitScam}>
          <div className="ip-key-section">
            <span className="ip-key-section-title">Scamalytics API</span>
            <label>
              Name
              <input name="name" value={scamForm.name} onChange={onScamChange} placeholder="Main API Key" />
            </label>
            <label>
              Username
              <input name="username" value={scamForm.username} onChange={onScamChange} placeholder="Scamalytics username" />
            </label>
            <label>
              API Key
              <input name="apiKey" value={scamForm.apiKey} onChange={onScamChange} placeholder="Paste API key" />
            </label>
            <label className="ip-key-check">
              <input type="checkbox" name="isActive" checked={scamForm.isActive} onChange={onScamChange} /> Make active now
            </label>
            <button type="submit" className="ip-key-submit scam" disabled={savingScam}>
              <FaPlus /> {savingScam ? "Saving..." : "Add Scamalytics Key"}
            </button>
          </div>
        </form>

        <form className="ip-key-form" onSubmit={submitIpinfo}>
          <div className="ip-key-section ip-key-section-ipinfo">
            <span className="ip-key-section-title">IPinfo Token</span>
            <label>
              Name
              <input name="name" value={ipinfoForm.name} onChange={onIpinfoChange} placeholder="Main IPinfo Token" />
            </label>
            <label>
              Token
              <input name="token" value={ipinfoForm.token} onChange={onIpinfoChange} placeholder="Your IPinfo token" />
            </label>
            <label className="ip-key-check">
              <input type="checkbox" name="isActive" checked={ipinfoForm.isActive} onChange={onIpinfoChange} /> Make active now
            </label>
            <button type="submit" className="ip-key-submit ipinfo" disabled={savingIpinfo}>
              <FaPlus /> {savingIpinfo ? "Saving..." : "Add IPinfo Token"}
            </button>
          </div>
        </form>
      </section>

      {/* TWO SEPARATE LISTS */}
      <section className="ip-key-lists">
        <div className="ip-key-list">
          <div className="ip-key-list-head">
            <h2>Scamalytics Keys</h2>
            <span>{loading ? "Updating..." : `${scamKeys.length} saved`}</span>
          </div>
          {scamKeys.length ? (
            <div className="ip-key-cards">
              {scamKeys.map((item) => (
                <article className={`ip-key-card ${item.isActive ? "active" : ""}`} key={`scam-${item.id}`}>
                  <div className="ip-key-card-head">
                    <div>
                      <h3>{item.name}</h3>
                      <span>{item.username}</span>
                    </div>
                    {item.isActive && (
                      <b>
                        <FaCheckCircle /> Active
                      </b>
                    )}
                  </div>
                  <div className="ip-key-metrics">
                    <div>
                      <small>Used</small>
                      <strong>{item.creditsUsed ?? "N/A"}</strong>
                    </div>
                    <div>
                      <small>Remaining</small>
                      <strong>{item.creditsRemain ?? "N/A"}</strong>
                    </div>
                    <div>
                      <small>Last Check</small>
                      <strong>{formatDate(item.lastCheckedAt)}</strong>
                    </div>
                  </div>
                  {item.creditStatus && item.creditStatus !== "ok" && (
                    <div className="ip-key-alert">{item.creditMessage || "Credit check issue."}</div>
                  )}
                  <div className="ip-key-actions">
                    <button type="button" onClick={() => activate("scam", item.id)} disabled={item.isActive}>
                      Set Active
                    </button>
                    <button type="button" className="soft" onClick={() => syncOne("scam", item.id)}>
                      Sync
                    </button>
                    <button type="button" className="danger" onClick={() => remove("scam", item.id)}>
                      <FaTrash />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="ip-key-empty">No Scamalytics keys yet.</div>
          )}
        </div>

        <div className="ip-key-list">
          <div className="ip-key-list-head">
            <h2>IPinfo Tokens</h2>
            <span>{loading ? "Updating..." : `${ipinfoKeys.length} saved`}</span>
          </div>
          {ipinfoKeys.length ? (
            <div className="ip-key-cards">
              {ipinfoKeys.map((item) => (
                <article className={`ip-key-card ipinfo ${item.isActive ? "active" : ""}`} key={`ipinfo-${item.id}`}>
                  <div className="ip-key-card-head">
                    <div>
                      <h3>{item.name}</h3>
                      <span>{(item.token || "").slice(0, 6)}••••</span>
                    </div>
                    {item.isActive && (
                      <b>
                        <FaCheckCircle /> Active
                      </b>
                    )}
                  </div>
                  <div className="ip-key-metrics">
                    <div>
                      <small>Used</small>
                      <strong>{item.requestsUsed ?? 0}</strong>
                    </div>
                    <div>
                      <small>Remaining</small>
                      <strong>{item.requestsRemain ?? "N/A"}</strong>
                    </div>
                    <div>
                      <small>Last Check</small>
                      <strong>{formatDate(item.lastCheckedAt)}</strong>
                    </div>
                  </div>
                  {item.tokenStatus && item.tokenStatus !== "ok" && (
                    <div className="ip-key-alert">{item.tokenMessage || "Token check issue."}</div>
                  )}
                  <div className="ip-key-actions">
                    <button type="button" onClick={() => activate("ipinfo", item.id)} disabled={item.isActive}>
                      Set Active
                    </button>
                    <button type="button" className="soft" onClick={() => syncOne("ipinfo", item.id)}>
                      Check
                    </button>
                    <button type="button" className="danger" onClick={() => remove("ipinfo", item.id)}>
                      <FaTrash />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="ip-key-empty">No IPinfo tokens yet.</div>
          )}
        </div>
      </section>
    </div>
  );
}

export default IPKeyChanger;
