import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FaArrowLeft,
  FaSearch,
  FaTrash,
  FaUserCheck,
  FaUserPlus,
  FaUserTimes,
  FaUsers,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import "./AccessManagement.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function AccessManagement() {
  const [sheets, setSheets] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedSheetId, setSelectedSheetId] = useState("");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [sheetSearch, setSheetSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [sheetDropdownOpen, setSheetDropdownOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [loadingSheets, setLoadingSheets] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [removingAccessKey, setRemovingAccessKey] = useState("");

  const sheetDropdownRef = useRef(null);
  const userDropdownRef = useRef(null);

  const getToken = () => localStorage.getItem("token") || "";

  const authHeaders = useCallback(() => {
    const token = getToken();

    return token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : {};
  }, []);

  const fetchSheets = useCallback(async () => {
    try {
      setLoadingSheets(true);

      const response = await fetch(`${API_BASE_URL}/api/sheets`, {
        headers: authHeaders(),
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
      setLoadingSheets(false);
    }
  }, [authHeaders]);

  const fetchUsers = useCallback(async () => {
    try {
      setLoadingUsers(true);

      const response = await fetch(`${API_BASE_URL}/api/users`, {
        headers: authHeaders(),
      });

      if (!response.ok) {
        setUsers([]);
        return;
      }

      const data = await response.json();

      setUsers(Array.isArray(data.users) ? data.users : []);
    } catch {
      setUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSheets();
      fetchUsers();
    }, 0);

    return () => clearTimeout(timer);
  }, [fetchSheets, fetchUsers]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        sheetDropdownRef.current &&
        !sheetDropdownRef.current.contains(event.target)
      ) {
        setSheetDropdownOpen(false);
      }

      if (
        userDropdownRef.current &&
        !userDropdownRef.current.contains(event.target)
      ) {
        setUserDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const getSheetName = (sheet) => {
    return sheet.name || sheet.fileName || sheet.filename || "Untitled Sheet";
  };

  const getUserName = (user) => {
    return user.name || user.email || `User ${user.id}`;
  };

  const getSheetAccessUsers = (sheet) => {
    const accessList = sheet.access || sheet.accessUsers || sheet.users || [];

    if (!Array.isArray(accessList)) return [];

    return accessList.map((item) => item.user || item);
  };

  const selectedSheet = useMemo(() => {
    return sheets.find((sheet) => String(sheet.id) === String(selectedSheetId));
  }, [sheets, selectedSheetId]);

  const selectedUser = useMemo(() => {
    return users.find((user) => String(user.id) === String(selectedUserId));
  }, [users, selectedUserId]);

  const filteredSheets = useMemo(() => {
    const query = sheetSearch.trim().toLowerCase();

    if (!query) return sheets;

    if (
      selectedSheet &&
      query === getSheetName(selectedSheet).toLowerCase()
    ) {
      return sheets;
    }

    return sheets.filter((sheet) =>
      getSheetName(sheet).toLowerCase().includes(query)
    );
  }, [sheets, sheetSearch, selectedSheet]);

  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase();

    if (!query) return users;

    if (
      selectedUser &&
      (query === getUserName(selectedUser).toLowerCase() ||
        query === `${getUserName(selectedUser)} - ${selectedUser.email}`.toLowerCase())
    ) {
      return users;
    }

    return users.filter((user) => {
      const name = getUserName(user).toLowerCase();
      const email = (user.email || "").toLowerCase();

      return name.includes(query) || email.includes(query);
    });
  }, [users, userSearch, selectedUser]);

  const accessSummary = useMemo(() => {
    const totalSheets = sheets.length;

    const grantedSheets = sheets.filter(
      (sheet) => getSheetAccessUsers(sheet).length > 0
    ).length;

    return {
      totalSheets,
      grantedSheets,
      noAccessSheets: totalSheets - grantedSheets,
      totalUsers: users.length,
    };
  }, [sheets, users]);

  const handleSelectSheet = (sheet) => {
    setSelectedSheetId(sheet.id);
    setSheetSearch(getSheetName(sheet));
    setSheetDropdownOpen(false);
  };

  const handleSelectUser = (user) => {
    setSelectedUserId(user.id);
    setUserSearch(`${getUserName(user)} - ${user.email}`);
    setUserDropdownOpen(false);
  };

  const handleGrantAccess = async () => {
    if (!selectedSheetId || !selectedUserId) {
      setMessage("Please select a sheet and user.");
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/sheets/${selectedSheetId}/access`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
          },
          body: JSON.stringify({
            userId: Number(selectedUserId),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Unable to grant access.");
        return;
      }

      setMessage("Access granted successfully.");
      fetchSheets();
    } catch {
      setMessage("Unable to connect to the server.");
    }
  };

  const handleRemoveAccess = async () => {
    if (!selectedSheetId || !selectedUserId) {
      setMessage("Please select a sheet and user.");
      return;
    }

    await removeAccess(selectedSheetId, selectedUserId);
  };

  const removeAccess = async (sheetId, userId) => {
    const accessKey = `${sheetId}-${userId}`;

    try {
      setRemovingAccessKey(accessKey);

      const response = await fetch(
        `${API_BASE_URL}/api/sheets/${sheetId}/access/${userId}`,
        {
          method: "DELETE",
          headers: authHeaders(),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Unable to remove access.");
        return;
      }

      setMessage("Access removed successfully.");
      fetchSheets();
    } catch {
      setMessage("Unable to connect to the server.");
    } finally {
      setRemovingAccessKey("");
    }
  };

  return (
    <div className="access-page">
      <Link to="/dashboard" className="access-back">
        <FaArrowLeft />
        Back
      </Link>

      <header className="access-header access-header-flex">
        <div>
          <span className="access-badge">Sheet Vault</span>
          <h1>Access Control</h1>
          <p>Search user, select sheet, grant access, or remove access.</p>
        </div>

        <Link to="/dashboard/access/users" className="add-user-link">
          <FaUserPlus />
          Add User
        </Link>
      </header>

      <main className="access-panel">
        <div className="access-form-header">
          <div>
            <h2>Manage Access</h2>
            <p>Search box ke andar hi dropdown open hoga.</p>
          </div>
        </div>

        <div className="access-row">
          <div className="access-field-card">
            <label>Select Sheet</label>

            <div className="custom-dropdown" ref={sheetDropdownRef}>
              <div className="search-input-wrap no-margin">
                <FaSearch />
                <input
                  type="text"
                  placeholder="Search or choose sheet..."
                  value={sheetSearch}
                  onFocus={() => setSheetDropdownOpen(true)}
                  onChange={(event) => {
                    setSheetSearch(event.target.value);
                    setSelectedSheetId("");
                    setSheetDropdownOpen(true);
                  }}
                />
              </div>

              {sheetDropdownOpen && (
                <div className="dropdown-list">
                  {loadingSheets ? (
                    <div className="dropdown-empty">Loading sheets...</div>
                  ) : filteredSheets.length === 0 ? (
                    <div className="dropdown-empty">No sheet found</div>
                  ) : (
                    filteredSheets.map((sheet) => (
                      <button
                        type="button"
                        key={sheet.id}
                        className={
                          String(selectedSheetId) === String(sheet.id)
                            ? "dropdown-item active"
                            : "dropdown-item"
                        }
                        onClick={() => handleSelectSheet(sheet)}
                      >
                        <strong>{getSheetName(sheet)}</strong>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="access-field-card">
            <label>Select User</label>

            <div className="custom-dropdown" ref={userDropdownRef}>
              <div className="search-input-wrap no-margin">
                <FaSearch />
                <input
                  type="text"
                  placeholder="Search or choose user..."
                  value={userSearch}
                  onFocus={() => setUserDropdownOpen(true)}
                  onChange={(event) => {
                    setUserSearch(event.target.value);
                    setSelectedUserId("");
                    setUserDropdownOpen(true);
                  }}
                />
              </div>

              {userDropdownOpen && (
                <div className="dropdown-list">
                  {loadingUsers ? (
                    <div className="dropdown-empty">Loading users...</div>
                  ) : filteredUsers.length === 0 ? (
                    <div className="dropdown-empty">No user found</div>
                  ) : (
                    filteredUsers.map((user) => (
                      <button
                        type="button"
                        key={user.id}
                        className={
                          String(selectedUserId) === String(user.id)
                            ? "dropdown-item active"
                            : "dropdown-item"
                        }
                        onClick={() => handleSelectUser(user)}
                      >
                        <strong>{getUserName(user)}</strong>
                        <span>{user.email}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="access-buttons">
          <button type="button" onClick={handleGrantAccess}>
            <FaUserCheck />
            Grant Access
          </button>

          <button type="button" className="remove-btn" onClick={handleRemoveAccess}>
            <FaUserTimes />
            Remove Access
          </button>
        </div>

        {message && <p className="access-message">{message}</p>}
      </main>

      <section className="access-summary-grid">
        <div>
          <span>Total Sheets</span>
          <strong>{accessSummary.totalSheets}</strong>
        </div>

        <div>
          <span>Total Users</span>
          <strong>{accessSummary.totalUsers}</strong>
        </div>

        <div>
          <span>Access Given</span>
          <strong>{accessSummary.grantedSheets}</strong>
        </div>

        <div>
          <span>No Access</span>
          <strong>{accessSummary.noAccessSheets}</strong>
        </div>
      </section>

      <section className="access-list-card">
        <div className="access-list-title">
          <div>
            <h2>Sheet Access Details</h2>
            <p>Har sheet ke neeche users direct show honge. Dropdown open karne ki zaroorat nahi.</p>
          </div>
          <FaUsers />
        </div>

        {sheets.length === 0 ? (
          <div className="access-empty-state">
            <h3>No sheets found</h3>
            <p>Upload a sheet first, then assign access.</p>
          </div>
        ) : (
          <div className="sheet-access-grid">
            {sheets.map((sheet) => {
              const accessUsers = getSheetAccessUsers(sheet);

              return (
                <div className="sheet-access-card" key={sheet.id}>
                  <div className="sheet-card-header">
                    <div>
                      <h3>{getSheetName(sheet)}</h3>
                      <p>
                        {accessUsers.length > 0
                          ? `${accessUsers.length} user(s) have access`
                          : "No user has access"}
                      </p>
                    </div>

                    <span
                      className={
                        accessUsers.length > 0
                          ? "access-count-pill active"
                          : "access-count-pill"
                      }
                    >
                      {accessUsers.length}
                    </span>
                  </div>

                  {accessUsers.length === 0 ? (
                    <div className="access-empty-state small">
                      <h3>Access Not Assigned</h3>
                      <p>This sheet has not been shared with any users yet.</p>
                    </div>
                  ) : (
                    <div className="sheet-user-list">
                      {accessUsers.map((user, index) => {
                        const userId = user.id;
                        const accessKey = `${sheet.id}-${userId}`;

                        return (
                          <div className="sheet-user-card" key={user.id || index}>
                            <div className="user-avatar">
                              {getUserName(user).charAt(0).toUpperCase()}
                            </div>

                            <div className="user-info">
                              <h4>{getUserName(user)}</h4>
                              <p>{user.email || "-"}</p>
                              <span>Active Access</span>
                            </div>

                            <button
                              type="button"
                              className="user-remove-btn"
                              disabled={!userId || removingAccessKey === accessKey}
                              onClick={() => removeAccess(sheet.id, userId)}
                            >
                              <FaTrash />
                              {removingAccessKey === accessKey ? "Removing..." : "Delete"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default AccessManagement;