import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import "./RowStatus.css";
import useGlobalReload from "../../hooks/useGlobalReload";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function readCurrentUser() {
  const raw = localStorage.getItem("user") || localStorage.getItem("currentUser") || "";
  if (raw) {
    try {
      const p = JSON.parse(raw);
      return p?.name || p?.username || p?.email || p?.fullName || "Unknown";
    } catch (error) {
      console.error(error);
    }
  }
  return "Unknown";
}

function coerceFieldDefs(value) {
  let v = value;
  for (let i = 0; i < 3 && typeof v === "string"; i++) {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  return Array.isArray(v) ? v : null;
}

export default function RowStatus() {
  useGlobalReload();

  const { sheetId, rowId } = useParams();
  const currentUser = useMemo(() => readCurrentUser(), []);

  const [loading, setLoading] = useState(true);
  const [row, setRow] = useState(null);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState(false);

  const [activeStatus, setActiveStatus] = useState("pending");

  const [fieldDefs, setFieldDefs] = useState(["Field1", "Field2", "Field3"]);
  const [fieldValues, setFieldValues] = useState({});
  const [rowDataObj, setRowDataObj] = useState({});

  const getToken = () =>
    localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  const loadRow = async () => {
    try {
      setLoading(true);
      setMessage("");
      setMessageError(false);

      const token = getToken();
      const res = await fetch(`${API_BASE_URL}/api/sheets/${sheetId}/rows/${rowId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Unable to load row.");

      const r = data?.row || data?.data || data;
      setRow(r);

      // Field names come straight from the same call (most reliable source).
      const rowDefs = coerceFieldDefs(data?.fieldDefs);
      if (rowDefs && rowDefs.length) setFieldDefs(rowDefs);

      const status = String(r?.status || "").toLowerCase();
      if (status === "checked") setActiveStatus("complete");
      else if (status === "reserved") setActiveStatus("reserved");
      else setActiveStatus("pending");

      // store rowData so we can prefill the dynamic fields once defs load
      const rowData = r?.data || r?.rowData || r?.values || r || {};
      setRowDataObj(rowData);
    } catch (err) {
      setMessageError(true);
      setMessage(err.message || "Error");
      setRow(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetId, rowId]);

  // Load the sheet's custom column names (set by admins on the sheet page).
  useEffect(() => {
    const loadSheetFields = async () => {
      try {
        const token = getToken();
        const res = await fetch(`${API_BASE_URL}/api/sheets/${sheetId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json().catch(() => ({}));
        const sd = data?.sheet || data || {};
        const _coerce = (v) => Array.isArray(v) ? v : (typeof v === "string" ? (() => { try { const p = JSON.parse(v); return Array.isArray(p) ? p : null; } catch { return null; } })() : null);
        const _defs = _coerce(sd.fieldDefs);
        if (_defs && _defs.length) {
          setFieldDefs(_defs);
        }
      } catch {
        // keep defaults
      }
    };
    loadSheetFields();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetId]);

  // Live-refresh column names if an admin renames them in another tab.
  useEffect(() => {
    let channel;
    try {
      channel = new BroadcastChannel("sheet-fields-updated");
      channel.onmessage = (event) => {
        const data = event?.data || {};
        if (String(data.sheetId) !== String(sheetId)) return;
        if (Array.isArray(data.fieldDefs) && data.fieldDefs.length) {
          setFieldDefs(data.fieldDefs);
        }
      };
    } catch {
      // BroadcastChannel not supported; ignore.
    }
    return () => {
      try {
        if (channel) channel.close();
      } catch {
        // ignore
      }
    };
  }, [sheetId]);

  // Prefill the dynamic field inputs from the saved row data.
  useEffect(() => {
    setFieldValues((prev) => {
      const next = {};
      for (const name of fieldDefs) {
        if (prev[name] !== undefined && prev[name] !== "") {
          next[name] = prev[name];
        } else {
          const lower = typeof name === "string" ? name.toLowerCase() : name;
          next[name] = rowDataObj[name] ?? rowDataObj[lower] ?? "";
        }
      }
      return next;
    });
  }, [fieldDefs, rowDataObj]);

  const updateStatus = async (next) => {
    try {
      setMessage("");
      setMessageError(false);

      const token = getToken();
      const now = new Date().toLocaleString();

      let apiStatus = "pending";
      if (next === "reserved") apiStatus = "reserved";
      if (next === "complete") apiStatus = "checked";

      // For complete: first field required + send all custom fields
      const firstField = fieldDefs[0];

      if (
        next === "complete" &&
        firstField &&
        !String(fieldValues[firstField] || "").trim()
      ) {
        setMessageError(true);
        setMessage(`Please fill in the “${firstField}” field. It is required before this row can be marked as complete.`);
        return;
      }

      const rowDataPayload =
        next === "complete"
          ? {
              ...fieldValues,
              // Also backfill sheet column if it exists
              Status: apiStatus,
              Date: now,
              "User ID": currentUser,
            }
          : {
              Status: apiStatus,
              Date: now,
              "User ID": currentUser,
            };

      const res = await fetch(`${API_BASE_URL}/api/sheets/${sheetId}/rows/${rowId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          status: apiStatus,
          rowData: rowDataPayload,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Status update failed.");

      setActiveStatus(next);
      setMessageError(false);
      setMessage("Status updated.");

      // Tell the sheet tab to update this row instantly WITHOUT reloading.
      try {
        const channel = new BroadcastChannel("sheet-row-status");
        channel.postMessage({
          sheetId: String(sheetId),
          rowId: String(rowId),
          status: apiStatus,
        });
        channel.close();
      } catch {
        // ignore
      }

      // Just close this tab; the sheet page already updated in the background.
      window.close();
      return;
    } catch (err) {
      setMessageError(true);
      setMessage(err.message || "Error updating status.");
    }
  };

  const rowData = row?.data || row?.rowData || row?.values || row || {};
  const displayEntries = Object.entries(rowData).filter(([k]) => {
    const skip = new Set([
      "_id",
      "id",
      "rowId",
      "sheetId",
      "status",
      "createdAt",
      "updatedAt",
      "data",
      "rowData",
      "values",
      // hide duplicate status keys coming from sheet columns
      "Status",
      "status",
    ]);
    return !skip.has(k);
  });

  return (
    <div className="rowstatus-page">
      <div className="rowstatus-top">
        <button className="rowstatus-back" onClick={() => window.close()}>
          ← Close Tab
        </button>
        <div className="rowstatus-meta">
          <strong>Sheet #{sheetId}</strong>
          <span>Row ID: {rowId}</span>
        </div>
      </div>

      {message && (
        <div className={`rowstatus-message ${messageError ? "error" : "success"}`}>
          {message}
        </div>
      )}

      <div className="rowstatus-card">
        <div className="rowstatus-select">
          <label>Status</label>
          <select
            value={activeStatus}
            onChange={(e) => {
              const v = e.target.value;
              setActiveStatus(v);
              updateStatus(v);
            }}
            disabled={loading}
          >
            <option value="pending">Pending</option>
            <option value="reserved">Reserved</option>
            <option value="complete">Complete</option>
          </select>
        </div>

        <div className="rowstatus-actions">
          <button
            className={`rs-btn ${activeStatus === "pending" ? "active" : ""}`}
            onClick={() => updateStatus("pending")}
            disabled={loading}
          >
            Pending
          </button>

          <button
            className={`rs-btn ${activeStatus === "reserved" ? "active" : ""}`}
            onClick={() => updateStatus("reserved")}
            disabled={loading}
          >
            Reserved
          </button>

          <button
            className={`rs-btn ${activeStatus === "complete" ? "active" : ""}`}
            onClick={() => updateStatus("complete")}
            disabled={loading}
          >
            Complete
          </button>
        </div>

        {/* Complete Fields (dynamic; first field required only on Complete) */}
        <div className="rowstatus-fields">
          {fieldDefs.map((name, index) => (
            <div className="rs-field" key={`${name}-${index}`}>
              <label>
                {name}
                {index === 0 ? " (Required for Complete)" : ""}
              </label>
              <input
                value={fieldValues[name] ?? ""}
                onChange={(e) =>
                  setFieldValues((prev) => ({ ...prev, [name]: e.target.value }))
                }
              />
            </div>
          ))}
        </div>

        <h2 className="rowstatus-title">Row Details</h2>

        {loading ? (
          <div className="rowstatus-loading">Loading...</div>
        ) : row ? (
          <div className="rowstatus-grid">
            <div className="rowstatus-item">
              <span>Status</span>
              <strong>{String(row?.status || "pending")}</strong>
            </div>
            <div className="rowstatus-item">
              <span>Date</span>
              <strong>{rowData?.Date || rowData?.date || "-"}</strong>
            </div>
            <div className="rowstatus-item">
              <span>User ID</span>
              <strong>{rowData?.["User ID"] || rowData?.userId || "-"}</strong>
            </div>

            {displayEntries.map(([k, v]) => (
              <div key={k} className="rowstatus-item">
                <span>{k}</span>
                <strong>{String(v ?? "-")}</strong>
              </div>
            ))}
          </div>
        ) : (
          <div className="rowstatus-loading">Row not found.</div>
        )}
      </div>
    </div>
  );
}
