import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowLeft, FaClipboardList, FaKey, FaLink } from "react-icons/fa";
import "../bulkIPLookup/BulkLookup.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const columns = [
  ["Link", ["finalLink", "input"]],
  ["Score", ["score", "fraudScore", "scamalytics_score"]],
  ["IP Address", ["extractedIp", "ip"]],
  ["Country", ["country"]],
  ["State", ["state", "region"]],
  ["City", ["city"]],
  ["ZIP", ["zip", "postal"]],
  ["Time Zone", ["timezone"]],
  ["ISP", ["isp", "org"]],
  ["Latitude", ["latitude", "lat"]],
  ["Longitude", ["longitude", "lon"]],
  ["ASN", ["asn"]],
  ["Proxy", ["proxy", "isProxy"]],
  ["VPN", ["vpn", "isVpn"]],
  ["Tor", ["tor", "isTor"]],
  ["Hosting/DC", ["hosting", "isHosting"]],
  ["Status", ["success"]],
];

function BulkLinkLookup() {
  const [bulkText, setBulkText] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const token = () => localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  const parsedCount = useMemo(() => {
    return bulkText.split(/[\n,]+/).map((item) => item.trim()).filter(Boolean).length;
  }, [bulkText]);

  const formatBoolean = (value) => {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "number") return value === 1 ? "Yes" : "No";
    const text = String(value || "").toLowerCase();
    if (["true", "1", "yes", "detected"].includes(text)) return "Yes";
    if (["false", "0", "no"].includes(text)) return "No";
    return value || "N/A";
  };

  const getValue = (row, keys) => {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== null && row[key] !== "") {
        if (key === "success") return row.success ? "OK" : row.error || "Failed";
        if (["proxy", "isProxy", "vpn", "isVpn", "tor", "isTor", "hosting", "isHosting"].includes(key)) {
          return formatBoolean(row[key]);
        }
        return row[key];
      }
    }
    return "N/A";
  };

  const handleSearch = async () => {
    if (!bulkText.trim()) {
      setMessage("Please paste one or more proxy links.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");
      setResults([]);

      const response = await fetch(`${API_BASE_URL}/api/ip-links/bulk-check-proxy`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token()}`,
        },
        body: JSON.stringify({ links: bulkText }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Bulk link lookup failed.");

      setResults(data.results || []);
      setMessage(data.message || "Bulk link lookup completed.");
    } catch (error) {
      setMessage(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bulk-page">
      <div className="bulk-topbar">
        <Link to="/dashboard" className="bulk-back"><FaArrowLeft /> Back</Link>
        <span><FaLink /> Bulk Link Lookup</span>
      </div>

      <section className="bulk-hero">
        <div>
          <span className="bulk-badge"><FaKey /> Active IP Key Search</span>
          <h1>Bulk Link Lookup</h1>
          <p>Multiple proxy links paste karo. Active Scamalytics key se score aur proxy detail show hogi.</p>
        </div>
        <div className="bulk-count"><strong>{parsedCount}</strong><span>Links Ready</span></div>
      </section>

      <section className="bulk-card">
        <label>Paste proxy links</label>
        <textarea
          rows="8"
          value={bulkText}
          onChange={(event) => setBulkText(event.target.value)}
          placeholder={"proxy-host:port:username:password\nproxy-host:port:username:password"}
        />
        <div className="bulk-actions">
          <button type="button" onClick={handleSearch} disabled={loading}>{loading ? "Checking..." : "Search Bulk Links"}</button>
          <button type="button" className="secondary" onClick={() => { setBulkText(""); setResults([]); setMessage(""); }}>Clear</button>
        </div>
        {message && <div className={`bulk-message ${results.length ? "success" : ""}`}>{message}</div>}
      </section>

      <section className="bulk-table-card">
        <div className="bulk-table-head"><h2><FaClipboardList /> Results</h2><span>{results.length} rows</span></div>
        {results.length ? (
          <div className="bulk-table-wrap">
            <table className="bulk-table">
              <thead><tr>{columns.map(([label]) => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>
                {results.map((row, index) => (
                  <tr key={`${row.input || row.finalLink}-${index}`} className={!row.success ? "failed" : ""}>
                    {columns.map(([label, keys]) => <td key={label}>{getValue(row, keys)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bulk-empty"><FaClipboardList /><h3>No result yet</h3><p>Bulk link search run karo, data yahan table mein show hoga.</p></div>
        )}
      </section>
    </div>
  );
}

export default BulkLinkLookup;
