import { useCallback, useEffect, useState } from "react";
import {
  FaArrowLeft,
  FaEdit,
  FaEye,
  FaEyeSlash,
  FaSave,
  FaTrash,
  FaUserPlus,
  FaUsers,
  FaUserShield,
} from "react-icons/fa";
import { Link } from "react-router-dom";
import "./AccessManagement.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
const EMAIL_DOMAIN = "@gmail.com";
;

function UsersManagement() {
  const [users, setUsers] = useState([]);
  const [message, setMessage] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [creatingUser, setCreatingUser] = useState(false);

  const [newUser, setNewUser] = useState({
    name: "",
    emailPrefix: "",
    password: "",
  });

  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  const [editingId, setEditingId] = useState("");
  const [editForm, setEditForm] = useState({
    name: "",
    emailPrefix: "",
    password: "",
  });

  const [deleteUser, setDeleteUser] = useState(null);
  const [showAdminPopup, setShowAdminPopup] = useState(false);

  const [adminForm, setAdminForm] = useState({
    name: "",
    email: "",
    password: "",
  });

  const authHeaders = useCallback(() => {
    const token = localStorage.getItem("token") || "";
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      setLoadingUsers(true);

      const response = await fetch(`${API_BASE_URL}/api/users`, {
        headers: authHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        setUsers([]);
        setMessage(data.message || "Unable to load users.");
        return;
      }

      setUsers(Array.isArray(data.users) ? data.users.filter((item) => item.role === "user") : []);
    } catch {
      setUsers([]);
      setMessage("Unable to connect to the server.");
    } finally {
      setLoadingUsers(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    const timer = window.setTimeout(fetchUsers, 0);
    return () => window.clearTimeout(timer);
  }, [fetchUsers]);

  const makeEmailPrefix = (value) => {
    return value
      .toLowerCase()
      .trim()
      .replace(/@.*$/, "")
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "");
  };

  const getEmailPrefix = (email) => email?.replace(EMAIL_DOMAIN, "") || "";

  const handleNewNameChange = (event) => {
    const name = event.target.value;

    setNewUser((prev) => ({
      ...prev,
      name,
      emailPrefix: makeEmailPrefix(name),
    }));
  };

  const handleCreateUser = async (event) => {
    event.preventDefault();

    const name = newUser.name.trim();
    const emailPrefix = makeEmailPrefix(newUser.emailPrefix);
    const password = newUser.password;

    setMessage("");

    if (!name || !emailPrefix || !password) {
      setMessage("Please enter full name, email username, and password.");
      return;
    }

    if (password.length < 6) {
      setMessage("Password must be at least 6 characters long.");
      return;
    }

    try {
      setCreatingUser(true);

      const response = await fetch(`${API_BASE_URL}/api/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({ name, emailPrefix, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Unable to create user.");
        return;
      }

      setMessage("User created successfully.");
      setNewUser({ name: "", emailPrefix: "", password: "" });
      fetchUsers();
    } catch {
      setMessage("Unable to connect to the server.");
    } finally {
      setCreatingUser(false);
    }
  };

  const startEdit = (user) => {
    setEditingId(String(user.id));
    setEditForm({
      name: user.name,
      emailPrefix: getEmailPrefix(user.email),
      password: user.passwordPlain || "",
    });
    setShowEditPassword(false);
    setMessage("");
  };

  const cancelEdit = () => {
    setEditingId("");
    setEditForm({ name: "", emailPrefix: "", password: "" });
    setShowEditPassword(false);
  };

  const handleUpdateUser = async (userId) => {
    const name = editForm.name.trim();
    const emailPrefix = makeEmailPrefix(editForm.emailPrefix);
    const password = editForm.password;

    if (!name || !emailPrefix) {
      setMessage("Please enter full name and email username.");
      return;
    }

    if (password && password.length < 6) {
      setMessage("Password must be at least 6 characters long.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/users/${userId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({ name, emailPrefix, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Unable to update user.");
        return;
      }

      setMessage("User updated successfully.");
      cancelEdit();
      fetchUsers();
    } catch {
      setMessage("Unable to connect to the server.");
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUser) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/users/${deleteUser.id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Unable to delete user.");
        return;
      }

      setMessage("User deleted successfully.");
      setDeleteUser(null);
      fetchUsers();
    } catch {
      setMessage("Unable to connect to the server.");
    }
  };

  const openAdminPopup = () => {
    const savedUser = JSON.parse(localStorage.getItem("user") || "{}");

    setAdminForm({
      name: savedUser.name || "Admin",
      email: savedUser.email || "",
      password: "",
    });

    setShowAdminPassword(false);
    setShowAdminPopup(true);
  };

  const handleUpdateAdminProfile = async (event) => {
    event.preventDefault();

    const name = adminForm.name.trim();
    const email = adminForm.email.trim();
    const password = adminForm.password;

    if (!name || !email) {
      setMessage("Please enter admin name and email address.");
      return;
    }

    if (password && password.length < 6) {
      setMessage("Password must be at least 6 characters long.");
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/users/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Unable to update admin profile.");
        return;
      }

      localStorage.setItem("user", JSON.stringify(data.user));
      setMessage("Admin profile updated successfully.");
      setShowAdminPopup(false);
    } catch {
      setMessage("Unable to connect to the server.");
    }
  };

  return (
    <div className="access-page">
      <div className="user-top-bar">
        <Link to="/dashboard/access" className="access-back">
          <FaArrowLeft />
          Back to Access Control
        </Link>

        <button type="button" className="admin-profile-btn" onClick={openAdminPopup}>
          <FaUserShield />
          Admin
        </button>
      </div>

      <header className="access-header">
        <span className="access-badge">User Management</span>
        <h1>Users</h1>
        <p>Create, edit, and delete user accounts.</p>
      </header>

      <section className="create-user-card">
        <div className="section-title-row">
          <div>
            <h2>Add User</h2>
            <p>Create a new user account for sheet access.</p>
          </div>
          <FaUserPlus />
        </div>

        <form className="create-user-form" onSubmit={handleCreateUser} autoComplete="off">
          <input
            type="text"
            name="new_user_full_name"
            placeholder="Full name"
            value={newUser.name}
            onChange={handleNewNameChange}
            autoComplete="off"
          />

          <div className="email-domain-field">
            <input
              type="text"
              name="new_user_email_username"
              placeholder="username"
              value={newUser.emailPrefix}
              onChange={(event) =>
                setNewUser({
                  ...newUser,
                  emailPrefix: makeEmailPrefix(event.target.value),
                })
              }
              autoComplete="off"
            />
            <span>{EMAIL_DOMAIN}</span>
          </div>

          <div className="password-field-lite">
            <input
              type={showCreatePassword ? "text" : "password"}
              name="new_user_secure_password"
              placeholder="Password"
              value={newUser.password}
              onChange={(event) =>
                setNewUser({ ...newUser, password: event.target.value })
              }
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowCreatePassword(!showCreatePassword)}
            >
              {showCreatePassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>

          <button type="submit" disabled={creatingUser}>
            {creatingUser ? "Creating..." : "Create User"}
          </button>
        </form>

        {message && <p className="access-message">{message}</p>}
      </section>

      <section className="access-list-card">
        <div className="section-title-row">
          <div>
            <h2>All Users</h2>
            <p>Only user accounts are shown here. Passwords are visible and can be changed.</p>
          </div>
          <FaUsers />
        </div>

        {loadingUsers ? (
          <div className="access-empty-state">
            <h3>Loading users...</h3>
            <p>Please wait while users are being loaded.</p>
          </div>
        ) : (
          <table className="access-detail-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Password / Reset</th>
                <th>Role</th>
                <th>Created</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {users.map((user) => {
                const isEditing = editingId === String(user.id);

                return (
                  <tr key={user.id}>
                    <td>
                      {isEditing ? (
                        <input
                          className="table-input"
                          value={editForm.name}
                          onChange={(event) =>
                            setEditForm({ ...editForm, name: event.target.value })
                          }
                        />
                      ) : (
                        user.name
                      )}
                    </td>

                    <td>
                      {isEditing ? (
                        <div className="table-email-edit">
                          <input
                            className="table-input"
                            value={editForm.emailPrefix}
                            onChange={(event) =>
                              setEditForm({
                                ...editForm,
                                emailPrefix: makeEmailPrefix(event.target.value),
                              })
                            }
                          />
                          <span>{EMAIL_DOMAIN}</span>
                        </div>
                      ) : (
                        user.email
                      )}
                    </td>

                    <td>
                      {isEditing ? (
                        <div className="table-password-edit">
                          <input
                            className="table-input"
                            type={showEditPassword ? "text" : "password"}
                            placeholder="Enter new password"
                            value={editForm.password}
                            onChange={(event) =>
                              setEditForm({ ...editForm, password: event.target.value })
                            }
                          />
                          <button
                            type="button"
                            onClick={() => setShowEditPassword(!showEditPassword)}
                          >
                            {showEditPassword ? <FaEyeSlash /> : <FaEye />}
                          </button>
                        </div>
                      ) : (
                        user.passwordPlain || "Not available — reset to set"
                      )}
                    </td>

                    <td>
                      <span className="access-active-pill">{user.role}</span>
                    </td>

                    <td>
                      {user.createdAt
                        ? new Date(user.createdAt).toLocaleDateString()
                        : "-"}
                    </td>

                    <td>
                      {isEditing ? (
                        <div className="table-actions">
                          <button
                            type="button"
                            className="table-save-btn"
                            onClick={() => handleUpdateUser(user.id)}
                          >
                            <FaSave />
                            Save
                          </button>

                          <button
                            type="button"
                            className="table-delete-btn"
                            onClick={cancelEdit}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="table-actions">
                          <button
                            type="button"
                            className="table-edit-btn"
                            onClick={() => startEdit(user)}
                          >
                            <FaEdit />
                            Edit
                          </button>

                          <button
                            type="button"
                            className="table-delete-btn"
                            onClick={() => setDeleteUser(user)}
                          >
                            <FaTrash />
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {showAdminPopup && (
        <div className="confirm-overlay">
          <form className="confirm-box admin-settings-box" onSubmit={handleUpdateAdminProfile}>
            <h3>Admin Settings</h3>
            <p>Update your admin name, email address, or password.</p>

            <input
              type="text"
              placeholder="Admin name"
              value={adminForm.name}
              onChange={(event) =>
                setAdminForm({ ...adminForm, name: event.target.value })
              }
            />

            <input
              type="email"
              placeholder="Admin email"
              value={adminForm.email}
              onChange={(event) =>
                setAdminForm({ ...adminForm, email: event.target.value })
              }
            />

            <div className="password-field-lite admin-password-field">
              <input
                type={showAdminPassword ? "text" : "password"}
                placeholder="New password"
                value={adminForm.password}
                onChange={(event) =>
                  setAdminForm({ ...adminForm, password: event.target.value })
                }
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowAdminPassword(!showAdminPassword)}
              >
                {showAdminPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>

            <div className="confirm-actions">
              <button type="button" onClick={() => setShowAdminPopup(false)}>
                Cancel
              </button>
              <button type="submit" className="save-admin-btn">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteUser && (
        <div className="confirm-overlay">
          <div className="confirm-box">
            <h3>Delete User?</h3>
            <p>
              Are you sure you want to delete <strong>{deleteUser.name}</strong>?
              This action cannot be undone.
            </p>

            <div className="confirm-actions">
              <button type="button" onClick={() => setDeleteUser(null)}>
                Cancel
              </button>
              <button type="button" className="danger" onClick={handleDeleteUser}>
                Delete User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UsersManagement;