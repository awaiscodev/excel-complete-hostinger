import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaClipboardList,
  FaFileExcel,
  FaSearchLocation,
  FaLink,
  FaTasks,
  FaUpload,
  FaUserPlus,
  FaUsersCog,
  FaLayerGroup,
  FaProjectDiagram,
  FaRobot,
  FaKey,
} from "react-icons/fa";
import "./Dashboard.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function Dashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const token = localStorage.getItem("token") || localStorage.getItem("authToken") || "";
  const isSuperAdmin = user.role === "super_admin";
  const isAdmin = user.role === "admin" || user.role === "ADMIN" || isSuperAdmin;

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

  // Dashboard boxes in the same order as the sidebar (requested).
  // adminOnly boxes are hidden for normal users.
  const features = [
    {
      to: "/dashboard/sheets",
      icon: <FaFileExcel />,
      title: "Sheets",
      desc: "View uploaded sheets and open sheet data.",
    },
    {
      to: "/dashboard/ip-link",
      icon: <FaLink />,
      title: "IP Link",
      desc: "Generate proxy IP links from state and digits.",
    },
    {
      to: "/dashboard/user-agents",
      icon: <FaRobot />,
      title: "User Agents",
      desc: "Generate Web, Android, iPhone Safari & iPhone Chrome user agents.",
    },
    {
      to: "/dashboard/my-user-agents",
      icon: <FaRobot />,
      title: "My User Agent",
      desc: "Upload your own user-agent sheet and show random ones by category.",
    },
    {
      to: "/dashboard/bulk-link-lookup",
      icon: <FaProjectDiagram />,
      title: "Bulk Link",
      desc: "Multi-state select karo, bulk proxy links generate & check karo.",
    },
    {
      to: "/dashboard/ip-lookup",
      icon: <FaSearchLocation />,
      title: "IP Lookup",
      desc: "Run manual IP lookups.",
    },
    {
      to: "/dashboard/bulk-ip-lookup",
      icon: <FaLayerGroup />,
      title: "Bulk IP",
      desc: "Run bulk IP lookups from multiple entries.",
    },
    {
      to: "/dashboard/upload",
      icon: <FaUpload />,
      title: "Upload",
      desc: "Upload new Excel files into Sheet Vault.",
      adminOnly: true,
    },
    {
      to: "/dashboard/ip-key-changer",
      icon: <FaKey />,
      title: "IP Keys",
      desc: "Manage and switch active Scamalytics / IP API keys.",
      adminOnly: true,
    },
    {
      to: "/dashboard/users",
      icon: <FaUserPlus />,
      title: "Users",
      desc: "Create new user accounts for Sheet Vault.",
      adminOnly: true,
    },
    {
      to: "/dashboard/access",
      icon: <FaUsersCog />,
      title: "Access",
      desc: "Give sheet access for users.",
      adminOnly: true,
    },
    {
      to: "/dashboard/admin-audit",
      icon: <FaClipboardList />,
      title: "Admin Audit",
      desc: "Create admins and review sheet access audit records.",
      superAdminOnly: true,
    },
    {
      to: "/dashboard/user-work",
      icon: <FaTasks />,
      title: "Work",
      desc: "See which user updated which row and status.",
      adminOnly: true,
    },
    {
      to: "/dashboard/ip-logs",
      icon: <FaClipboardList />,
      title: "Logs",
      desc: "Review all previous IP lookup activity.",
      adminOnly: true,
    },
  ];

  const visibleFeatures = features.filter((item) => {
    if (item.superAdminOnly) return isSuperAdmin;
    if (item.adminOnly) return isAdmin;
    return true;
  });

  return (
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
        {visibleFeatures.map((item) => (
          <Link key={item.to} to={item.to} className="feature-card">
            <div className="feature-icon">{item.icon}</div>
            <h3>{item.title}</h3>
            <p>{item.desc}</p>
          </Link>
        ))}
      </section>
    </main>
  );
}

export default Dashboard;
