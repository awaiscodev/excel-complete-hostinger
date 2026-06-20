import { useEffect, useState } from "react";
import {
  FaArrowLeft,
  FaExclamationTriangle,
  FaFileExcel,
  FaSearch,
  FaTable,
  FaTrash,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import "./SheetsList.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function SheetsList() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = user.role === "admin" || user.role === "super_admin";

  const [sheets, setSheets] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [exportLoading, setExportLoading] = useState("");
  const [deleteLoading, setDeleteLoading] = useState("");
  const [message, setMessage] = useState("");
  const [deleteModal, setDeleteModal] = useState(null);

  const getToken = () =>
    localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  useEffect(() => {
    const fetchSheets = async () => {
      try {
        const token = getToken();
        const response = await fetch(`${API_BASE_URL}/api/sheets`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        if (!response.ok) {
          setSheets([]);
          return;
        }

        const data = await response.json();
        const realSheets = data?.sheets || data?.data || data || [];
        setSheets(Array.isArray(realSheets) ? realSheets : []);
      } catch {
        setSheets([]);
      } finally {
        setLoading(false);
      }
    };

    fetchSheets();
  }, []);

  const handleExportExcel = async (sheetId) => {
    if (!isAdmin) return;

    try {
      setMessage("");
      setExportLoading(sheetId);

      const token = getToken();
      const response = await fetch(
        `${API_BASE_URL}/api/sheets/${sheetId}/export/excel`,
        {
          method: "GET",
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      if (!response.ok) throw new Error("Excel export failed.");

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const downloadLink = document.createElement("a");

      downloadLink.href = downloadUrl;
      downloadLink.download = `sheet-${sheetId}.xlsx`;

      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();

      window.URL.revokeObjectURL(downloadUrl);
      setMessage("Excel downloaded successfully.");
    } catch (error) {
      setMessage(error.message || "Export failed.");
    } finally {
      setExportLoading("");
    }
  };

  const handleDelete = async () => {
    if (!isAdmin || !deleteModal) return;

    try {
      setMessage("");
      setDeleteLoading(deleteModal.id);

      const token = getToken();
      const response = await fetch(`${API_BASE_URL}/api/sheets/${deleteModal.id}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!response.ok) throw new Error("Failed to delete sheet");

      setSheets((prev) => prev.filter((sheet) => sheet.id !== deleteModal.id));
      setMessage("Sheet deleted successfully.");
      setDeleteModal(null);
    } catch (error) {
      setMessage(error.message || "Deletion failed.");
    } finally {
      setDeleteLoading("");
    }
  };

  const filteredSheets = sheets.filter((sheet) => {
    const sheetName = sheet.name || sheet.fileName || sheet.filename || "Untitled Sheet";
    return sheetName.toLowerCase().includes(search.toLowerCase());
  });

  const getSheetName = (sheet) =>
    sheet?.name || sheet?.fileName || sheet?.filename || "Untitled Sheet";

  const getNumber = (...values) => {
    const found = values.find(
      (value) => value !== undefined && value !== null && value !== ""
    );
    if (found === undefined) return 0;
    const numberValue = Number(found);
    return Number.isNaN(numberValue) ? 0 : numberValue;
  };

  const getRowStats = (sheet) => {
    const total = getNumber(sheet.totalRows, sheet.rowCount, sheet._count?.rows);
    const complete = getNumber(sheet.checked, sheet.complete, sheet.completed);
    const pending = getNumber(sheet.pending);
    return { total, complete, pending };
  };

  return (
    <div className="sheets-list-page">
      <div className="sheets-list-topbar">
        <div className="sheets-top-left">
          <Link to="/dashboard" className="sheets-back">
            <FaArrowLeft /> Back
          </Link>
        </div>

        {isAdmin && (
          <div className="sheets-top-admin-links">
            <Link to="/dashboard/upload" className="sheets-top-link">
              Upload
            </Link>
            <Link to="/dashboard/users" className="sheets-top-link">
              Users
            </Link>
            <Link to="/dashboard/access" className="sheets-top-link">
              Access
            </Link>
          </div>
        )}
      </div>

      <header className="sheets-list-header">
        <div>
          <span className="sheets-badge">Sheet Vault</span>
          <h1>Sheets</h1>
          <p>
            {isAdmin
              ? "Open uploaded sheets or download Excel files."
              : "Sheets shared with you by the admin are displayed here."}
          </p>
        </div>

        <div className="sheets-search">
          <FaSearch />
          <input
            type="text"
            placeholder="Search sheets..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </header>

      {message && isAdmin && <div className="sheets-export-message">{message}</div>}

      <section className="sheets-list-card">
        <div className="sheets-table-wrap">
          <table className="sheets-table">
            <thead>
              <tr>
                <th>Sheet Name</th>
                <th>Complete</th>
                <th>Pending</th>
                <th>Total</th>
                <th>Uploaded At</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredSheets.map((sheet) => {
                const stats = getRowStats(sheet);

                return (
                  <tr key={sheet.id}>
                    <td>
                      <Link to={`/dashboard/sheets/${sheet.id}`} className="sheet-name-link">
                        <FaFileExcel />
                        <span className="sheet-name-text">{getSheetName(sheet)}</span>
                      </Link>
                    </td>

                    <td className="sheet-count-cell">{stats.complete}</td>
                    <td className="sheet-count-cell">{stats.pending}</td>
                    <td className="sheet-count-cell">{stats.total}</td>

                    <td>{sheet.createdAt ? new Date(sheet.createdAt).toLocaleDateString() : "-"}</td>

                    <td>
                      <div className="sheet-action-buttons">
                        <Link to={`/dashboard/sheets/${sheet.id}`} className="sheet-view-btn">
                          <FaTable /> View Data
                        </Link>

                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              className="sheet-export-btn excel"
                              disabled={exportLoading === sheet.id}
                              onClick={() => handleExportExcel(sheet.id)}
                            >
                              <FaFileExcel />
                              {exportLoading === sheet.id ? "Loading..." : "Excel"}
                            </button>

                            <button
                              type="button"
                              className="sheet-export-btn delete"
                              disabled={deleteLoading === sheet.id}
                              onClick={() => {
                                setDeleteModal(sheet);
                                setMessage("");
                              }}
                            >
                              <FaTrash />
                              {deleteLoading === sheet.id ? "Deleting..." : "Delete"}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {!loading && filteredSheets.length === 0 && (
                <tr>
                  <td colSpan="6" className="empty-sheets">
                    No sheets found.
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan="6" className="empty-sheets">
                    Loading sheets...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {deleteModal && (
        <div className="premium-modal-backdrop">
          <div className="premium-delete-modal">
            <div className="premium-delete-icon">
              <FaExclamationTriangle />
            </div>

            <h2>Delete Sheet?</h2>
            <p>
              You are about to permanently delete <strong>{getSheetName(deleteModal)}</strong>.
            </p>

            <div className="premium-delete-actions">
              <button
                type="button"
                className="premium-cancel-btn"
                onClick={() => setDeleteModal(null)}
                disabled={Boolean(deleteLoading)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="premium-confirm-btn"
                onClick={handleDelete}
                disabled={Boolean(deleteLoading)}
              >
                {deleteLoading ? "Deleting..." : "Delete Sheet"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SheetsList;