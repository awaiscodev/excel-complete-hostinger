import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaClipboardList,
  FaFileExcel,
  FaFileExport,
  FaSearchLocation,
  FaTasks,
  FaUpload,
  FaUsersCog,
} from "react-icons/fa";
import "./Dashboard.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function Dashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const token = localStorage.getItem("token") || localStorage.getItem("authToken") || "";
  const isAdmin = user.role === "admin";

  const [stats, setStats] = useState({
    totalSheets: 0,
    checkedRows: 0,
    uncheckedRows: 0,
    ipLogs: 0,
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardStats = async () => {
      try {
        setLoading(true);

        const sheetsResponse = await fetch(`${API_BASE_URL}/api/sheets`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        const sheetsData = await sheetsResponse.json();
        const sheets = Array.isArray(sheetsData?.sheets) ? sheetsData.sheets : [];

        let checkedRows = 0;
        let uncheckedRows = 0;

        sheets.forEach((sheet) => {
          checkedRows += Number(sheet.checked || sheet.checkedRows || 0);
          uncheckedRows += Number(sheet.unchecked || sheet.uncheckedRows || 0);
        });

        let ipLogs = 0;

        if (isAdmin) {
          const logsResponse = await fetch(`${API_BASE_URL}/api/ip/logs`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });

          if (logsResponse.ok) {
            const logsData = await logsResponse.json();
            ipLogs = Array.isArray(logsData?.logs) ? logsData.logs.length : 0;
          }
        }

        setStats({
          totalSheets: sheets.length,
          checkedRows,
          uncheckedRows,
          ipLogs,
        });
      } catch {
        setStats({
          totalSheets: 0,
          checkedRows: 0,
          uncheckedRows: 0,
          ipLogs: 0,
        });
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardStats();
  }, [token, isAdmin]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("authToken");
    localStorage.removeItem("user");
    window.location.href = "/login";
  };

  return (
    <div className="dashboard-page">
      <aside className="dashboard-sidebar">
        <div>
          <div className="sidebar-logo">Sheet Vault</div>

          <nav className="sidebar-nav">
            <Link to="/dashboard" className="active">
              Dashboard
            </Link>

            <Link to="/dashboard/sheets">Sheets</Link>

            {isAdmin && <Link to="/dashboard/upload">Upload Sheet</Link>}

            {isAdmin && <Link to="/dashboard/access">Access Control</Link>}

            {isAdmin && <Link to="/dashboard/user-work">User Work</Link>}

            <Link to="/dashboard/ip-lookup">IP Lookup</Link>

            {isAdmin && <Link to="/dashboard/ip-logs">Lookup Logs</Link>}
          </nav>
        </div>

        <button type="button" className="sidebar-logout" onClick={handleLogout}>
          Logout
        </button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <span className="dashboard-badge">Sheet Vault</span>
          <h1>Dashboard</h1>
          <p>Manage sheets, users, IP lookups and exports.</p>
        </header>

        <section className="stats-grid">
          <div className="stat-card">
            <span>Total Sheets</span>
            <strong>{loading ? "..." : stats.totalSheets}</strong>
          </div>

          <div className="stat-card">
            <span>Checked Rows</span>
            <strong>{loading ? "..." : stats.checkedRows}</strong>
          </div>

          <div className="stat-card">
            <span>Unchecked Rows</span>
            <strong>{loading ? "..." : stats.uncheckedRows}</strong>
          </div>

          <div className="stat-card">
            <span>IP Logs</span>
            <strong>{loading ? "..." : stats.ipLogs}</strong>
          </div>
        </section>

        <section className="dashboard-grid">
          <Link to="/dashboard/sheets" className="feature-card">
            <div className="feature-icon">
              <FaFileExcel />
            </div>
            <h3>Sheets</h3>
            <p>View uploaded sheets and open sheet data.</p>
          </Link>

          {isAdmin && (
            <Link to="/dashboard/upload" className="feature-card">
              <div className="feature-icon">
                <FaUpload />
              </div>
              <h3>Upload Sheet</h3>
              <p>Upload new Excel files into Sheet Vault.</p>
            </Link>
          )}

          {isAdmin && (
            <Link to="/dashboard/access" className="feature-card">
              <div className="feature-icon">
                <FaUsersCog />
              </div>
              <h3>Access Control</h3>
              <p>Give or remove sheet access for users.</p>
            </Link>
          )}

          {isAdmin && (
            <Link to="/dashboard/user-work" className="feature-card">
              <div className="feature-icon">
                <FaTasks />
              </div>
              <h3>User Work</h3>
              <p>See which user updated which row and status.</p>
            </Link>
          )}

          <Link to="/dashboard/ip-lookup" className="feature-card">
            <div className="feature-icon">
              <FaSearchLocation />
            </div>
            <h3>IP Lookup</h3>
            <p>Run manual or row-based IP lookups.</p>
          </Link>

          {isAdmin && (
            <Link to="/dashboard/ip-logs" className="feature-card">
              <div className="feature-icon">
                <FaClipboardList />
              </div>
              <h3>Lookup Logs</h3>
              <p>Review all previous IP lookup activity.</p>
            </Link>
          )}

          {isAdmin && (
            <Link to="/dashboard/sheets" className="feature-card">
              <div className="feature-icon">
                <FaFileExport />
              </div>
              <h3>Exports</h3>
              <p>Open sheets and download Excel from sheet actions.</p>
            </Link>
          )}
        </section>
      </main>
    </div>
  );
}

export default Dashboard;