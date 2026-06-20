import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowLeft,
  FaUpload,
  FaTrash,
  FaCheckCircle,
  FaCopy,
  FaLink,
  FaSyncAlt,
  FaFileExcel,
  FaSearchLocation,
  FaGlobe,
  FaMapMarkerAlt,
  FaClock,
  FaNetworkWired,
  FaCompass,
  FaServer,
  FaShieldAlt,
  FaTachometerAlt,
  FaUserSecret,
} from "react-icons/fa";
import "./IPLink.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function ComboBox({ label, placeholder, value, onChange, options }) {
  const [open, setOpen] = useState(false);

  const filtered = value
    ? options.filter((item) =>
        String(item).toLowerCase().includes(String(value).toLowerCase())
      )
    : options;

  return (
    <div className="ip-link-combo">
      <label>{label}</label>

      <div className="ip-link-combo-wrap">
        <input
          value={value}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
        />

        <button type="button" onClick={() => setOpen((prev) => !prev)}>
          ▾
        </button>
      </div>

      {open && (
        <div className="ip-link-combo-menu">
          {filtered.length === 0 ? (
            <p>No data found</p>
          ) : (
            filtered.map((item, index) => (
              <button
                type="button"
                key={`${item}-${index}`}
                onClick={() => {
                  onChange(item);
                  setOpen(false);
                }}
              >
                {item}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

const getNestedValue = (data, keys) => {
  if (!data) return "N/A";

  for (const key of keys) {
    if (data[key] !== undefined && data[key] !== null && data[key] !== "") {
      return data[key];
    }
  }

  return "N/A";
};

const formatBooleanValue = (value) => {
  if (value === "N/A") return "No";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return value === 1 ? "Yes" : "No";

  const text = String(value).trim().toLowerCase();
  return ["yes", "true", "1", "detected", "enabled"].includes(text) ? "Yes" : "No";
};

const detailCards = [
  { keys: ["score", "fraudScore", "scamalytics_score"], label: "Score", icon: <FaTachometerAlt />, type: "score" },
  { keys: ["ip", "query", "ipAddress"], label: "IP Address", icon: <FaGlobe /> },
  { keys: ["country", "country_name", "countryName"], label: "Country", icon: <FaMapMarkerAlt /> },
  { keys: ["state", "region", "regionName"], label: "State", icon: <FaMapMarkerAlt /> },
  { keys: ["city"], label: "City", icon: <FaMapMarkerAlt /> },
  { keys: ["zip", "postal", "postalCode"], label: "ZIP", icon: <FaMapMarkerAlt /> },
  { keys: ["timezone", "timeZone"], label: "Time Zone", icon: <FaClock /> },
  { keys: ["isp", "org", "organization"], label: "ISP", icon: <FaNetworkWired /> },
  { keys: ["latitude", "lat"], label: "Latitude", icon: <FaCompass /> },
  { keys: ["longitude", "lon", "lng"], label: "Longitude", icon: <FaCompass /> },
  { keys: ["asn", "as"], label: "ASN", icon: <FaNetworkWired /> },
  { keys: ["proxy", "isProxy", "is_proxy"], label: "Proxy", icon: <FaNetworkWired />, type: "boolean" },
  { keys: ["vpn", "isVpn", "is_vpn"], label: "VPN", icon: <FaShieldAlt />, type: "boolean" },
  { keys: ["tor", "isTor", "is_tor"], label: "Tor", icon: <FaUserSecret />, type: "boolean" },
  { keys: ["hosting", "isHosting", "is_datacenter", "server"], label: "Hosting/DC", icon: <FaServer />, type: "boolean" },
];

function IPLink() {
  const token = localStorage.getItem("token") || localStorage.getItem("authToken");
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin =
    user.role === "admin" || user.role === "ADMIN" || user.role === "super_admin";

  const [sheets, setSheets] = useState([]);
  const [activeSheet, setActiveSheet] = useState(null);
  const [file, setFile] = useState(null);

  const [states, setStates] = useState([]);
  const [digitsList, setDigitsList] = useState([]);
  const [selectedState, setSelectedState] = useState("");
  const [selectedDigits, setSelectedDigits] = useState("");

  const [finalLink, setFinalLink] = useState("");
  const [checkedIp, setCheckedIp] = useState("");
  const [ipDetails, setIpDetails] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [checkingIp, setCheckingIp] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const generatedKeyRef = useRef("");

  const headers = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  const resetIpChecker = () => {
    setCheckedIp("");
    setIpDetails(null);
  };

  const resetSelection = () => {
    setSelectedState("");
    setSelectedDigits("");
    setFinalLink("");
    resetIpChecker();
    generatedKeyRef.current = "";
  };

  const loadSheets = async () => {
    if (!isAdmin) return;

    const response = await fetch(`${API_BASE_URL}/api/ip-links/sheets`, { headers });
    const data = await response.json();

    if (response.ok) {
      setSheets(data.sheets || []);
    }
  };

  const loadOptions = async ({ reset = false } = {}) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/ip-links/options`, { headers });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "No active sheet found.");
      }

      setActiveSheet(data.sheet || null);
      setStates(data.states || []);
      setDigitsList(data.digits || []);
      setError("");

      if (reset) {
        resetSelection();
        setMessage("Data refreshed.");
      }
    } catch (err) {
      setActiveSheet(null);
      setStates([]);
      setDigitsList([]);
      setError(err.message);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSheets();
      loadOptions();
    }, 0);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRefresh = async () => {
    setError("");
    setMessage("");
    await loadSheets();
    await loadOptions({ reset: true });
  };

  const handleUpload = async (e) => {
    e.preventDefault();

    if (!file) {
      setError("Please select Excel sheet.");
      return;
    }

    setUploading(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_BASE_URL}/api/ip-links/upload`, {
        method: "POST",
        headers,
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.message || "Upload failed.");

      setMessage("Sheet uploaded successfully.");
      setFile(null);
      resetSelection();

      await loadSheets();
      await loadOptions();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSetActive = async (sheetId) => {
    setError("");
    setMessage("");

    const response = await fetch(`${API_BASE_URL}/api/ip-links/sheets/${sheetId}/active`, {
      method: "PATCH",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      setError(data.message || "Unable to set active sheet.");
      return;
    }

    setMessage("Active sheet updated.");
    resetSelection();
    await loadSheets();
    await loadOptions();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/ip-links/sheets/${deleteTarget.id}`,
        {
          method: "DELETE",
          headers,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Unable to delete sheet.");
        return;
      }

      setMessage("Sheet deleted.");
      resetSelection();
      await loadSheets();
      await loadOptions();
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const generateLink = async (state, digits) => {
    const key = `${state}__${digits}`;
    if (!state || !digits || generating || generatedKeyRef.current === key) return;

    generatedKeyRef.current = key;
    setGenerating(true);
    setError("");
    setMessage("");
    setFinalLink("");
    resetIpChecker();

    try {
      const response = await fetch(`${API_BASE_URL}/api/ip-links/generate`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ state, digits }),
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.message || "Unable to generate link.");

      setFinalLink(data.finalLink || "");
      setMessage("Link generated successfully.");
      await loadSheets();
    } catch (err) {
      generatedKeyRef.current = "";
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    const stateValid = states.includes(selectedState);
    const digitsValid = digitsList.includes(selectedDigits);

    if (!stateValid || !digitsValid) return undefined;

    const timer = setTimeout(() => {
      generateLink(selectedState, selectedDigits);
    }, 250);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedState, selectedDigits]);

  const handleCopy = async () => {
    if (!finalLink) return;

    await navigator.clipboard.writeText(finalLink);
    setMessage("Link copied.");
  };

  const handleIpChecker = async () => {
    if (!finalLink || checkingIp) return;

    setCheckingIp(true);
    setError("");
    setMessage("");
    resetIpChecker();

    try {
      const response = await fetch(`${API_BASE_URL}/api/ip-links/check-proxy`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ proxyLink: finalLink }),
      });

      const data = await response.json();

      if (!response.ok) throw new Error(data.message || "Unable to check IP.");

      const result = data.data || null;
      setCheckedIp(data.extractedIp || result?.ip || "");
      setIpDetails(result);
      setMessage(
        result?.score !== undefined && result?.score !== null && result?.score !== ""
          ? `IP Score: ${result.score}`
          : "IP lookup successful."
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckingIp(false);
    }
  };

  return (
    <div className="ip-link-page">
      <div className="ip-link-topbar">
        <Link to="/dashboard" className="page-back-link">
          <FaArrowLeft /> Back
        </Link>

        <Link to="/dashboard/bulk-link-lookup" className="ip-link-top-link">
          Bulk Link
        </Link>
      </div>

      <div className="ip-link-header">
        <div>
          <span className="ip-link-eyebrow">Proxy Generator</span>
          <h1>IP Link</h1>
          <p>State aur digits select karo, link automatic generate ho jayega.</p>
        </div>

        <button type="button" className="ip-link-refresh-btn" onClick={handleRefresh}>
          <FaSyncAlt />
          Refresh
        </button>
      </div>

      {message && <div className="ip-link-alert success">{message}</div>}
      {error && <div className="ip-link-alert error">{error}</div>}

      {isAdmin && (
        <div className="ip-link-card ip-link-upload-card">
          <div className="ip-link-card-title">
            <FaUpload />
            <h2>Upload New IP Link Sheet</h2>
          </div>

          <form className="ip-link-upload-form" onSubmit={handleUpload}>
            <label className="ip-link-file-box">
              <FaFileExcel />
              <div>
                <strong>{file ? file.name : "Choose Excel File"}</strong>
                <span>.xlsx, .xls, .csv supported</span>
              </div>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>

            <button type="submit" disabled={uploading}>
              {uploading ? "Uploading..." : "Upload Sheet"}
            </button>
          </form>

          <div className="ip-link-sheet-list">
            {sheets.map((sheet) => (
              <div key={sheet.id} className="ip-link-sheet-item">
                <div>
                  <h3>
                    {sheet.name}
                    {sheet.isActive && <span>Active</span>}
                  </h3>
                  <p>
                    Rows: {sheet._count?.rows || 0} | Generated: {sheet._count?.usages || 0}
                  </p>
                </div>

                <div className="ip-link-sheet-actions">
                  {!sheet.isActive && (
                    <button type="button" onClick={() => handleSetActive(sheet.id)}>
                      <FaCheckCircle />
                      Set Active
                    </button>
                  )}

                  <button
                    type="button"
                    className="danger"
                    onClick={() => setDeleteTarget(sheet)}
                  >
                    <FaTrash />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="ip-link-card ip-link-generate-card">
        <div className="ip-link-card-title">
          <FaLink />
          <h2>Generate Link</h2>
        </div>

        {activeSheet && (
          <div className="ip-link-active-sheet">
            Active Sheet: <strong>{activeSheet.name}</strong>
          </div>
        )}

        <div className="ip-link-select-row">
          <ComboBox
            label="State"
            placeholder="Search/select state..."
            value={selectedState}
            options={states}
            onChange={(value) => {
              setSelectedState(value);
              setFinalLink("");
              resetIpChecker();
              generatedKeyRef.current = "";
            }}
          />

          <ComboBox
            label="Digits"
            placeholder="Search/select digits..."
            value={selectedDigits}
            options={digitsList}
            onChange={(value) => {
              setSelectedDigits(value);
              setFinalLink("");
              resetIpChecker();
              generatedKeyRef.current = "";
            }}
          />
        </div>

        <div className="ip-link-result-row">
          <div className="ip-link-inline-result">
            <label>Generated Link</label>
            <input
              value={generating ? "Generating..." : finalLink}
              placeholder="Generated link..."
              readOnly
            />
          </div>

          <button
            type="button"
            className="ip-link-copy-btn"
            onClick={handleCopy}
            disabled={!finalLink}
          >
            <FaCopy />
            Copy
          </button>

          <button
            type="button"
            className="ip-link-check-btn"
            onClick={handleIpChecker}
            disabled={!finalLink || checkingIp}
          >
            <FaSearchLocation />
            {checkingIp ? "Checking..." : "IP Checker"}
          </button>
        </div>
      </div>

      {(checkedIp || ipDetails || checkingIp) && (
        <div className="ip-link-card ip-link-lookup-card">
          <div className="ip-link-card-title">
            <FaSearchLocation />
            <h2>Proxy IP Lookup</h2>
          </div>

          <div className="ip-link-search-box">
            <label>IP Address</label>
            <input value={checkingIp ? "Checking proxy IP..." : checkedIp} readOnly />
          </div>

          {ipDetails && (
            <div className="ip-link-details-grid">
              {detailCards.map((card) => {
                const value = getNestedValue(ipDetails, card.keys);
                const displayValue =
                  card.type === "boolean"
                    ? formatBooleanValue(value)
                    : card.type === "score" && value !== "N/A"
                    ? `${value}`
                    : value;

                return (
                  <div key={card.label} className="ip-link-detail-card">
                    <div className="ip-link-detail-icon">{card.icon}</div>
                    <span>{card.label}</span>
                    <strong>{displayValue}</strong>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {deleteTarget && (
        <div
          className="ip-link-modal-overlay"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div className="ip-link-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ip-link-modal-icon">
              <FaTrash />
            </div>

            <h3>Delete this sheet?</h3>
            <p>
              <strong>{deleteTarget.name}</strong> and all of its data will be
              permanently removed. This action cannot be undone.
            </p>

            <div className="ip-link-modal-actions">
              <button
                type="button"
                className="ip-link-modal-cancel"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="ip-link-modal-confirm"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete Sheet"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default IPLink;