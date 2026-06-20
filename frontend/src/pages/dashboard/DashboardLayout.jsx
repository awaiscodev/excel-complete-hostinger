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
  FaRobot,
  FaUserCircle,
  FaEye,
  FaEyeSlash,
  FaSave,
} from "react-icons/fa";
import "./DashboardLayout.css";
import useGlobalReload from "../../hooks/useGlobalReload";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function DashboardLayout() {
  useGlobalReload();

  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("sheetVaultSidebarCollapsed") === "true";
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  // Keep the logged-in user in state so the sidebar updates instantly after a profile edit.
  const [currentUser, setCurrentUser] = useState(() =>
    JSON.parse(localStorage.getItem("user") || "{}")
  );
  const user = currentUser;
  const isSuperAdmin = user.role === "super_admin";
  const isAdmin = user.role === "admin" || user.role === "ADMIN" || isSuperAdmin;

  // ---- Profile popup state ----
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [showProfilePassword, setShowProfilePassword] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  // Sidebar order (requested):
  // Dashboard, Sheets, IP Link, User Agents, Bulk Link, IP Lookup, Bulk IP,
  // Upload, IP Keys, Users, Access, Work, Logs
  // adminOnly items are hidden for normal users but order stays the same.
  const allItems = [
    { to: "/dashboard", label: "Dashboard", icon: <FaTachometerAlt />, end: true },
    { to: "/dashboard/sheets", label: "Sheets", icon: <FaFileExcel /> },
    { to: "/dashboard/ip-link", label: "IP Link", icon: <FaLink /> },
    { to: "/dashboard/user-agents", label: "User Agents", icon: <FaRobot /> },
    { to: "/dashboard/my-user-agents", label: "My User Agent", icon: <FaRobot /> },
    { to: "/dashboard/bulk-link-lookup", label: "Bulk Link", icon: <FaProjectDiagram /> },
    { to: "/dashboard/ip-lookup", label: "IP Lookup", icon: <FaSearchLocation /> },
    { to: "/dashboard/bulk-ip-lookup", label: "Bulk IP", icon: <FaLayerGroup /> },
    { to: "/dashboard/upload", label: "Upload", icon: <FaUpload />, adminOnly: true },
    { to: "/dashboard/ip-key-changer", label: "IP Keys", icon: <FaKey />, adminOnly: true },
    { to: "/dashboard/users", label: "Users", icon: <FaUserPlus />, adminOnly: true },
    { to: "/dashboard/access", label: "Access", icon: <FaUsersCog />, adminOnly: true },
    { to: "/dashboard/admin-audit", label: "Admin Audit", icon: <FaClipboardList />, superAdminOnly: true },
    { to: "/dashboard/user-work", label: "Work", icon: <FaTasks />, adminOnly: true },
    { to: "/dashboard/ip-logs", label: "Logs", icon: <FaClipboardList />, adminOnly: true },
  ];

  const menuItems = useMemo(
    () =>
      allItems.filter((item) => {
        if (item.superAdminOnly) return isSuperAdmin;
        if (item.adminOnly) return isAdmin;
        return true;
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAdmin, isSuperAdmin]
  );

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
    navigate("/", { replace: true });
  };

  const authHeaders = () => {
    const token = localStorage.getItem("token") || "";
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  // Open the profile popup and load the previous saved data (name, email, password).
  const openProfile = async () => {
    setProfileOpen(true);
    setProfileMessage("");
    setProfileError("");
    setShowProfilePassword(false);

    // Pre-fill instantly from localStorage so the popup is never empty.
    setProfileForm({
      name: user.name || "",
      email: user.email || "",
      password: "",
    });

    try {
      setProfileLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/users/profile`, {
        headers: authHeaders(),
      });
      const data = await response.json();

      if (response.ok && data.user) {
        setProfileForm({
          name: data.user.name || "",
          email: data.user.email || "",
          password: data.user.passwordPlain || "",
        });
      }
    } catch {
      // If the request fails we keep the localStorage values already set above.
    } finally {
      setProfileLoading(false);
    }
  };

  const closeProfile = () => {
    if (profileSaving) return;
    setProfileOpen(false);
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    setProfileMessage("");
    setProfileError("");

    const name = profileForm.name.trim();
    const email = profileForm.email.trim();
    const password = profileForm.password;

    if (!name || !email) {
      setProfileError("Name aur user name (email) lazmi hain.");
      return;
    }

    if (password && password.length < 6) {
      setProfileError("Password kam az kam 6 characters ka hona chahiye.");
      return;
    }

    try {
      setProfileSaving(true);

      const body = { name, email };
      if (password) body.password = password;

      const response = await fetch(`${API_BASE_URL}/api/users/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify(body),
      });
      const data = await response.json();

      if (!response.ok) {
        setProfileError(data.message || "Profile update nahi hua. Dobara try karein.");
        return;
      }

      const updatedUser = { ...user, ...(data.user || {}), name, email };
      localStorage.setItem("user", JSON.stringify(updatedUser));
      setCurrentUser(updatedUser);
      setProfileMessage(data.message || "Profile update ho gaya.");
    } catch {
      setProfileError("Server connect nahi ho raha. Backend check karein.");
    } finally {
      setProfileSaving(false);
    }
  };

  const showText = !collapsed || mobileOpen;
  const roleLabel = isSuperAdmin ? "Super Admin" : isAdmin ? "Admin" : "User";

  return (
    <div className={`app-layout ${collapsed ? "sidebar-collapsed" : ""} ${mobileOpen ? "mobile-sidebar-open" : ""}`}>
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
                <NavLink key={item.to} to={item.to} end={item.end} title={item.label}>
                  <span className="nav-icon">{item.icon}</span>
                  {showText && <span className="nav-text">{item.label}</span>}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="app-sidebar-foot">
            <button
              type="button"
              className="app-sidebar-profile app-sidebar-profile-btn"
              onClick={openProfile}
              title="View / edit profile"
            >
              <span className="app-sidebar-avatar"><FaUserCircle /></span>
              {showText && (
                <span className="app-sidebar-username" title={user.name || user.email || "User"}>
                  {user.name || user.email || "User"}
                </span>
              )}
            </button>
            <button type="button" className="app-sidebar-logout-btn" onClick={handleLogout} title="Logout">
              <FaSignOutAlt />
            </button>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <button type="button" className="sidebar-mobile-backdrop" onClick={() => setMobileOpen(false)} />
      )}

      <main className="app-layout-content">
        <button type="button" className="mobile-sidebar-open-btn" onClick={() => setMobileOpen(true)}>
          <FaBars /> Menu
        </button>

        <Outlet />
      </main>

      {profileOpen && (
        <div className="profile-modal-overlay" onClick={closeProfile}>
          <div className="profile-modal" onClick={(event) => event.stopPropagation()}>
            <div className="profile-modal-header">
              <div className="profile-modal-title">
                <span className="profile-modal-avatar"><FaUserCircle /></span>
                <div>
                  <h3>My Profile</h3>
                  <span className="profile-modal-role">{roleLabel}</span>
                </div>
              </div>
              <button
                type="button"
                className="profile-modal-close"
                onClick={closeProfile}
                disabled={profileSaving}
                title="Close"
              >
                <FaTimes />
              </button>
            </div>

            {profileLoading ? (
              <div className="profile-modal-loading">Loading previous data...</div>
            ) : (
              <form className="profile-modal-form" onSubmit={handleProfileSave}>
                <label className="profile-field">
                  <span>Name</span>
                  <input
                    type="text"
                    value={profileForm.name}
                    onChange={(event) =>
                      setProfileForm((prev) => ({ ...prev, name: event.target.value }))
                    }
                    placeholder="Your name"
                  />
                </label>

                <label className="profile-field">
                  <span>User name (Email)</span>
                  <input
                    type="email"
                    value={profileForm.email}
                    onChange={(event) =>
                      setProfileForm((prev) => ({ ...prev, email: event.target.value }))
                    }
                    placeholder="you@gmail.com"
                  />
                </label>

                <label className="profile-field">
                  <span>Password</span>
                  <div className="profile-password-field">
                    <input
                      type={showProfilePassword ? "text" : "password"}
                      value={profileForm.password}
                      onChange={(event) =>
                        setProfileForm((prev) => ({ ...prev, password: event.target.value }))
                      }
                      placeholder="Current / new password"
                    />
                    <button
                      type="button"
                      className="profile-password-toggle"
                      onClick={() => setShowProfilePassword((value) => !value)}
                      title={showProfilePassword ? "Hide password" : "Show password"}
                    >
                      {showProfilePassword ? <FaEyeSlash /> : <FaEye />}
                    </button>
                  </div>
                </label>

                {profileError && <div className="profile-modal-error">{profileError}</div>}
                {profileMessage && <div className="profile-modal-success">{profileMessage}</div>}

                <div className="profile-modal-actions">
                  <button
                    type="button"
                    className="profile-btn-secondary"
                    onClick={closeProfile}
                    disabled={profileSaving}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="profile-btn-primary" disabled={profileSaving}>
                    <FaSave /> {profileSaving ? "Saving..." : "Save changes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardLayout;
