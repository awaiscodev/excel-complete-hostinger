import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowLeft,
  FaClipboardList,
  FaKey,
  FaLink,
  FaPlus,
  FaTimes,
  FaMagic,
  FaSyncAlt,
  FaFileExcel,
  FaExclamationTriangle,
  FaCheckCircle,
} from "react-icons/fa";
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

function StateMultiSelect({ options, selected, onAdd, onRemove, disabled }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // IMPORTANT: duplicates allowed => do NOT filter out selected items
  const filtered = query
    ? options.filter((item) => String(item).toLowerCase().includes(query.toLowerCase()))
    : options;

  const handlePick = (value) => {
    onAdd(value); // can add duplicates
    setQuery("");
    setOpen(false);
  };

  return (
    <div className="bulk-multi" ref={boxRef}>
      <label>Select States (multiple)</label>

      {selected.length > 0 && (
        <div className="bulk-chips">
          {selected.map((state, idx) => (
            <span key={`${state}-${idx}`} className="bulk-chip">
              {state}
              <button type="button" onClick={() => onRemove(idx)} title="Remove">
                <FaTimes />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="bulk-multi-input">
        <input
          value={query}
          placeholder="Search/select state..."
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && filtered.length) {
              event.preventDefault();
              handlePick(filtered[0]);
            }
          }}
        />
        <button type="button" onClick={() => setOpen((v) => !v)} disabled={disabled}>
          ▾
        </button>
      </div>

      {open && !disabled && (
        <div className="bulk-multi-menu">
          {filtered.length === 0 ? (
            <p>No state found</p>
          ) : (
            filtered.map((item) => (
              <button type="button" key={item} onClick={() => handlePick(item)}>
                <FaPlus /> {item}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function BulkLinkLookup() {
  const [activeSheet, setActiveSheet] = useState(null);
  const [stateOptions, setStateOptions] = useState([]);
  const [selectedStates, setSelectedStates] = useState([]);
  const [optionsError, setOptionsError] = useState("");

  const [bulkText, setBulkText] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);

  const token = () => localStorage.getItem("token") || localStorage.getItem("authToken") || "";
  const authHeaders = () => ({ Authorization: `Bearer ${token()}` });

  const parsedCount = useMemo(() => {
    return bulkText
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean).length;
  }, [bulkText]);

  const loadOptions = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/ip-links/options`, {
        headers: authHeaders(),
      });
      const data = await response.json();

      if (!response.ok) throw new Error(data.message || "No active IP Link sheet found.");

      setActiveSheet(data.sheet || null);
      setStateOptions(data.states || []);
      setOptionsError("");
    } catch (error) {
      setActiveSheet(null);
      setStateOptions([]);
      setOptionsError(error.message || "Unable to load active sheet.");
    }
  };

  useEffect(() => {
    loadOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // duplicates allowed => no includes check
  const addState = (state) => setSelectedStates((prev) => [...prev, state]);

  // remove by index (because duplicates)
  const removeState = (index) =>
    setSelectedStates((prev) => prev.filter((_, i) => i !== index));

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

  const handleGenerate = async () => {
    if (!selectedStates.length) {
      setMessageError(true);
      setMessage("Please select at least one state.");
      return;
    }

    try {
      setGenerating(true);
      setMessageError(false);
      setMessage("");
      setBulkText("");

      const response = await fetch(`${API_BASE_URL}/api/ip-links/generate-bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ states: selectedStates }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to generate links.");

      const links = data.links || [];
      setBulkText(links.join("\n"));
      setMessageError(false);
      setMessage(data.message || `${links.length} links generated.`);
    } catch (error) {
      setMessageError(true);
      setMessage(error.message || "Something went wrong.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSearch = async () => {
    if (!bulkText.trim()) {
      setMessageError(true);
      setMessage("Please generate or paste one or more proxy links.");
      return;
    }

    try {
      setLoading(true);
      setMessageError(false);
      setMessage("");
      setResults([]);

      const response = await fetch(`${API_BASE_URL}/api/ip-links/bulk-check-proxy`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ links: bulkText }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Bulk link lookup failed.");

      setResults(data.results || []);
      setMessageError(false);
      setMessage(data.message || "Bulk link lookup completed.");
    } catch (error) {
      setMessageError(true);
      setMessage(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setBulkText("");
    setResults([]);
    setSelectedStates([]);
    setMessage("");
    setMessageError(false);
  };

  const failedCount = results.filter((row) => !row.success).length;
  const successCount = results.length - failedCount;

  return (
    <div className="bulk-page">
      <div className="bulk-topbar">
        <Link to="/dashboard" className="bulk-back"><FaArrowLeft /> Back</Link>
        <span><FaLink /> Bulk Link Lookup</span>
        <Link to="/dashboard/ip-link" className="bulk-top-link">IP Link</Link>
      </div>

      <section className="bulk-hero">
        <div>
          <span className="bulk-badge"><FaKey /> Active IP Key Search</span>
          <h1>Bulk Link Lookup</h1>
          <p>Active sheet attach hai. Multiple states select karo, digits backend automatic add karega.</p>
        </div>
        <div className="bulk-count"><strong>{parsedCount}</strong><span>Links Ready</span></div>
      </section>

      <section className="bulk-card">
        <div className="bulk-active-sheet">
          <span className="bulk-active-label"><FaFileExcel /> Active Sheet</span>
          {activeSheet ? (
            <strong>{activeSheet.name}</strong>
          ) : (
            <strong className="muted">{optionsError || "No active sheet"}</strong>
          )}
          <button type="button" className="bulk-refresh" onClick={loadOptions} title="Refresh active sheet">
            <FaSyncAlt /> Refresh
          </button>
        </div>

        <StateMultiSelect
          options={stateOptions}
          selected={selectedStates}
          onAdd={addState}
          onRemove={removeState}
          disabled={!activeSheet}
        />

        <div className="bulk-actions">
          <button type="button" onClick={handleGenerate} disabled={generating || !activeSheet}>
            <FaMagic /> {generating ? "Generating..." : "Generate Links"}
          </button>
          <button type="button" className="secondary" onClick={handleClear}>Clear</button>
        </div>
      </section>

      <section className="bulk-card">
        <label>Generated proxy links</label>
        <textarea
          rows="8"
          value={bulkText}
          onChange={(event) => setBulkText(event.target.value)}
          placeholder={"Generate Links press karo ya manually paste karo\nproxy-host:port:username:password"}
        />
        <div className="bulk-actions">
          <button type="button" onClick={handleSearch} disabled={loading}>
            {loading ? "Checking..." : "Search Bulk Links"}
          </button>
          <button type="button" className="secondary" onClick={() => { setBulkText(""); setResults([]); }}>
            Clear Links
          </button>
        </div>

        {message && <div className={`bulk-message ${messageError ? "" : "success"}`}>{message}</div>}
      </section>

      <section className="bulk-table-card">
        <div className="bulk-table-head">
          <h2><FaClipboardList /> Results</h2>
          <span>
            {results.length} rows
            {results.length > 0 && (
              <>
                {" • "}
                <span className="bulk-pill ok"><FaCheckCircle /> {successCount} valid</span>
                {failedCount > 0 && <span className="bulk-pill bad"><FaExclamationTriangle /> {failedCount} invalid</span>}
              </>
            )}
          </span>
        </div>

        {failedCount > 0 && (
          <div className="bulk-fail-banner" role="alert">
            <FaExclamationTriangle />
            <span>
              <strong>{failedCount} link{failedCount > 1 ? "s" : ""} invalid</strong>{" "}
              — highlighted below with alerts. {successCount} link{successCount === 1 ? "" : "s"} checked successfully.
            </span>
          </div>
        )}

        {results.length ? (
          <div className="bulk-table-wrap">
            <table className="bulk-table">
              <thead><tr>{columns.map(([label]) => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>
                {results.map((row, index) => {
                  const link = row.finalLink || row.input || "";
                  const errorText = row.error || row.message || "";

                  if (row.success) {
                    return (
                      <tr key={`${link}-${index}`}>
                        {columns.map(([label, keys]) => <td key={label}>{getValue(row, keys)}</td>)}
                      </tr>
                    );
                  }

                  return (
                    <tr key={`${link}-${index}`} className="bulk-alert-row">
                      <td colSpan={columns.length}>
                        <div className="bulk-link-alert" role="alert">
                          <FaExclamationTriangle />
                          <div className="bulk-link-alert-body">
                            <span className="bulk-link-alert-link">{link}</span>
                            <span className="bulk-link-alert-msg">
                              This link is wrong{errorText ? " - " + errorText : ""}
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bulk-empty">
            <FaClipboardList />
            <h3>No result yet</h3>
            <p>Run a bulk link search and the results will show here.</p>
          </div>
        )}
      </section>
    </div>
  );
}

export default BulkLinkLookup;