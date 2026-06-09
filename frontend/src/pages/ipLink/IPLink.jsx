import { useEffect, useMemo, useRef, useState } from "react";
import {
  FaUpload,
  FaTrash,
  FaCheckCircle,
  FaCopy,
  FaLink,
  FaSyncAlt,
  FaFileExcel,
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
            filtered.map((item) => (
              <button
                type="button"
                key={item}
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

function IPLink() {
  const token = localStorage.getItem("token") || localStorage.getItem("authToken");
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = user.role === "admin" || user.role === "ADMIN";

  const [sheets, setSheets] = useState([]);
  const [activeSheet, setActiveSheet] = useState(null);
  const [file, setFile] = useState(null);

  const [states, setStates] = useState([]);
  const [digitsList, setDigitsList] = useState([]);
  const [selectedState, setSelectedState] = useState("");
  const [selectedDigits, setSelectedDigits] = useState("");

  const [finalLink, setFinalLink] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);

  const generatedKeyRef = useRef("");

  const headers = useMemo(
    () => ({
      Authorization: `Bearer ${token}`,
    }),
    [token]
  );

  const resetSelection = () => {
    setSelectedState("");
    setSelectedDigits("");
    setFinalLink("");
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

  const handleDelete = async (sheetId) => {
    if (!window.confirm("Delete this sheet?")) return;

    const response = await fetch(`${API_BASE_URL}/api/ip-links/sheets/${sheetId}`, {
      method: "DELETE",
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      setError(data.message || "Unable to delete sheet.");
      return;
    }

    setMessage("Sheet deleted.");
    resetSelection();
    await loadSheets();
    await loadOptions();
  };

  const generateLink = async (state, digits) => {
    const key = `${state}__${digits}`;
    if (!state || !digits || generating || generatedKeyRef.current === key) return;

    generatedKeyRef.current = key;
    setGenerating(true);
    setError("");
    setMessage("");
    setFinalLink("");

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

  return (
    <div className="ip-link-page">
      <div className="ip-link-header">
        <div>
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
                    onClick={() => handleDelete(sheet.id)}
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

        <div className="ip-link-generate-row">
          <ComboBox
            label="State"
            placeholder="Search/select state..."
            value={selectedState}
            options={states}
            onChange={(value) => {
              setSelectedState(value);
              setFinalLink("");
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
              generatedKeyRef.current = "";
            }}
          />

          <div className="ip-link-inline-result">
            <label>Generated Link</label>
            <div>
              <input
                value={generating ? "Generating..." : finalLink}
                placeholder="Generated link..."
                readOnly
              />
              <button type="button" onClick={handleCopy} disabled={!finalLink}>
                <FaCopy />
                Copy
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default IPLink;
