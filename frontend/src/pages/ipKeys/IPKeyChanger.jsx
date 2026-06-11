import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowLeft, FaCheckCircle, FaKey, FaPlus, FaSyncAlt, FaTrash } from "react-icons/fa";
import "./IPKeyChanger.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function IPKeyChanger() {
  const [keys, setKeys] = useState([]);
  const [form, setForm] = useState({ name: "", username: "", apiKey: "", isActive: false });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const token = () => localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  const stats = useMemo(() => {
    const active = keys.find((item) => item.isActive);
    const totalUsed = keys.reduce((sum, item) => sum + Number(item.creditsUsed || 0), 0);
    const totalRemain = keys.reduce((sum, item) => sum + Number(item.creditsRemain || 0), 0);
    return { active, totalUsed, totalRemain };
  }, [keys]);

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

  const loadKeys = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");
      const data = await request("/api/ip-keys");
      setKeys(data.keys || []);
    } catch (error) {
      setMessage(error.message || "Unable to load keys.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadKeys();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadKeys]);

  const handleChange = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.username.trim() || !form.apiKey.trim()) {
      setMessage("Name, username and API key are required.");
      return;
    }

    try {
      setSaving(true);
      setMessage("");
      const data = await request("/api/ip-keys", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setKeys((current) => [data.key, ...current.filter((item) => item.id !== data.key.id)]);
      setForm({ name: "", username: "", apiKey: "", isActive: false });
      setMessage(data.message || "Key added successfully.");
    } catch (error) {
      setMessage(error.message || "Unable to save key.");
    } finally {
      setSaving(false);
    }
  };

  const activateKey = async (id) => {
    try {
      setMessage("");
      const data = await request(`/api/ip-keys/${id}/activate`, { method: "PATCH" });
      setKeys((current) => current.map((item) => (item.id === id ? data.key : { ...item, isActive: false })));
      setMessage("Active key updated.");
    } catch (error) {
      setMessage(error.message || "Unable to activate key.");
    }
  };

  const syncSingle = async (id) => {
    try {
      const data = await request(`/api/ip-keys/${id}/sync`, { method: "POST" });
      setKeys((current) => current.map((item) => (item.id === id ? data.key : item)));
    } catch (error) {
      setMessage(error.message || "Unable to sync credits.");
    }
  };

  const deleteKey = async (id) => {
    try {
      await request(`/api/ip-keys/${id}`, { method: "DELETE" });
      setKeys((current) => current.filter((item) => item.id !== id));
      setMessage("Key deleted.");
    } catch (error) {
      setMessage(error.message || "Unable to delete key.");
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
        <Link to="/dashboard" className="ip-key-back"><FaArrowLeft /> Back</Link>
        <button type="button" onClick={loadKeys} disabled={loading}><FaSyncAlt /> {loading ? "Refreshing..." : "Refresh Credits"}</button>
      </div>

      <section className="ip-key-hero">
        <div>
          <span><FaKey /> Scamalytics API Key Manager</span>
          <h1>IP Key Changer</h1>
          <p>Active key lookup aur bulk link checking mein use hogi. Refresh par sab keys ke credits update honge.</p>
        </div>
        <div className="ip-key-hero-stats">
          <div><strong>{keys.length}</strong><small>Total Keys</small></div>
          <div><strong>{stats.totalUsed}</strong><small>Used</small></div>
          <div><strong>{stats.totalRemain}</strong><small>Remaining</small></div>
        </div>
      </section>

      {message && <div className="ip-key-message">{message}</div>}

      <section className="ip-key-grid">
        <form className="ip-key-form" onSubmit={handleSubmit}>
          <h2><FaPlus /> Add New Key</h2>
          <label>Name<input name="name" value={form.name} onChange={handleChange} placeholder="Main API Key" /></label>
          <label>Username<input name="username" value={form.username} onChange={handleChange} placeholder="Scamalytics username" /></label>
          <label>API Key<input name="apiKey" value={form.apiKey} onChange={handleChange} placeholder="Paste API key" /></label>
          <label className="ip-key-check"><input type="checkbox" name="isActive" checked={form.isActive} onChange={handleChange} /> Make active now</label>
          <button type="submit" disabled={saving}>{saving ? "Saving..." : "Add Key"}</button>
        </form>

        <div className="ip-key-active-card">
          <h2>Current Active Key</h2>
          {stats.active ? (
            <>
              <strong>{stats.active.name}</strong>
              <span>{stats.active.username}</span>
              <div className="ip-key-active-stats">
                <p><span>Used</span><strong>{stats.active.creditsUsed ?? "N/A"}</strong></p>
                <p><span>Remaining</span><strong>{stats.active.creditsRemain ?? "N/A"}</strong></p>
              </div>
            </>
          ) : (
            <p>No active key selected.</p>
          )}
        </div>
      </section>

      <section className="ip-key-list">
        <div className="ip-key-list-head"><h2>Saved Keys</h2><span>{loading ? "Updating credits..." : "Ready"}</span></div>
        {keys.length ? (
          <div className="ip-key-cards">
            {keys.map((item) => (
              <article className={`ip-key-card ${item.isActive ? "active" : ""}`} key={item.id}>
                <div className="ip-key-card-head">
                  <div><h3>{item.name}</h3><span>{item.username}</span></div>
                  {item.isActive && <b><FaCheckCircle /> Active</b>}
                </div>
                <div className="ip-key-metrics">
                  <div><small>Used</small><strong>{item.creditsUsed ?? "N/A"}</strong></div>
                  <div><small>Remaining</small><strong>{item.creditsRemain ?? "N/A"}</strong></div>
                  <div><small>Last Check</small><strong>{formatDate(item.lastCheckedAt)}</strong></div>
                </div>
                {item.creditStatus && item.creditStatus !== "ok" && <div className="ip-key-alert">{item.creditMessage || "Credit check issue for this key."}</div>}
                <div className="ip-key-actions">
                  <button type="button" onClick={() => activateKey(item.id)} disabled={item.isActive}>Set Active</button>
                  <button type="button" className="soft" onClick={() => syncSingle(item.id)}>Sync</button>
                  <button type="button" className="danger" onClick={() => deleteKey(item.id)}><FaTrash /></button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="ip-key-empty">No keys added yet.</div>
        )}
      </section>
    </div>
  );
}

export default IPKeyChanger;
