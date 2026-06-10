import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaArrowLeft, FaFileExcel, FaGlobe, FaSearch } from "react-icons/fa";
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

function SheetDetail() {
  const { id } = useParams();
  const loggedInUser = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = loggedInUser.role === "admin" || loggedInUser.role === "ADMIN";

  const [sheet, setSheet] = useState(null);
  const [rows, setRows] = useState([]);
  const [ipSearch, setIpSearch] = useState("");
  const [rowSearch, setRowSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [ipDetail, setIpDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rowLimit, setRowLimit] = useState(50);
  const [rowActions, setRowActions] = useState({});
  const [savingRowKey, setSavingRowKey] = useState(null);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportMessage, setExportMessage] = useState("");

  const [popup, setPopup] = useState(null);
  const [completeFields, setCompleteFields] = useState({ f1: "", f2: "", f3: "" });
  const [showCompleteForm, setShowCompleteForm] = useState(false);
  const [rowExtras, setRowExtras] = useState({});
  const [fieldError, setFieldError] = useState("");

  const currentUser = useMemo(() => readCurrentUser(), []);
  const popupRef = useRef(null);

  const getToken = () =>
    localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  const getValueFromObject = (obj, keys) => {
    if (!obj) return "-";
    const k = Object.keys(obj).find((key) => keys.includes(key.toLowerCase()));
    return k ? obj[k] || "-" : "-";
  };

  const closePopup = useCallback(() => {
    setPopup(null);
    setShowCompleteForm(false);
    setCompleteFields({ f1: "", f2: "", f3: "" });
    setFieldError("");
  }, []);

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

        setSheet(sheetData?.sheet || sheetData);
        const realRows = rowsData?.rows || rowsData?.data || rowsData?.sheetRows || rowsData || [];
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

  useEffect(() => {
    const handler = (event) => {
      if (popupRef.current && !popupRef.current.contains(event.target)) {
        closePopup();
      }
    };

    if (popup) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [popup, closePopup]);

  const getUiAction = (status) => {
    const value = String(status || "").toLowerCase();
    if (value === "checked" || value === "complete") return "complete";
    if (value === "skipped") return "skipped";
    if (value === "invalid" || value === "rejected" || value === "unchecked") return "rejected";
    return "pending";
  };

  const getApiStatus = (action) => {
    if (action === "complete") return "checked";
    if (action === "rejected") return "invalid";
    if (action === "skipped") return "skipped";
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

      const extras = rowExtras[rowKey] || {
        field1: rowData.Field1 || rowData.field1 || "",
        field2: rowData.Field2 || rowData.field2 || "",
        field3: rowData.Field3 || rowData.field3 || "",
        date: rowData.Date || rowData.date || "",
        userId: rowData["User ID"] || rowData.userId || row.checker?.name || row.checker?.email || "",
      };

      const action = Object.prototype.hasOwnProperty.call(rowActions, rowKey)
        ? rowActions[rowKey]
        : getUiAction(row.status || rowData.status);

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
        "Field1",
        "Field2",
        "Field3",
        "Date",
        "User ID",
        "field1",
        "field2",
        "field3",
        "date",
        "userId",
      ]);

      for (const [key, value] of Object.entries(rowData)) {
        if (!skip.has(key)) flat[key] = value;
      }

      return {
        __rowKey: rowKey,
        __apiId: apiId,
        ...flat,
        Field1: extras.field1 || "",
        Field2: extras.field2 || "",
        Field3: extras.field3 || "",
        Date: extras.date || "",
        "User ID": extras.userId || "",
        Action: action,
      };
    });
  }, [rows, rowActions, rowExtras]);

  const columns = useMemo(() => {
    if (normalizedRows.length === 0) {
      return ["Action", "Field1", "Field2", "Field3", "Date", "User ID"];
    }

    const fixed = new Set(["__rowKey", "__apiId", "Action", "Date", "User ID", "Field1", "Field2", "Field3"]);
    const uploaded = Object.keys(normalizedRows[0]).filter((key) => !fixed.has(key));

    return ["Action", ...uploaded, "Field1", "Field2", "Field3", "Date", "User ID"];
  }, [normalizedRows]);

  const statusCounts = useMemo(() => {
    return normalizedRows.reduce(
      (count, row) => {
        const action = String(row.Action || "pending").toLowerCase();
        count.total += 1;

        if (action === "complete") count.complete += 1;
        else if (action === "rejected") count.rejected += 1;
        else if (action === "skipped") count.skipped += 1;
        else count.pending += 1;

        return count;
      },
      { total: 0, complete: 0, rejected: 0, skipped: 0, pending: 0 }
    );
  }, [normalizedRows]);

  const filteredRows = useMemo(() => {
    const searchValue = rowSearch.trim().toLowerCase();

    return normalizedRows.filter((row) => {
      const actionValue = String(row.Action || "").toLowerCase();
      const matchStatus = statusFilter ? actionValue === statusFilter : true;
      const matchSearch =
        !searchValue ||
        Object.entries(row).some(([key, value]) => {
          return key !== "__rowKey" && String(value || "").toLowerCase().includes(searchValue);
        });

      return matchStatus && matchSearch;
    });
  }, [rowSearch, statusFilter, normalizedRows]);

  const visibleRows =
    rowLimit === "all" ? filteredRows : filteredRows.slice(0, Number(rowLimit));

  const updateAction = async (rowKey, value, apiId) => {
    const prev = rowActions[rowKey];
    const now = new Date().toLocaleString();

    setRowActions((old) => ({ ...old, [rowKey]: value }));
    setRowExtras((old) => ({
      ...old,
      [rowKey]: {
        ...old[rowKey],
        date: now,
        userId: currentUser,
      },
    }));

    closePopup();

    try {
      setSavingRowKey(rowKey);
      const token = getToken();

      const res = await fetch(`${API_BASE_URL}/api/sheets/${id}/rows/${apiId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          status: getApiStatus(value),
          rowData: {
            Date: now,
            "User ID": currentUser,
          },
        }),
      });

      if (!res.ok) {
        setRowActions((old) => ({ ...old, [rowKey]: prev ?? "pending" }));
      }
    } catch {
      setRowActions((old) => ({ ...old, [rowKey]: prev ?? "pending" }));
    } finally {
      setSavingRowKey(null);
    }
  };

  const submitComplete = async () => {
    if (!popup) return;

    if (!completeFields.f1.trim()) {
      setFieldError("Field 1 is required.");
      return;
    }

    const { rowKey, apiId } = popup;
    const prev = rowActions[rowKey];
    const now = new Date().toLocaleString();

    setFieldError("");
    setRowActions((old) => ({ ...old, [rowKey]: "complete" }));
    setRowExtras((old) => ({
      ...old,
      [rowKey]: {
        field1: completeFields.f1,
        field2: completeFields.f2,
        field3: completeFields.f3,
        date: now,
        userId: currentUser,
      },
    }));

    closePopup();

    try {
      setSavingRowKey(rowKey);
      const token = getToken();

      const res = await fetch(`${API_BASE_URL}/api/sheets/${id}/rows/${apiId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          status: "checked",
          rowData: {
            Field1: completeFields.f1,
            Field2: completeFields.f2,
            Field3: completeFields.f3,
            Date: now,
            "User ID": currentUser,
          },
        }),
      });

      if (!res.ok) {
        setRowActions((old) => ({ ...old, [rowKey]: prev ?? "pending" }));
      }
    } catch {
      setRowActions((old) => ({ ...old, [rowKey]: prev ?? "pending" }));
    } finally {
      setSavingRowKey(null);
    }
  };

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

  const openStatusPopup = (row) => {
    setShowCompleteForm(false);
    setCompleteFields({
      f1: row.Field1 || "",
      f2: row.Field2 || "",
      f3: row.Field3 || "",
    });
    setFieldError("");
    setPopup({ rowKey: row.__rowKey, apiId: row.__apiId, rowData: row });
  };

  const pillMeta = {
    pending: { label: "Pending", cls: "status-pill pending" },
    rejected: { label: "Rejected", cls: "status-pill rejected" },
    skipped: { label: "Skipped", cls: "status-pill skipped" },
    complete: { label: "Complete", cls: "status-pill complete" },
  };

  const sheetName =
    sheet?.name || sheet?.fileName || sheet?.filename || sheet?.title || "Sheet Detail";

  const detailCols = columns.filter((col) => col !== "Action");

  return (
    <div className="sheet-detail-page">
      <div className="sheet-topbar">
        <Link to="/dashboard" className="sheet-back">
          <FaArrowLeft /> Back
        </Link>

        {isAdmin && (
          <div className="sheet-top-actions">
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
            onChange={(event) => setIpSearch(event.target.value)}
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

      <section className="status-counts-grid">
        <div className="status-count-card"><span>Total Rows</span><strong>{statusCounts.total}</strong></div>
        <div className="status-count-card complete"><span>Complete</span><strong>{statusCounts.complete}</strong></div>
        <div className="status-count-card rejected"><span>Rejected</span><strong>{statusCounts.rejected}</strong></div>
        <div className="status-count-card skipped"><span>Skipped</span><strong>{statusCounts.skipped}</strong></div>
        <div className="status-count-card pending"><span>Pending</span><strong>{statusCounts.pending}</strong></div>
      </section>

      <section className="sheet-controls">
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">All Status</option>
          <option value="complete">Complete</option>
          <option value="rejected">Rejected</option>
          <option value="skipped">Skipped</option>
          <option value="pending">Pending</option>
        </select>

        <div className="sheet-search">
          <FaSearch />
          <input
            type="text"
            placeholder="Search rows..."
            value={rowSearch}
            onChange={(event) => setRowSearch(event.target.value)}
          />
        </div>
      </section>

      <section className="sheet-table-card">
        <div className="table-wrap">
          <table className="sheet-table">
            <thead>
              <tr>
                {columns.map((col) => <th key={col}>{col}</th>)}
              </tr>
            </thead>

            <tbody>
              {!loading &&
                visibleRows.map((row) => {
                  const meta = pillMeta[row.Action] || pillMeta.pending;

                  return (
                    <tr key={row.__rowKey}>
                      {columns.map((col) => (
                        <td key={col}>
                          {col === "Action" ? (
                            <button
                              type="button"
                              className={meta.cls}
                              disabled={savingRowKey === row.__rowKey}
                              onClick={() => openStatusPopup(row)}
                            >
                              {savingRowKey === row.__rowKey ? "..." : meta.label}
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
                  <td colSpan={columns.length}>No rows found.</td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan={columns.length}>Loading rows...</td>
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
            onChange={(event) =>
              setRowLimit(event.target.value === "all" ? "all" : Number(event.target.value))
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

      {popup && (
        <>
          <div className="popup-backdrop" onClick={closePopup} />

          <div className="status-popup-modal" ref={popupRef}>
            <div className="spm-header">
              <span>Change Status</span>
              <button type="button" className="spm-close" onClick={closePopup}>✕</button>
            </div>

            <div className="spm-status-row">
              <button
                type="button"
                className="status-pill pending"
                onClick={() => updateAction(popup.rowKey, "pending", popup.apiId)}
              >
                Pending
              </button>

              <button
                type="button"
                className="status-pill rejected"
                onClick={() => updateAction(popup.rowKey, "rejected", popup.apiId)}
              >
                Reject
              </button>

              <button
                type="button"
                className="status-pill skipped"
                onClick={() => updateAction(popup.rowKey, "skipped", popup.apiId)}
              >
                Skipped
              </button>

              <button
                type="button"
                className="status-pill complete"
                onClick={() => {
                  setShowCompleteForm(true);
                  setFieldError("");
                }}
              >
                Complete
              </button>
            </div>

            {showCompleteForm && (
              <div className="spm-complete-form">
                <div className="spm-field-wrap">
                  <input
                    type="text"
                    placeholder="Field 1"
                    value={completeFields.f1}
                    onChange={(event) => {
                      setCompleteFields((old) => ({ ...old, f1: event.target.value }));
                      setFieldError("");
                    }}
                    className={fieldError ? "spm-input-error" : ""}
                  />
                  <span className="spm-required-badge">Required</span>
                </div>

                {fieldError && <p className="spm-field-error">{fieldError}</p>}

                <input
                  type="text"
                  placeholder="Field 2 (optional)"
                  value={completeFields.f2}
                  onChange={(event) =>
                    setCompleteFields((old) => ({ ...old, f2: event.target.value }))
                  }
                />

                <input
                  type="text"
                  placeholder="Field 3 (optional)"
                  value={completeFields.f3}
                  onChange={(event) =>
                    setCompleteFields((old) => ({ ...old, f3: event.target.value }))
                  }
                />

                <button type="button" className="spm-submit" onClick={submitComplete}>
                  Submit & Mark Complete
                </button>
              </div>
            )}

            <div className="spm-divider" />

            <p className="spm-detail-title">Row Details</p>

            <div className="spm-detail-grid">
              {detailCols.map((col) => (
                <div key={col} className="spm-detail-item">
                  <span>{col}</span>
                  <strong>{popup.rowData?.[col] || "-"}</strong>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default SheetDetail;