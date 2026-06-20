import { useEffect, useMemo, useState } from "react";
import {
  FaArrowLeft,
  FaColumns,
  FaFileExcel,
  FaGlobe,
  FaPlus,
  FaSave,
  FaSearch,
  FaTimes,
  FaTrash,
} from "react-icons/fa";
import { Link, useParams } from "react-router-dom";
import "./SheetDetail.css";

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

function deriveRowKey(row, index) {
  return String(row._id || row.id || row.rowId || index);
}

function deriveApiId(row, index) {
  return row._id || row.id || row.rowId || index;
}

export default function SheetDetail() {
  const { id } = useParams();
  const loggedInUser = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin =
    loggedInUser.role === "admin" ||
    loggedInUser.role === "ADMIN" ||
    loggedInUser.role === "super_admin";

  const [sheet, setSheet] = useState(null);
  const [rows, setRows] = useState([]);

  const [ipSearch, setIpSearch] = useState("");
  const [rowSearch, setRowSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [ipDetail, setIpDetail] = useState(null);

  const [loading, setLoading] = useState(true);
  const [rowLimit, setRowLimit] = useState(50);

  const [exportLoading, setExportLoading] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const [conflict, setConflict] = useState(null);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const [customFields, setCustomFields] = useState(["Field1", "Field2", "Field3"]);
  const [showColEditor, setShowColEditor] = useState(false);
  const [fieldDraft, setFieldDraft] = useState([]);
  const [savingCols, setSavingCols] = useState(false);
  const [colMessage, setColMessage] = useState("");

  const currentUser = useMemo(() => readCurrentUser(), []);

  const getToken = () =>
    localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  const getValueFromObject = (obj, keys) => {
    if (!obj) return "-";
    const k = Object.keys(obj).find((key) => keys.includes(key.toLowerCase()));
    return k ? obj[k] || "-" : "-";
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const token = getToken();
        const headers = token ? { Authorization: `Bearer ${token}` } : {};

        const [sheetRes, rowsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/sheets/${id}`, { headers }),
          fetch(`${API_BASE_URL}/api/sheets/${id}/rows`, { headers }),
        ]);

        if (!sheetRes.ok || !rowsRes.ok) {
          setSheet(null);
          setRows([]);
          return;
        }

        const sheetData = await sheetRes.json();
        const rowsData = await rowsRes.json();

        const _coerceDefs = (v) => Array.isArray(v) ? v : (typeof v === "string" ? (() => { try { const p = JSON.parse(v); return Array.isArray(p) ? p : null; } catch { return null; } })() : null);
        const loadedSheet = sheetData?.sheet || sheetData;
        setSheet(loadedSheet);
        const loadedDefs =
          loadedSheet &&
          Array.isArray(_coerceDefs(loadedSheet.fieldDefs)) &&
          _coerceDefs(loadedSheet.fieldDefs).length
            ? _coerceDefs(loadedSheet.fieldDefs)
            : ["Field1", "Field2", "Field3"];
        setCustomFields(loadedDefs);

        const realRows =
          rowsData?.rows || rowsData?.data || rowsData?.sheetRows || rowsData || [];
        setRows(Array.isArray(realRows) ? realRows : []);
      } catch {
        setSheet(null);
        setRows([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [id]);

  // Live-update a single row when its status changes in the row-status tab,
  // without reloading the whole page.
  useEffect(() => {
    let channel;
    try {
      channel = new BroadcastChannel("sheet-row-status");
      channel.onmessage = (event) => {
        const data = event?.data || {};
        if (String(data.sheetId) !== String(id)) return;

        setRows((prev) =>
          prev.map((r) => {
            const apiId = r._id || r.id || r.rowId;
            if (String(apiId) !== String(data.rowId)) return r;
            return { ...r, status: data.status };
          })
        );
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
  }, [id]);

  useEffect(() => {
    const lookup = async () => {
      if (!ipSearch.trim()) {
        setIpDetail(null);
        return;
      }

      try {
        const token = getToken();

        const res = await fetch(`${API_BASE_URL}/api/ip/lookup`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ ip: ipSearch.trim() }),
        });

        if (!res.ok) {
          setIpDetail(null);
          return;
        }

        const data = await res.json();
        const detail = data?.data || data?.result || data?.lookup || data;
        setIpDetail(detail);

        const state = getValueFromObject(detail, ["region", "state", "regionname"]);
        if (state && state !== "-") setRowSearch(state);
      } catch {
        setIpDetail(null);
      }
    };

    const timer = setTimeout(lookup, 500);
    return () => clearTimeout(timer);
  }, [ipSearch]);

  const getUiStatus = (status) => {
    const v = String(status || "").toLowerCase();
    if (v === "checked" || v === "complete") return "complete";
    if (v === "reserved") return "reserved";
    return "pending";
  };

  const normalizedRows = useMemo(() => {
    return rows.map((row, index) => {
      const rowData =
        row.data && typeof row.data === "object"
          ? row.data
          : row.rowData && typeof row.rowData === "object"
          ? row.rowData
          : row.values && typeof row.values === "object"
          ? row.values
          : row;

      const rowKey = deriveRowKey(row, index);
      const apiId = deriveApiId(row, index);

      const flat = {};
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
      ]);

      for (const [key, value] of Object.entries(rowData)) {
        if (!skip.has(key)) flat[key] = value;
      }

      const uiStatus = getUiStatus(row.status || rowData.status);

      return {
        __rowKey: rowKey,
        __apiId: apiId,
        ...flat,
        // Backfill the sheet column "Status" (from Excel) using the real DB status
        // so the table matches what was saved in the backend.
        ...(Object.prototype.hasOwnProperty.call(flat, "Status")
          ? { Status: String(row.status || flat.Status || "") }
          : {}),
        Action: uiStatus,
      };
    });
  }, [rows]);

  const columns = useMemo(() => {
    const fixed = new Set(["__rowKey", "__apiId", "Action"]);

    // Names managed via "Manage Columns". These must NOT be auto-derived from
    // row data, otherwise renamed/deleted fields leave stale columns behind.
    const managed = new Set(customFields);
    const isLegacyFieldKey = (key) => /^Field\d+$/i.test(key);

    // Base columns = union of every row's keys, excluding the managed
    // Complete-field names and any legacy Field1/Field2/... placeholders.
    const uploaded = [];
    const seen = new Set();
    for (const row of normalizedRows) {
      for (const key of Object.keys(row)) {
        if (fixed.has(key) || seen.has(key)) continue;
        if (managed.has(key) || isLegacyFieldKey(key)) continue;
        seen.add(key);
        uploaded.push(key);
      }
    }

    // Append the current custom Complete fields in their configured order.
    return ["Action", ...uploaded, ...customFields];
  }, [normalizedRows, customFields]);

  // Counts: Total / Complete / Reserved / Pending (Rejected/Skipped removed)
  const statusCounts = useMemo(() => {
    return normalizedRows.reduce(
      (acc, row) => {
        const s = String(row.Action || "pending").toLowerCase();
        acc.total += 1;
        if (s === "complete") acc.complete += 1;
        else if (s === "reserved") acc.reserved += 1;
        else acc.pending += 1;
        return acc;
      },
      { total: 0, complete: 0, reserved: 0, pending: 0 }
    );
  }, [normalizedRows]);

  const filteredRows = useMemo(() => {
    const searchValue = rowSearch.trim().toLowerCase();
    return normalizedRows.filter((row) => {
      const s = String(row.Action || "").toLowerCase();
      const matchStatus = statusFilter === "all" ? true : s === statusFilter;

      const matchSearch =
        !searchValue ||
        Object.entries(row).some(([key, value]) => {
          if (key === "__rowKey" || key === "__apiId") return false;
          return String(value || "").toLowerCase().includes(searchValue);
        });

      return matchStatus && matchSearch;
    });
  }, [rowSearch, statusFilter, normalizedRows]);

  const visibleRows =
    rowLimit === "all" ? filteredRows : filteredRows.slice(0, Number(rowLimit));

  const handleExportExcel = async () => {
    try {
      setExportLoading(true);
      setExportMessage("");

      const token = getToken();

      const res = await fetch(`${API_BASE_URL}/api/sheets/${id}/export/excel`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok) throw new Error("Excel export failed.");

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sheet-${id}.xlsx`;

      document.body.appendChild(a);
      a.click();
      a.remove();

      URL.revokeObjectURL(url);
      setExportMessage("Excel exported successfully.");
    } catch (error) {
      setExportMessage(error.message || "Export failed.");
    } finally {
      setExportLoading(false);
    }
  };

  // Pending click => claim the row in the backend first. If another user has
  // already taken it, show a popup instead of opening the page.
  const openRowStatusPage = async (row) => {
    const token = getToken();

    if (String(row.Action).toLowerCase() === "pending") {
      try {
        const res = await fetch(
          `${API_BASE_URL}/api/sheets/${id}/rows/${row.__apiId}/claim`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ userLabel: currentUser }),
          }
        );

        const data = await res.json().catch(() => ({}));

        if (res.status === 409 || (data && data.code === "ROW_TAKEN")) {
          setConflict({
            message:
              data.message ||
              "This data is already being used by another user. Please select a different one.",
          });
          return;
        }

        if (!res.ok) {
          setConflict({
            message: data.message || "Unable to open this row. Please try again.",
          });
          return;
        }

        // Reserved successfully — reflect it in the table without a full reload.
        setRows((prev) =>
          prev.map((r) => {
            const apiId = r._id || r.id || r.rowId;
            return String(apiId) === String(row.__apiId)
              ? { ...r, status: "reserved" }
              : r;
          })
        );
      } catch {
        setConflict({ message: "Unable to reach the server. Please try again." });
        return;
      }
    }

    // Clean route (no sidebar/header)
    window.open(`/row-status/${id}/${row.__apiId}`, "_blank");
  };

  const openColEditor = () => {
    setFieldDraft(customFields.length ? [...customFields] : ["Field1"]);
    setColMessage("");
    setShowColEditor(true);
  };

  const updateDraftField = (index, value) => {
    setFieldDraft((prev) => prev.map((f, i) => (i === index ? value : f)));
  };

  const addDraftField = () => {
    setFieldDraft((prev) => [...prev, `Field${prev.length + 1}`]);
  };

  const removeDraftField = (index) => {
    setFieldDraft((prev) => prev.filter((_, i) => i !== index));
  };

  const saveColumns = async () => {
    const cleaned = fieldDraft.map((f) => String(f || "").trim()).filter(Boolean);
    if (cleaned.length === 0) {
      setColMessage("Please add at least one column name.");
      return;
    }
    try {
      setSavingCols(true);
      setColMessage("");
      const token = getToken();
      const res = await fetch(`${API_BASE_URL}/api/sheets/${id}/fields`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ fields: cleaned }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not save columns.");
      const savedDefs = Array.isArray(data.fieldDefs) ? data.fieldDefs : cleaned;
      setCustomFields(savedDefs);
      // Tell any open Row-Status tabs to refresh their column names live.
      try {
        const ch = new BroadcastChannel("sheet-fields-updated");
        ch.postMessage({ sheetId: String(id), fieldDefs: savedDefs });
        ch.close();
      } catch {
        // ignore
      }
      setShowColEditor(false);
    } catch (error) {
      setColMessage(error.message || "Could not save columns.");
    } finally {
      setSavingCols(false);
    }
  };

  const toggleRowSelect = (apiId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const key = String(apiId);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allVisibleSelected =
    visibleRows.length > 0 &&
    visibleRows.every((r) => selectedIds.has(String(r.__apiId)));

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const everySelected =
        visibleRows.length > 0 &&
        visibleRows.every((r) => prev.has(String(r.__apiId)));
      if (everySelected) {
        visibleRows.forEach((r) => next.delete(String(r.__apiId)));
      } else {
        visibleRows.forEach((r) => next.add(String(r.__apiId)));
      }
      return next;
    });
  };

  const applyBulkStatus = async (uiStatus) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const apiStatus = uiStatus === "complete" ? "checked" : uiStatus;
    try {
      setBulkBusy(true);
      const token = getToken();
      const res = await fetch(`${API_BASE_URL}/api/sheets/${id}/rows/bulk-status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ rowIds: ids.map(Number), status: apiStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not update selected rows.");

      setRows((prev) =>
        prev.map((r) => {
          const apiId = String(r._id || r.id || r.rowId);
          return ids.includes(apiId) ? { ...r, status: apiStatus } : r;
        })
      );
      setSelectedIds(new Set());
    } catch (error) {
      setConflict({ message: error.message || "Could not update selected rows." });
    } finally {
      setBulkBusy(false);
    }
  };

  const pillMeta = {
    pending: { label: "Pending", cls: "status-pill pending" },
    reserved: { label: "Reserved", cls: "status-pill skipped" },
    complete: { label: "Complete", cls: "status-pill complete" },
  };

  const sheetName =
    sheet?.name || sheet?.fileName || sheet?.filename || sheet?.title || "Sheet Detail";

  return (
    <div className="sheet-detail-page">
      <div className="sheet-topbar">
        <Link to="/dashboard/sheets" className="sheet-back">
          <FaArrowLeft /> Back
        </Link>

        {isAdmin && (
          <div className="sheet-top-actions">
            <button type="button" className="sheet-cols-btn" onClick={openColEditor}>
              <FaColumns /> Manage Columns
            </button>
            <button type="button" disabled={exportLoading} onClick={handleExportExcel}>
              <FaFileExcel /> {exportLoading ? "Exporting..." : "Export Excel"}
            </button>
          </div>
        )}
      </div>

      {exportMessage && <div className="sheet-export-message">{exportMessage}</div>}

      <header className="sheet-compact-header">
        <div>
          <span className="sheet-badge">Sheet Vault</span>
          <h1>{sheetName}</h1>
          <p>Sheet ID: {id}</p>
        </div>

        <div className="header-ip-search">
          <FaGlobe />
          <input
            type="text"
            placeholder="Search IP..."
            value={ipSearch}
            onChange={(e) => setIpSearch(e.target.value)}
          />
        </div>
      </header>

      {ipSearch && (
        <section className="sheet-mini-result ip-result-six">
          <div><strong>IP:</strong> {getValueFromObject(ipDetail, ["ip", "query"])}</div>
          <div><strong>Country:</strong> {getValueFromObject(ipDetail, ["country", "countrycode", "countryname"])}</div>
          <div><strong>State:</strong> {getValueFromObject(ipDetail, ["region", "state", "regionname"])}</div>
          <div><strong>City:</strong> {getValueFromObject(ipDetail, ["city"])}</div>
          <div><strong>ZIP:</strong> {getValueFromObject(ipDetail, ["postal", "zip", "postalcode"])}</div>
          <div><strong>ISP:</strong> {getValueFromObject(ipDetail, ["isp", "org", "organization"])}</div>
        </section>
      )}

      {/* Updated cards */}
      <section className="status-counts-grid">
        <div className="status-count-card"><span>Total Rows</span><strong>{statusCounts.total}</strong></div>
        <div className="status-count-card complete"><span>Complete</span><strong>{statusCounts.complete}</strong></div>
        <div className="status-count-card skipped"><span>Reserved</span><strong>{statusCounts.reserved}</strong></div>
        <div className="status-count-card pending"><span>Pending</span><strong>{statusCounts.pending}</strong></div>
      </section>

      <section className="sheet-controls">
        {/* Pending only by default (requirement) */}
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="reserved">Reserved</option>
          <option value="complete">Complete</option>
        </select>

        <div className="sheet-search">
          <FaSearch />
          <input
            type="text"
            placeholder="Search rows..."
            value={rowSearch}
            onChange={(e) => setRowSearch(e.target.value)}
          />
        </div>
      </section>

      {selectedIds.size > 0 && (
        <div className="bulk-action-bar">
          <span className="bulk-count">{selectedIds.size} selected</span>
          <div className="bulk-actions">
            <button
              type="button"
              className="bulk-btn reserved"
              onClick={() => applyBulkStatus("reserved")}
              disabled={bulkBusy}
            >
              Mark Reserved
            </button>
            <button
              type="button"
              className="bulk-btn pending"
              onClick={() => applyBulkStatus("pending")}
              disabled={bulkBusy}
            >
              Mark Pending
            </button>
            <button
              type="button"
              className="bulk-clear"
              onClick={() => setSelectedIds(new Set())}
              disabled={bulkBusy}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <section className="sheet-table-card">
        <div className="table-wrap">
          <table className="sheet-table">
            <thead>
              <tr>
                <th className="sel-col">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
                {columns.map((col) => <th key={col}>{col}</th>)}
              </tr>
            </thead>

            <tbody>
              {!loading &&
                visibleRows.map((row) => {
                  const meta = pillMeta[row.Action] || pillMeta.pending;
                  return (
                    <tr key={row.__rowKey}>
                      <td className="sel-col">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(String(row.__apiId))}
                          onChange={() => toggleRowSelect(row.__apiId)}
                        />
                      </td>
                      {columns.map((col) => (
                        <td key={col}>
                          {col === "Action" ? (
                            <button
                              type="button"
                              className={meta.cls}
                              onClick={() => openRowStatusPage(row)}
                            >
                              {meta.label}
                            </button>
                          ) : (
                            row[col] || ""
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}

              {!loading && visibleRows.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1}>No rows found.</td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan={columns.length + 1}>Loading rows...</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="sheet-bottom-bar">
          <p className="sheet-count">
            {loading ? "Loading..." : `Showing ${visibleRows.length} of ${filteredRows.length} rows`}
          </p>

          <select
            className="rows-limit-select"
            value={rowLimit}
            onChange={(e) =>
              setRowLimit(e.target.value === "all" ? "all" : Number(e.target.value))
            }
          >
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
            <option value={500}>500 rows</option>
            <option value={1000}>1000 rows</option>
            <option value={2000}>2000 rows</option>
            <option value={5000}>5000 rows</option>
            <option value="all">All rows</option>
          </select>
        </div>
      </section>

      {conflict && (
        <div className="row-conflict-overlay">
          <div className="row-conflict-modal">
            <h3>Row unavailable</h3>
            <p>{conflict.message}</p>
            <button
              type="button"
              className="row-conflict-ok"
              onClick={() => window.location.reload()}
            >
              OK
            </button>
          </div>
        </div>
      )}

      {showColEditor && (
        <div className="row-conflict-overlay">
          <div className="col-editor-modal">
            <div className="col-editor-head">
              <h3>Manage Columns</h3>
              <button
                type="button"
                className="col-editor-close"
                onClick={() => setShowColEditor(false)}
              >
                <FaTimes />
              </button>
            </div>
            <p className="col-editor-hint">
              These columns are filled when a row is marked Complete. Add as many
              as you need and rename them.
            </p>
            {colMessage && <div className="col-editor-msg">{colMessage}</div>}
            <div className="col-editor-list">
              {fieldDraft.map((field, index) => (
                <div className="col-editor-row" key={index}>
                  <input
                    value={field}
                    placeholder={`Column ${index + 1}`}
                    onChange={(e) => updateDraftField(index, e.target.value)}
                  />
                  <button
                    type="button"
                    className="col-editor-del"
                    onClick={() => removeDraftField(index)}
                  >
                    <FaTrash />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="col-editor-add"
              onClick={addDraftField}
            >
              <FaPlus /> Add Column
            </button>
            <div className="col-editor-actions">
              <button
                type="button"
                className="col-editor-cancel"
                onClick={() => setShowColEditor(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="col-editor-save"
                onClick={saveColumns}
                disabled={savingCols}
              >
                <FaSave /> {savingCols ? "Saving..." : "Save Columns"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
