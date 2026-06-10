import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowLeft,
  FaClipboardList,
  FaGlobe,
  FaMapMarkerAlt,
  FaNetworkWired,
  FaSyncAlt,
} from "react-icons/fa";
import "./IPLogs.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function IPLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const getToken = () => {
    return localStorage.getItem("token") || localStorage.getItem("authToken") || "";
  };

  const getLogsArray = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.logs)) return data.logs;
    if (Array.isArray(data.data)) return data.data;
    if (Array.isArray(data.ipLogs)) return data.ipLogs;
    if (Array.isArray(data.results)) return data.results;
    return [];
  };

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");

      const response = await fetch(`${API_BASE_URL}/api/ip/logs`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${getToken()}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load IP lookup history.");
      }

      setLogs(getLogsArray(data));
    } catch (error) {
      setLogs([]);
      setMessage(error.message || "Something went wrong while loading logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
  const timer = setTimeout(() => {
    fetchLogs();
  }, 0);

  return () => clearTimeout(timer);
}, [fetchLogs]);
  const getValue = (log, keys) => {
    for (const key of keys) {
      if (log[key] !== undefined && log[key] !== null && log[key] !== "") {
        return log[key];
      }
    }

    return "N/A";
  };

  const getCheckedBy = (log) => {
    if (log?.user?.name) return log.user.name;
    if (log?.user?.email) return log.user.email;
    return getValue(log, ["checkedBy", "userName", "userEmail", "email", "userId", "createdBy"]);
  };

  const formatDate = (value) => {
    if (!value || value === "N/A") return "N/A";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleString();
  };

  const uniqueIps = useMemo(() => {
    return new Set(logs.map((log) => getValue(log, ["ip", "ipAddress", "query"]))).size;
  }, [logs]);

  return (
    <div className="ip-logs-page">
      <aside className="ip-logs-sidebar">
        <div>
          <div className="ip-logs-logo">Sheet Vault</div>

          <nav className="ip-logs-nav">
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/dashboard/sheets">Sheets</Link>
            <Link to="/dashboard/upload">Upload Sheet</Link>
            <Link to="/dashboard/access">Access Control</Link>
            <Link to="/dashboard/ip-lookup">IP Lookup</Link>
            <Link to="/dashboard/ip-logs" className="active">
              Lookup Logs
            </Link>
          </nav>
        </div>

        <Link to="/dashboard" className="ip-logs-back">
          <FaArrowLeft />
          Back
        </Link>
      </aside>

      <main className="ip-logs-main">
        <Link to="/dashboard" className="page-back-link">
          <FaArrowLeft /> Back
        </Link>

        <header className="ip-logs-header">
          <div>
            <span className="ip-logs-badge">
              <FaClipboardList />
              IP Lookup History
            </span>
            <h1>Lookup Logs</h1>
            <p>Review all previous IP lookup activity in one clean table.</p>
          </div>

          <button type="button" onClick={fetchLogs} disabled={loading}>
            <FaSyncAlt />
            {loading ? "Refreshing..." : "Refresh Logs"}
          </button>
        </header>

        <section className="ip-logs-stats">
          <div className="ip-logs-stat-card">
            <span>Total Logs</span>
            <strong>{logs.length}</strong>
          </div>

          <div className="ip-logs-stat-card">
            <span>Unique IPs</span>
            <strong>{uniqueIps}</strong>
          </div>

          <div className="ip-logs-stat-card">
            <span>Status</span>
            <strong>{loading ? "Loading" : "Ready"}</strong>
          </div>
        </section>

        {message && <div className="ip-logs-message">{message}</div>}

        <section className="ip-logs-table-card">
          {loading ? (
            <div className="ip-logs-empty">
              <FaClipboardList />
              <h3>Loading logs...</h3>
              <p>Please wait while the latest IP lookup history is being loaded.</p>
            </div>
          ) : logs.length > 0 ? (
            <div className="ip-logs-table-wrap">
              <table className="ip-logs-table">
                <thead>
                  <tr>
                    <th>IP Address</th>
                    <th>Country</th>
                    <th>State</th>
                    <th>City</th>
                    <th>ISP</th>
                    <th>ASN</th>
                    <th>Checked By</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {logs.map((log, index) => (
                    <tr key={log.id || log._id || index}>
                      <td>
                        <span className="ip-table-main">
                          <FaGlobe />
                          {getValue(log, ["ip", "ipAddress", "query"])}
                        </span>
                      </td>

                      <td>{getValue(log, ["country", "country_name", "countryName"])}</td>
                      <td>{getValue(log, ["state", "region", "regionName"])}</td>

                      <td>
                        <span className="ip-table-main">
                          <FaMapMarkerAlt />
                          {getValue(log, ["city"])}
                        </span>
                      </td>

                      <td>
                        <span className="ip-table-main">
                          <FaNetworkWired />
                          {getValue(log, ["isp", "org", "organization"])}
                        </span>
                      </td>

                      <td>{getValue(log, ["asn", "as"])}</td>

<td>{getCheckedBy(log)}</td>

                      <td>{formatDate(getValue(log, ["createdAt", "date", "timestamp"]))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ip-logs-empty">
              <FaClipboardList />
              <h3>No IP logs found</h3>
              <p>No IP lookup history is available yet.</p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default IPLogs;
