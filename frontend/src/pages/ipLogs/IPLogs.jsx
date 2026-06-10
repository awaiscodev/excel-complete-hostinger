import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowLeft,
  FaClipboardList,
  FaDownload,
  FaGlobe,
  FaMapMarkerAlt,
  FaNetworkWired,
  FaSyncAlt,
  FaTrash,
} from "react-icons/fa";
import "./IPLogs.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

const columns = [
  ["Score", ["score", "fraudScore", "scamalytics_score"]],
  ["IP Address", ["ip", "ipAddress", "query"]],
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
  ["Source", ["proxyVpnSource", "source"]],
  ["Checked By", ["checkedBy"]],
  ["Date", ["createdAt"]],
];

const datePresets = [
  { value: "all", label: "All Time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "lastWeek", label: "Last Week" },
  { value: "lastMonth", label: "Last Month" },
  { value: "last3Months", label: "Last 3 Months" },
  { value: "custom", label: "Custom Date" },
];

function IPLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [search, setSearch] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const token = () =>
    localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  const getLogsArray = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.logs)) return data.logs;
    if (Array.isArray(data.data)) return data.data;
    return [];
  };

  const normalizeLog = (log) => {
    const raw = log.rawData || log.raw_data || {};
    const ipinfo = raw.ipinfo || {};
    const scam = raw.scamalytics?.scamalytics || raw.scamalytics || {};
    const [lat, lon] = ipinfo.loc ? String(ipinfo.loc).split(",") : [null, null];

    const proxy =
      scam.scamalytics_proxy?.is_datacenter ||
      scam.is_proxy ||
      scam.proxy ||
      log.proxy;

    const vpn =
      scam.scamalytics_proxy?.is_vpn ||
      scam.is_vpn ||
      scam.vpn ||
      log.vpn;

    const tor = scam.is_tor || scam.tor || log.tor;

    const hosting =
      scam.scamalytics_proxy?.is_datacenter ||
      scam.is_datacenter ||
      scam.hosting ||
      log.hosting;

    return {
      ...log,
      score: scam.scamalytics_score ?? scam.score ?? log.score,
      fraudScore: scam.scamalytics_score ?? scam.score ?? log.fraudScore,
      scamalytics_score:
        scam.scamalytics_score ?? scam.score ?? log.scamalytics_score,
      region: log.state || ipinfo.region || log.region,
      zip: ipinfo.postal || log.zip || log.postal,
      postal: ipinfo.postal || log.postal || log.zip,
      timezone: ipinfo.timezone || log.timezone,
      org: ipinfo.org || log.isp || log.org,
      asn: ipinfo.org || log.asn || log.isp,
      latitude: lat || log.latitude || log.lat,
      longitude: lon || log.longitude || log.lon,
      proxy,
      vpn,
      tor,
      hosting,
      isProxy: proxy,
      isVpn: vpn,
      isTor: tor,
      isHosting: hosting,
      proxyVpnSource: log.proxyVpnSource || "Scamalytics",
      checkedBy: log.user?.name || log.user?.email || log.userId || "N/A",
    };
  };

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");

      const response = await fetch(`${API_BASE_URL}/api/ip/logs`, {
        headers: { Authorization: `Bearer ${token()}` },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load IP logs.");
      }

      setLogs(getLogsArray(data).map(normalizeLog));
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

  const formatBoolean = useCallback((value) => {
    if (typeof value === "boolean") return value ? "Yes" : "No";
    if (typeof value === "number") return value === 1 ? "Yes" : "No";

    const text = String(value || "").toLowerCase();

    if (["true", "1", "yes", "detected"].includes(text)) return "Yes";
    if (["false", "0", "no"].includes(text)) return "No";

    return value || "N/A";
  }, []);

  const getValue = useCallback(
    (log, keys) => {
      for (const key of keys) {
        if (log[key] !== undefined && log[key] !== null && log[key] !== "") {
          if (
            [
              "proxy",
              "isProxy",
              "vpn",
              "isVpn",
              "tor",
              "isTor",
              "hosting",
              "isHosting",
            ].includes(key)
          ) {
            return formatBoolean(log[key]);
          }

          if (key === "createdAt") {
            const date = new Date(log[key]);
            return Number.isNaN(date.getTime())
              ? log[key]
              : date.toLocaleString();
          }

          return log[key];
        }
      }

      return "N/A";
    },
    [formatBoolean]
  );

  const inDateRange = useCallback(
    (log) => {
      if (dateFilter === "all") return true;

      const date = new Date(log.createdAt);
      if (Number.isNaN(date.getTime())) return false;

      const now = new Date();
      const startOfToday = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate()
      );

      const startOfTomorrow = new Date(startOfToday);
      startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

      const startOfYesterday = new Date(startOfToday);
      startOfYesterday.setDate(startOfYesterday.getDate() - 1);

      if (dateFilter === "today") {
        return date >= startOfToday && date < startOfTomorrow;
      }

      if (dateFilter === "yesterday") {
        return date >= startOfYesterday && date < startOfToday;
      }

      if (dateFilter === "lastWeek") {
        const d = new Date(startOfToday);
        d.setDate(d.getDate() - 7);
        return date >= d;
      }

      if (dateFilter === "lastMonth") {
        const d = new Date(startOfToday);
        d.setMonth(d.getMonth() - 1);
        return date >= d;
      }

      if (dateFilter === "last3Months") {
        const d = new Date(startOfToday);
        d.setMonth(d.getMonth() - 3);
        return date >= d;
      }

      if (dateFilter === "custom") {
        const from = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
        const to = customTo ? new Date(`${customTo}T23:59:59`) : null;

        if (from && date < from) return false;
        if (to && date > to) return false;

        return true;
      }

      return true;
    },
    [dateFilter, customFrom, customTo]
  );

  const userOptions = useMemo(() => {
    const names = Array.from(
      new Set(
        logs
          .map((log) => log.checkedBy)
          .filter((name) => name && name !== "N/A")
      )
    ).sort();

    return [
      { value: "all", label: "All Users" },
      ...names.map((name) => ({ value: name, label: name })),
    ];
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return logs.filter((log) => {
      if (!inDateRange(log)) return false;

      if (userFilter !== "all" && log.checkedBy !== userFilter) {
        return false;
      }

      if (!query) return true;

      return [
        log.ip,
        log.country,
        log.state,
        log.region,
        log.city,
        log.isp,
        log.org,
        log.asn,
        log.checkedBy,
      ].some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [logs, search, userFilter, inDateRange]);

  const uniqueIps = useMemo(
    () => new Set(filteredLogs.map((log) => log.ip)).size,
    [filteredLogs]
  );

  const deleteFilteredLogs = async () => {
    if (!filteredLogs.length) return;

    try {
      setDeleting(true);
      setMessage("");

      const ids = filteredLogs.map((log) => log.id).filter(Boolean);

      const response = await fetch(`${API_BASE_URL}/api/ip/logs`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token()}`,
        },
        body: JSON.stringify({ ids }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete logs.");
      }

      setLogs((current) => current.filter((log) => !ids.includes(log.id)));
      setMessage(data.message || `${ids.length} logs deleted successfully.`);
    } catch (error) {
      setMessage(error.message || "Unable to delete filtered logs.");
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };

  const exportFilteredLogs = () => {
    if (!filteredLogs.length) {
      setMessage("Export ke liye koi filtered log available nahi.");
      return;
    }

    const header = columns.map(([label]) => label);

    const rows = filteredLogs.map((log) =>
      columns.map(([, keys]) => {
        const value = getValue(log, keys);
        return `"${String(value ?? "N/A").replaceAll('"', '""')}"`;
      })
    );

    const csv = [
      header.map((item) => `"${item}"`).join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);

    link.href = url;
    link.download = `ip-logs-${dateFilter}-${userFilter}-${today}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <main className="ip-logs-main">
      <div className="ip-logs-topbar">
        <Link to="/dashboard" className="page-back-link">
          <FaArrowLeft /> Back
        </Link>

        <button type="button" onClick={fetchLogs} disabled={loading}>
          <FaSyncAlt /> {loading ? "Refreshing..." : "Refresh Logs"}
        </button>
      </div>

      <header className="ip-logs-header">
        <div>
          <span className="ip-logs-badge">
            <FaClipboardList /> IP Lookup History
          </span>
          <h1>Lookup Logs</h1>
          <p>
            IP Lookup, IP Link aur Bulk results ka complete saved data same order
            mein.
          </p>
        </div>
      </header>

      <section className="ip-logs-stats">
        <div className="ip-logs-stat-card">
          <span>Total Logs</span>
          <strong>{logs.length}</strong>
        </div>

        <div className="ip-logs-stat-card">
          <span>Filtered</span>
          <strong>{filteredLogs.length}</strong>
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

      <section className="ip-logs-filter-card">
        <div className="ip-logs-filter-grid">
          <label>
            Search
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search IP, country, city, ISP..."
            />
          </label>

          <label>
            Date Filter
            <select
              value={dateFilter}
              onChange={(event) => setDateFilter(event.target.value)}
            >
              {datePresets.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label>
            User Filter
            <select
              value={userFilter}
              onChange={(event) => setUserFilter(event.target.value)}
            >
              {userOptions.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          {dateFilter === "custom" && (
            <label>
              From
              <input
                type="date"
                value={customFrom}
                onChange={(event) => setCustomFrom(event.target.value)}
              />
            </label>
          )}

          {dateFilter === "custom" && (
            <label>
              To
              <input
                type="date"
                value={customTo}
                onChange={(event) => setCustomTo(event.target.value)}
              />
            </label>
          )}
        </div>

        <div className="ip-logs-actions">
          <button
            type="button"
            className="ip-logs-export-btn"
            onClick={exportFilteredLogs}
            disabled={!filteredLogs.length}
          >
            <FaDownload /> Export Excel
          </button>

          <button
            type="button"
            className="ip-logs-delete-btn"
            onClick={() => setShowDeleteModal(true)}
            disabled={deleting || !filteredLogs.length}
          >
            <FaTrash /> {deleting ? "Deleting..." : "Delete Filtered"}
          </button>
        </div>
      </section>

      {message && <div className="ip-logs-message">{message}</div>}

      <section className="ip-logs-table-card">
        {loading ? (
          <div className="ip-logs-empty">
            <FaClipboardList />
            <h3>Loading logs...</h3>
            <p>Latest history load ho rahi hai.</p>
          </div>
        ) : filteredLogs.length ? (
          <div className="ip-logs-table-wrap">
            <table className="ip-logs-table">
              <thead>
                <tr>
                  {columns.map(([label]) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredLogs.map((log, index) => (
                  <tr key={log.id || index}>
                    {columns.map(([label, keys]) => (
                      <td key={label}>
                        {label === "IP Address" && (
                          <span className="ip-table-main">
                            <FaGlobe /> {getValue(log, keys)}
                          </span>
                        )}

                        {label === "City" && (
                          <span className="ip-table-main">
                            <FaMapMarkerAlt /> {getValue(log, keys)}
                          </span>
                        )}

                        {label === "ISP" && (
                          <span className="ip-table-main">
                            <FaNetworkWired /> {getValue(log, keys)}
                          </span>
                        )}

                        {!["IP Address", "City", "ISP"].includes(label) &&
                          getValue(log, keys)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ip-logs-empty">
            <FaClipboardList />
            <h3>No IP logs found</h3>
            <p>Selected filters ke liye koi lookup history available nahi.</p>
          </div>
        )}
      </section>

      {showDeleteModal && (
        <div className="ip-delete-modal-overlay">
          <div className="ip-delete-modal">
            <div className="ip-delete-modal-icon">
              <FaTrash />
            </div>

            <h3>Delete Filtered Logs?</h3>

            <p>
              Aap <strong>{filteredLogs.length}</strong> filtered logs delete
              karne ja rahe ho. Ye action wapas nahi hoga.
            </p>

            <div className="ip-delete-modal-actions">
              <button
                type="button"
                className="ip-delete-cancel-btn"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleting}
              >
                Cancel
              </button>

              <button
                type="button"
                className="ip-delete-confirm-btn"
                onClick={deleteFilteredLogs}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete Now"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default IPLogs;