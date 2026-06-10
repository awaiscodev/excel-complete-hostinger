import { useEffect, useState } from "react";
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
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("sheetVaultSidebarCollapsed") === "true";
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const isAdmin = user.role === "admin" || user.role === "ADMIN";

  useEffect(() => {
    localStorage.setItem("sheetVaultSidebarCollapsed", String(collapsed));
  }, [collapsed]);

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 760) {
      setMobileOpen((value) => !value);
      return;
    }

    setCollapsed((value) => !value);
  };

  const closeMobileSidebar = () => {
    if (window.innerWidth <= 760) setMobileOpen(false);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("authToken");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  return (
    <div className={`app-layout ${collapsed ? "sidebar-collapsed" : ""} ${mobileOpen ? "mobile-sidebar-open" : ""}`}>
      <aside className="app-sidebar">
        <div className="app-sidebar-inner">
          <div>
            <div className="app-sidebar-brand">
              {(!collapsed || mobileOpen) && (
                <div>
                  <h2>Sheet Vault</h2>
                  <span>Management Panel</span>
                </div>
              )}

              <button
                type="button"
                className="app-sidebar-toggle"
                onClick={handleToggleSidebar}
                title={collapsed ? "Open sidebar" : "Close sidebar"}
              >
                {collapsed ? <FaBars /> : <FaTimes />}
              </button>
            </div>

            <nav className="app-sidebar-nav" onClick={closeMobileSidebar}>
              <NavLink to="/dashboard" end title="Dashboard">
                <FaTachometerAlt />
                {(!collapsed || mobileOpen) && <span>Dashboard</span>}
              </NavLink>

              <NavLink to="/dashboard/sheets" title="Sheets">
                <FaFileExcel />
                {(!collapsed || mobileOpen) && <span>Sheets</span>}
              </NavLink>

              {isAdmin && (
                <>
                  <NavLink to="/dashboard/upload" title="Upload Sheet">
                    <FaUpload />
                    {(!collapsed || mobileOpen) && <span>Upload Sheet</span>}
                  </NavLink>

                  <NavLink to="/dashboard/access" title="Access Control">
                    <FaUsersCog />
                    {(!collapsed || mobileOpen) && <span>Access Control</span>}
                  </NavLink>

                  <NavLink to="/dashboard/users" title="Add User">
                    <FaUserPlus />
                    {(!collapsed || mobileOpen) && <span>Add User</span>}
                  </NavLink>

                  <NavLink to="/dashboard/user-work" title="User Work">
                    <FaTasks />
                    {(!collapsed || mobileOpen) && <span>User Work</span>}
                  </NavLink>
                </>
              )}

              <NavLink to="/dashboard/ip-lookup" title="IP Lookup">
                <FaSearchLocation />
                {(!collapsed || mobileOpen) && <span>IP Lookup</span>}
              </NavLink>

              <NavLink to="/dashboard/ip-link" title="IP Link">
                <FaLink />
                {(!collapsed || mobileOpen) && <span>IP Link</span>}
              </NavLink>

              {isAdmin && (
                <NavLink to="/dashboard/ip-logs" title="Lookup Logs">
                  <FaClipboardList />
                  {(!collapsed || mobileOpen) && <span>Lookup Logs</span>}
                </NavLink>
              )}
            </nav>
          </div>

          <button type="button" className="app-sidebar-logout" onClick={handleLogout}>
            <FaSignOutAlt />
            {(!collapsed || mobileOpen) && <span>Logout</span>}
          </button>
        </div>
      </aside>
      {mobileOpen && <button type="button" className="sidebar-mobile-backdrop" onClick={() => setMobileOpen(false)} />}

      <main className="app-layout-content">
        <button
          type="button"
          className="mobile-sidebar-open-btn"
          onClick={() => setMobileOpen(true)}
        >
          <FaBars /> Menu
        </button>
        <Outlet />
      </main>
    </div>
  );
}

export default DashboardLayout;