import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowLeft, FaClipboardList, FaGlobe, FaSearchLocation } from "react-icons/fa";
import "./BulkLookup.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const columns = [
  ["Score", ["score", "fraudScore", "scamalytics_score"]],
  ["IP Address", ["ip", "input"]],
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

function BulkIPLookup() {
  const [bulkText, setBulkText] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const token = () => localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  const parsedCount = useMemo(() => {
    return bulkText.split(/[\n,\s]+/).map((item) => item.trim()).filter(Boolean).length;
  }, [bulkText]);

  const getValue = (row, keys) => {
    for (const key of keys) {
      if (row[key] !== undefined && row[key] !== null && row[key] !== "") {
        if (key === "success") return row.success ? "OK" : row.error || "Failed";
        if (["proxy", "isProxy", "vpn", "isVpn", "tor", "isTor", "hosting", "isHosting"].includes(key)) {
          if (typeof row[key] === "boolean") return row[key] ? "Yes" : "No";
          const text = String(row[key]).toLowerCase();
          if (["true", "1", "yes", "detected"].includes(text)) return "Yes";
          if (["false", "0", "no"].includes(text)) return "No";
        }
        return row[key];
      }
    }
    return "N/A";
  };

  const handleSearch = async () => {
    if (!bulkText.trim()) {
      setMessage("Please paste one or more IP addresses.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");
      setResults([]);

      const response = await fetch(`${API_BASE_URL}/api/ip/bulk-lookup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token()}`,
        },
        body: JSON.stringify({ ips: bulkText }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Bulk IP lookup failed.");

      setResults(data.results || []);
      setMessage(data.message || "Bulk IP lookup completed.");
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
        <span><FaSearchLocation /> Bulk IP Lookup</span>
        <Link to="/dashboard/ip-lookup" className="bulk-top-link">IP Lookup</Link>
      </div>

      <section className="bulk-hero">
        <div>
          <span className="bulk-badge"><FaGlobe /> IPInfo Bulk Search</span>
          <h1>Bulk IP Lookup</h1>
          <p>Ek se zyada IP addresses paste karo. Har IP ki detail separate row mein show hogi.</p>
        </div>
        <div className="bulk-count"><strong>{parsedCount}</strong><span>IPs Ready</span></div>
      </section>

      <section className="bulk-card">
        <label>Paste IP addresses</label>
        <textarea
          rows="8"
          value={bulkText}
          onChange={(event) => setBulkText(event.target.value)}
          placeholder={"8.8.8.8\n1.1.1.1\n216.58.194.174"}
        />
        <div className="bulk-actions">
          <button type="button" onClick={handleSearch} disabled={loading}>{loading ? "Searching..." : "Search Bulk IPs"}</button>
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
                  <tr key={`${row.input || row.ip}-${index}`} className={!row.success ? "failed" : ""}>
                    {columns.map(([label, keys]) => <td key={label}>{getValue(row, keys)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bulk-empty"><FaClipboardList /><h3>No result yet</h3><p>Bulk search run karo, data yahan table mein show hoga.</p></div>
        )}
      </section>
    </div>
  );
}

export default BulkIPLookup;