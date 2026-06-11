import { useEffect, useMemo, useState } from "react";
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
  FaKey,
  FaLayerGroup,
  FaProjectDiagram,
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

  const menuItems = useMemo(() => {
    if (!isAdmin) {
      return [
        {
          to: "/dashboard",
          label: "Dashboard",
          icon: <FaTachometerAlt />,
          end: true,
        },
        {
          to: "/dashboard/sheets",
          label: "Sheets",
          icon: <FaFileExcel />,
        },
        {
          to: "/dashboard/ip-lookup",
          label: "IP Lookup",
          icon: <FaSearchLocation />,
        },
      ];
    }

    return [
      {
        to: "/dashboard",
        label: "Dashboard",
        icon: <FaTachometerAlt />,
        end: true,
      },
      {
        to: "/dashboard/sheets",
        label: "Sheets",
        icon: <FaFileExcel />,
      },
      {
        to: "/dashboard/upload",
        label: "Upload",
        icon: <FaUpload />,
      },
      {
        to: "/dashboard/access",
        label: "Access",
        icon: <FaUsersCog />,
      },
      {
        to: "/dashboard/users",
        label: "Users",
        icon: <FaUserPlus />,
      },
      {
        to: "/dashboard/user-work",
        label: "Work",
        icon: <FaTasks />,
      },
      {
        to: "/dashboard/ip-lookup",
        label: "IP Lookup",
        icon: <FaSearchLocation />,
      },
      {
        to: "/dashboard/bulk-ip-lookup",
        label: "Bulk IP",
        icon: <FaLayerGroup />,
      },
      {
        to: "/dashboard/bulk-link-lookup",
        label: "Bulk Link",
        icon: <FaProjectDiagram />,
      },
      {
        to: "/dashboard/ip-link",
        label: "IP Link",
        icon: <FaLink />,
      },
      {
        to: "/dashboard/ip-key-changer",
        label: "IP Keys",
        icon: <FaKey />,
      },
      {
        to: "/dashboard/ip-logs",
        label: "Logs",
        icon: <FaClipboardList />,
      },
    ];
  }, [isAdmin]);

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

  const showText = !collapsed || mobileOpen;

  return (
    <div
      className={`app-layout ${collapsed ? "sidebar-collapsed" : ""} ${
        mobileOpen ? "mobile-sidebar-open" : ""
      }`}
    >
      <aside className="app-sidebar">
        <div className="app-sidebar-inner">
          <div className="app-sidebar-top">
            <div className="app-sidebar-brand">
              {showText && (
                <div className="app-sidebar-title">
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
              {menuItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  title={item.label}
                >
                  <span className="nav-icon">{item.icon}</span>
                  {showText && <span className="nav-text">{item.label}</span>}
                </NavLink>
              ))}
            </nav>
          </div>

          <button
            type="button"
            className="app-sidebar-logout"
            onClick={handleLogout}
            title="Logout"
          >
            <FaSignOutAlt />
            {showText && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          type="button"
          className="sidebar-mobile-backdrop"
          onClick={() => setMobileOpen(false)}
        />
      )}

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