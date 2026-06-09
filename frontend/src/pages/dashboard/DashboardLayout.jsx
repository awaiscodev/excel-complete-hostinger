import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  FaBars,
  FaTimes,
  FaTachometerAlt,
  FaFileExcel,
  FaUpload,
  FaUsersCog,
  FaUserPlus,
  FaTasks,
  FaSearchLocation,
  FaClipboardList,
  FaSignOutAlt,
  FaLink,
} from "react-icons/fa";
import "./DashboardLayout.css";

function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = user.role === "admin" || user.role === "ADMIN";

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("authToken");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  return (
    <div className={`app-layout ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="app-sidebar">
        <div className="app-sidebar-inner">
          <div>
            <div className="app-sidebar-brand">
              {!collapsed && (
                <div>
                  <h2>Sheet Vault</h2>
                  <span>Management Panel</span>
                </div>
              )}

              <button
                type="button"
                className="app-sidebar-toggle"
                onClick={() => setCollapsed((value) => !value)}
                title={collapsed ? "Open sidebar" : "Close sidebar"}
              >
                {collapsed ? <FaBars /> : <FaTimes />}
              </button>
            </div>

            <nav className="app-sidebar-nav">
              <NavLink to="/dashboard" end title="Dashboard">
                <FaTachometerAlt />
                {!collapsed && <span>Dashboard</span>}
              </NavLink>

              <NavLink to="/dashboard/sheets" title="Sheets">
                <FaFileExcel />
                {!collapsed && <span>Sheets</span>}
              </NavLink>

              {isAdmin && (
                <>
                  <NavLink to="/dashboard/upload" title="Upload Sheet">
                    <FaUpload />
                    {!collapsed && <span>Upload Sheet</span>}
                  </NavLink>

                  <NavLink to="/dashboard/access" title="Access Control">
                    <FaUsersCog />
                    {!collapsed && <span>Access Control</span>}
                  </NavLink>

                  <NavLink to="/dashboard/users" title="Add User">
                    <FaUserPlus />
                    {!collapsed && <span>Add User</span>}
                  </NavLink>

                  <NavLink to="/dashboard/user-work" title="User Work">
                    <FaTasks />
                    {!collapsed && <span>User Work</span>}
                  </NavLink>
                </>
              )}

              <NavLink to="/dashboard/ip-lookup" title="IP Lookup">
                <FaSearchLocation />
                {!collapsed && <span>IP Lookup</span>}
              </NavLink>

              <NavLink to="/dashboard/ip-link" title="IP Link">
                <FaLink />
                {!collapsed && <span>IP Link</span>}
              </NavLink>

              {isAdmin && (
                <NavLink to="/dashboard/ip-logs" title="Lookup Logs">
                  <FaClipboardList />
                  {!collapsed && <span>Lookup Logs</span>}
                </NavLink>
              )}
            </nav>
          </div>

          <button type="button" className="app-sidebar-logout" onClick={handleLogout}>
            <FaSignOutAlt />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      <main className="app-layout-content">
        <Outlet />
      </main>
    </div>
  );
}

export default DashboardLayout;