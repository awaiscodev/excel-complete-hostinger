import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
	FaArrowLeft,
	FaClipboardList,
	FaEdit,
	FaEye,
	FaEyeSlash,
	FaFileExcel,
	FaPlus,
	FaSave,
	FaShieldAlt,
	FaTimes,
	FaTrash,
	FaUserCheck,
	FaUserCircle,
	FaUserPlus,
	FaUsers,
} from "react-icons/fa";
import "./AdminAudit.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
const EMAIL_DOMAIN = "@gmail.com";

const roleLabel = (role) => {
	if (role === "super_admin") return "Super Admin";
	if (role === "admin") return "Admin";
	return "User";
};

export default function AdminAudit() {
	const savedUser = JSON.parse(localStorage.getItem("user") || "{}");
	const [currentUser, setCurrentUser] = useState(savedUser);
	const [loading, setLoading] = useState(true);
	const [creatingAdmin, setCreatingAdmin] = useState(false);
	const [savingProfile, setSavingProfile] = useState(false);
	const [savingAdminId, setSavingAdminId] = useState("");
	const [deletingAdminId, setDeletingAdminId] = useState("");
	const [error, setError] = useState("");
	const [message, setMessage] = useState("");
	const [profileMessage, setProfileMessage] = useState("");
	const [adminEditMessage, setAdminEditMessage] = useState("");
	const [deleteAdminTarget, setDeleteAdminTarget] = useState(null);
	const [report, setReport] = useState([]);
	const [showPassword, setShowPassword] = useState(false);
	const [showProfile, setShowProfile] = useState(false);
	const [showProfilePassword, setShowProfilePassword] = useState(false);
	const [showEditPassword, setShowEditPassword] = useState(false);
	const [editingAdminId, setEditingAdminId] = useState("");
	const [adminForm, setAdminForm] = useState({ name: "", emailPrefix: "", password: "" });
	const [profileForm, setProfileForm] = useState({ name: savedUser.name || "", password: "" });
	const [editAdminForm, setEditAdminForm] = useState({ name: "", emailPrefix: "", password: "" });

	const getToken = () =>
		localStorage.getItem("token") || localStorage.getItem("authToken") || "";

	const makeEmailPrefix = (value) =>
		String(value || "")
			.toLowerCase()
			.trim()
			.replace(/@.*$/, "")
			.replace(/[^a-z0-9]+/g, ".")
			.replace(/^\.+|\.+$/g, "");

	const getEmailPrefix = (email) => String(email || "").replace(EMAIL_DOMAIN, "");

	const handleAuthProblem = (status, fallback) => {
		if (status === 401) {
			return "Your login session has expired. Please logout and login again as Super Admin.";
		}
		return fallback;
	};

	const loadReport = async () => {
		try {
			setLoading(true);
			setError("");

			const token = getToken();
			const res = await fetch(`${API_BASE_URL}/api/users/admin-audit`, {
				headers: token ? { Authorization: `Bearer ${token}` } : {},
			});

			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				throw new Error(handleAuthProblem(res.status, data.message || "Audit report could not be loaded."));
			}

			setReport(Array.isArray(data.report) ? data.report : []);
		} catch (e) {
			setError(e.message || "Something went wrong.");
			setReport([]);
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		loadReport();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const totals = useMemo(() => {
		return report.reduce(
			(acc, item) => {
				if (item?.admin?.role !== "super_admin") acc.admins += 1;
				acc.users += Number(item?.counts?.usersCreated || 0);
				acc.sheets += Number(item?.counts?.sheetsUploaded || 0);
				acc.access += Number(item?.counts?.sheetAccessGranted || 0);
				acc.untrackedAccess += Number(item?.counts?.untrackedSheetAccess || 0);
				return acc;
			},
			{ admins: 0, users: 0, sheets: 0, access: 0, untrackedAccess: 0 },
		);
	}, [report]);

	const handleAdminNameChange = (event) => {
		const name = event.target.value;
		setAdminForm((prev) => ({ ...prev, name, emailPrefix: makeEmailPrefix(name) }));
	};

	const handleCreateAdmin = async (event) => {
		event.preventDefault();
		const name = adminForm.name.trim();
		const emailPrefix = makeEmailPrefix(adminForm.emailPrefix);
		const password = adminForm.password;

		setMessage("");
		setError("");

		if (!name || !emailPrefix || !password) {
			setMessage("Admin name, email username, and password are required.");
			return;
		}

		if (password.length < 6) {
			setMessage("Password must be at least 6 characters long.");
			return;
		}

		try {
			setCreatingAdmin(true);
			const token = getToken();
			const response = await fetch(`${API_BASE_URL}/api/users`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					...(token ? { Authorization: `Bearer ${token}` } : {}),
				},
				body: JSON.stringify({ name, emailPrefix, password, role: "admin" }),
			});

			const data = await response.json().catch(() => ({}));
			if (!response.ok) {
				setMessage(handleAuthProblem(response.status, data.message || "Admin could not be created."));
				return;
			}

			setMessage("Admin created successfully.");
			setAdminForm({ name: "", emailPrefix: "", password: "" });
			setShowPassword(false);
			loadReport();
		} catch {
			setMessage("Could not connect to the server.");
		} finally {
			setCreatingAdmin(false);
		}
	};

	const handleUpdateProfile = async (event) => {
		event.preventDefault();
		setProfileMessage("");
		const name = profileForm.name.trim();
		const password = profileForm.password;

		if (!name) {
			setProfileMessage("Name is required.");
			return;
		}

		if (password && password.length < 6) {
			setProfileMessage("Password must be at least 6 characters long.");
			return;
		}

		try {
			setSavingProfile(true);
			const token = getToken();
			const response = await fetch(`${API_BASE_URL}/api/users/profile`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
					...(token ? { Authorization: `Bearer ${token}` } : {}),
				},
				body: JSON.stringify({ name, password }),
			});

			const data = await response.json().catch(() => ({}));
			if (!response.ok) {
				setProfileMessage(handleAuthProblem(response.status, data.message || "Profile could not be updated."));
				return;
			}

			const updatedUser = { ...currentUser, ...data.user };
			localStorage.setItem("user", JSON.stringify(updatedUser));
			setCurrentUser(updatedUser);
			setProfileForm({ name: updatedUser.name || "", password: "" });
			setProfileMessage("Profile updated successfully.");
			setShowProfilePassword(false);
		} catch {
			setProfileMessage("Could not connect to the server.");
		} finally {
			setSavingProfile(false);
		}
	};

	const startEditAdmin = (admin) => {
		setEditingAdminId(String(admin.id));
		setEditAdminForm({ name: admin.name || "", emailPrefix: getEmailPrefix(admin.email), password: admin.passwordPlain || "" });
		setAdminEditMessage("");
		setShowEditPassword(false);
	};

	const cancelEditAdmin = () => {
		setEditingAdminId("");
		setEditAdminForm({ name: "", emailPrefix: "", password: "" });
		setAdminEditMessage("");
		setShowEditPassword(false);
	};

	const handleUpdateAdmin = async (adminId) => {
		const name = editAdminForm.name.trim();
		const emailPrefix = makeEmailPrefix(editAdminForm.emailPrefix);
		const password = editAdminForm.password;

		setAdminEditMessage("");

		if (!name || !emailPrefix) {
			setAdminEditMessage("Admin name and email username are required.");
			return;
		}

		if (password && password.length < 6) {
			setAdminEditMessage("Password must be at least 6 characters long.");
			return;
		}

		try {
			setSavingAdminId(String(adminId));
			const token = getToken();
			const response = await fetch(`${API_BASE_URL}/api/users/${adminId}`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
					...(token ? { Authorization: `Bearer ${token}` } : {}),
				},
				body: JSON.stringify({ name, emailPrefix, password }),
			});

			const data = await response.json().catch(() => ({}));
			if (!response.ok) {
				setAdminEditMessage(handleAuthProblem(response.status, data.message || "Admin could not be updated."));
				return;
			}

			setAdminEditMessage("Admin updated successfully.");
			cancelEditAdmin();
			loadReport();
		} catch {
			setAdminEditMessage("Could not connect to the server.");
		} finally {
			setSavingAdminId("");
		}
	};


	const handleDeleteAdmin = async () => {
		if (!deleteAdminTarget) return;
		setAdminEditMessage("");

		try {
			setDeletingAdminId(String(deleteAdminTarget.id));
			const token = getToken();
			const response = await fetch(`${API_BASE_URL}/api/users/${deleteAdminTarget.id}`, {
				method: "DELETE",
				headers: token ? { Authorization: `Bearer ${token}` } : {},
			});

			const data = await response.json().catch(() => ({}));
			if (!response.ok) {
				setAdminEditMessage(handleAuthProblem(response.status, data.message || "Admin could not be deleted."));
				return;
			}

			setAdminEditMessage("Admin deleted successfully.");
			setDeleteAdminTarget(null);
			loadReport();
		} catch {
			setAdminEditMessage("Could not connect to the server.");
		} finally {
			setDeletingAdminId("");
		}
	};

	return (
		<div className="audit-page audit-pro-page">
			<div className="audit-top-actions">
				<Link to="/dashboard" className="audit-back">
					<FaArrowLeft /> Back to Dashboard
				</Link>

				<button type="button" className="audit-profile-btn" onClick={() => setShowProfile(true)}>
					<FaUserCircle />
					<span>{currentUser.name || "Super Admin"}</span>
				</button>
			</div>

			{showProfile && (
				<div className="audit-modal-backdrop" onClick={() => setShowProfile(false)}>
					<div className="audit-profile-modal" onClick={(event) => event.stopPropagation()}>
						<div className="audit-modal-head">
							<div>
								<span>Profile Settings</span>
								<h2>Update your Super Admin profile</h2>
							</div>
							<button type="button" onClick={() => setShowProfile(false)}><FaTimes /></button>
						</div>

						<form className="audit-profile-form" onSubmit={handleUpdateProfile}>
							<label>
								<span>Name</span>
								<input
									type="text"
									value={profileForm.name}
									onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })}
								/>
							</label>

							<label>
								<span>Password / reset password</span>
								<div className="audit-password-field">
									<input
										type={showProfilePassword ? "text" : "password"}
										placeholder="Enter new password to change"
										value={profileForm.password}
										onChange={(event) => setProfileForm({ ...profileForm, password: event.target.value })}
									/>
									<button type="button" onClick={() => setShowProfilePassword((value) => !value)}>
										{showProfilePassword ? <FaEyeSlash /> : <FaEye />}
									</button>
								</div>
							</label>

							<button type="submit" className="audit-primary-btn" disabled={savingProfile}>
								<FaSave /> {savingProfile ? "Saving..." : "Save Profile"}
							</button>
							{profileMessage && <p className="audit-message">{profileMessage}</p>}
						</form>
					</div>
				</div>
			)}

			<header className="audit-pro-hero">
				<div className="audit-hero-glow" />
				<div className="audit-hero-content">
					<span className="audit-kicker">
						<FaShieldAlt /> Super Admin Control
					</span>
					<h1>Admin Audit</h1>
					<p>
						Create admins, review admin activity, and see which user has been granted access to each sheet.
					</p>
				</div>

				<div className="audit-hero-metrics">
					<div>
						<span>Admins</span>
						<strong>{loading ? "..." : totals.admins}</strong>
					</div>
					<div>
						<span>Access</span>
						<strong>{loading ? "..." : totals.access}</strong>
					</div>
				</div>
			</header>

			<section className="audit-command-card">
				<span className="audit-section-chip">
					<FaPlus /> Create a new admin account
				</span>

				<form className="audit-command-form" onSubmit={handleCreateAdmin} autoComplete="off">
					<label>
						<span>Admin name</span>
						<input
							type="text"
							placeholder="Example: Ali Khan"
							value={adminForm.name}
							onChange={handleAdminNameChange}
							autoComplete="off"
						/>
					</label>

					<label>
						<span>Email username</span>
						<div className="audit-email-field">
							<input
								type="text"
								placeholder="ali.khan"
								value={adminForm.emailPrefix}
								onChange={(event) =>
									setAdminForm({ ...adminForm, emailPrefix: makeEmailPrefix(event.target.value) })
								}
								autoComplete="off"
							/>
							<span>{EMAIL_DOMAIN}</span>
						</div>
					</label>

					<label>
						<span>Password</span>
						<div className="audit-password-field">
							<input
								type={showPassword ? "text" : "password"}
								placeholder="Strong password"
								value={adminForm.password}
								onChange={(event) => setAdminForm({ ...adminForm, password: event.target.value })}
								autoComplete="new-password"
							/>
							<button type="button" onClick={() => setShowPassword((value) => !value)}>
								{showPassword ? <FaEyeSlash /> : <FaEye />}
							</button>
						</div>
					</label>

					<button type="submit" disabled={creatingAdmin} className="audit-primary-btn">
						<FaUserPlus /> {creatingAdmin ? "Creating admin..." : "Create Admin"}
					</button>
					{message && <p className="audit-message">{message}</p>}
				</form>
			</section>

			<section className="audit-pro-stats">
				<div className="audit-stat-card blue">
					<span>Total Admins</span>
					<strong>{loading ? "..." : totals.admins}</strong>
					<small>Active admin accounts in the system</small>
				</div>
				<div className="audit-stat-card purple">
					<span>Users Created</span>
					<strong>{loading ? "..." : totals.users}</strong>
					<small>Users created by admins</small>
				</div>
				<div className="audit-stat-card green">
					<span>Sheets Uploaded</span>
					<strong>{loading ? "..." : totals.sheets}</strong>
					<small>Sheets uploaded by admins</small>
				</div>
				<div className="audit-stat-card orange">
					<span>Sheet Access Given</span>
					<strong>{loading ? "..." : totals.access}</strong>
					<small>Tracked access records</small>
				</div>
			</section>

			{adminEditMessage && <div className="audit-edit-message">{adminEditMessage}</div>}
			{error && <div className="audit-alert">{error}</div>}

			{loading ? (
				<div className="audit-loading-card">
					<div className="audit-spinner" />
					<span>Loading audit data...</span>
				</div>
			) : error ? (
				<div className="audit-empty-card">
					<h2>Audit report could not be opened</h2>
					<p>If you are signed in as Super Admin and still see this message, check the role on the backend.</p>
				</div>
			) : report.length === 0 ? (
				<div className="audit-empty-card">No admin records found yet.</div>
			) : (
				<div className="audit-admin-grid">
					{report.map((item) => {
						const isEditing = editingAdminId === String(item.admin.id);

						return (
							<article className="audit-admin-card" key={item.admin.id}>
								<div className="audit-admin-top">
									<div className="audit-avatar">{item.admin.name?.charAt(0)?.toUpperCase() || "A"}</div>
									<div>
										<h2>{item.admin.name}</h2>
										<p>{item.admin.email}</p>
									</div>
									<span className="audit-role-pill">{roleLabel(item.admin.role)}</span>
									{item.admin.role !== "super_admin" && (
										<div className="audit-admin-actions">
											<button type="button" className="audit-edit-admin-btn" onClick={() => startEditAdmin(item.admin)}>
												<FaEdit /> Edit
											</button>
											<button
												type="button"
												className="audit-delete-admin-btn"
												onClick={() => setDeleteAdminTarget(item.admin)}
												disabled={deletingAdminId === String(item.admin.id)}
											>
												<FaTrash /> {deletingAdminId === String(item.admin.id) ? "Deleting..." : "Delete"}
											</button>
										</div>
									)}
								</div>

								{isEditing && (
									<div className="audit-edit-admin-panel">
										<label>
											<span>Admin name</span>
											<input value={editAdminForm.name} onChange={(event) => setEditAdminForm({ ...editAdminForm, name: event.target.value })} />
										</label>
										<label>
											<span>Email username</span>
											<div className="audit-email-field">
												<input value={editAdminForm.emailPrefix} onChange={(event) => setEditAdminForm({ ...editAdminForm, emailPrefix: makeEmailPrefix(event.target.value) })} />
												<span>{EMAIL_DOMAIN}</span>
											</div>
										</label>
										<label>
											<span>Password / reset password</span>
											<div className="audit-password-field">
												<input
													type={showEditPassword ? "text" : "password"}
													placeholder="Enter new password to change"
													value={editAdminForm.password}
													onChange={(event) => setEditAdminForm({ ...editAdminForm, password: event.target.value })}
												/>
												<button type="button" onClick={() => setShowEditPassword((value) => !value)}>{showEditPassword ? <FaEyeSlash /> : <FaEye />}</button>
											</div>
										</label>
										<div className="audit-edit-actions">
											<button type="button" className="audit-save-btn" onClick={() => handleUpdateAdmin(item.admin.id)} disabled={savingAdminId === String(item.admin.id)}>
												<FaSave /> {savingAdminId === String(item.admin.id) ? "Saving..." : "Save Admin"}
											</button>
											<button type="button" className="audit-cancel-btn" onClick={cancelEditAdmin}><FaTimes /> Cancel</button>
										</div>
									</div>
								)}

								<div className="audit-mini-stats">
									<span><FaUsers /> Users {item.counts.usersCreated}</span>
									<span><FaFileExcel /> Sheets {item.counts.sheetsUploaded}</span>
									<span><FaUserCheck /> Access {item.counts.sheetAccessGranted}</span>
								</div>

								<div className="audit-info-grid">
									<div className="audit-info-panel">
										<div className="audit-panel-title">
											<FaUsers /> Users Created
										</div>
										{item.usersCreated?.length ? (
											<ul className="audit-clean-list">
												{item.usersCreated.map((u) => (
													<li key={u.id}>
														<strong>{u.name}</strong>
														<span>{u.email}</span>
														<em>{roleLabel(u.role)}</em>
													</li>
												))}
											</ul>
										) : (
											<p className="audit-soft-text">This admin has not created any users yet.</p>
										)}
									</div>

									<div className="audit-info-panel">
										<div className="audit-panel-title">
											<FaFileExcel /> Sheets Uploaded
										</div>
										{item.sheetsUploaded?.length ? (
											<ul className="audit-clean-list sheet-list">
												{item.sheetsUploaded.map((s) => (
													<li key={s.id}>
														<strong>{s.name}</strong>
														<span>Sheet ID: {s.id}</span>
													</li>
												))}
											</ul>
										) : (
											<p className="audit-soft-text">This admin has not uploaded any sheets yet.</p>
										)}
									</div>

									<div className="audit-info-panel access-panel">
										<div className="audit-panel-title">
											<FaUserCheck /> Sheet Access Given
										</div>
										{item.sheetAccessGranted?.length ? (
											<ul className="audit-access-timeline">
												{item.sheetAccessGranted.map((access) => (
													<li key={access.id}>
														<div className="timeline-dot" />
														<div>
															<strong>{access.user?.name || "User"}</strong>
															<span>{access.user?.email || "Email not found"}</span>
															<p>Sheet: <b>{access.sheet?.name || "Deleted sheet"}</b>{access.sheet?.id ? ` (ID: ${access.sheet.id})` : ""}</p>
														</div>
													</li>
												))}
											</ul>
										) : (
											<p className="audit-soft-text">No newly tracked access has been granted yet.</p>
										)}

										{item.untrackedSheetAccess?.length ? (
											<div className="audit-old-records">
												<h4>Old access records</h4>
												<p>These records already existed in the database, so the exact admin was not tracked.</p>
												<ul>
													{item.untrackedSheetAccess.map((access) => (
														<li key={access.id}>
															{access.user?.name || "User"} has access to {access.sheet?.name || "Sheet"}.
														</li>
													))}
												</ul>
											</div>
										) : null}
									</div>
								</div>
							</article>
						);
					})}
				</div>
			)}

			{deleteAdminTarget && (
				<div className="audit-modal-backdrop" onClick={() => setDeleteAdminTarget(null)}>
					<div className="audit-delete-modal" onClick={(event) => event.stopPropagation()}>
						<div className="audit-delete-icon"><FaTrash /></div>
						<h2>Delete admin?</h2>
						<p>
							Are you sure you want to delete <strong>{deleteAdminTarget.name}</strong>? This action cannot be undone.
						</p>
						<div className="audit-delete-actions">
							<button type="button" className="audit-cancel-btn" onClick={() => setDeleteAdminTarget(null)} disabled={Boolean(deletingAdminId)}>Cancel</button>
							<button type="button" className="audit-danger-btn" onClick={handleDeleteAdmin} disabled={Boolean(deletingAdminId)}>
								{deletingAdminId ? "Deleting..." : "Delete Admin"}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
