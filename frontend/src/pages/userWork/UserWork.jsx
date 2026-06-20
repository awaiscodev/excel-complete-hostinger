import { useEffect, useMemo, useState } from "react";
import { FaArrowLeft, FaCalendarAlt, FaSearch, FaTasks, FaUser } from "react-icons/fa";
import { Link } from "react-router-dom";
import "./UserWork.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

function getDateRange(filter, customFrom, customTo) {
  const now = new Date();
  const end = new Date();
  let start = new Date(0);

  if (filter === "today") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  if (filter === "yesterday") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    end.setFullYear(start.getFullYear(), start.getMonth(), start.getDate());
    end.setHours(23, 59, 59, 999);
  }

  if (filter === "lastWeek") {
    start = new Date();
    start.setDate(now.getDate() - 7);
  }

  if (filter === "thisWeek") {
    // Week starts Monday
    start = new Date(now);
    const day = (now.getDay() + 6) % 7; // Monday=0
    start.setDate(now.getDate() - day);
    start.setHours(0, 0, 0, 0);
  }

  if (filter === "lastMonth") {
    start = new Date();
    start.setMonth(now.getMonth() - 1);
  }

  if (filter === "thisMonth") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  if (filter === "last3Months") {
    start = new Date();
    start.setMonth(now.getMonth() - 3);
  }

  if (filter === "last6Months") {
    start = new Date();
    start.setMonth(now.getMonth() - 6);
  }

  if (filter === "custom") {
    start = customFrom ? new Date(customFrom) : new Date(0);
    end.setTime(customTo ? new Date(customTo).getTime() : now.getTime());
    end.setHours(23, 59, 59, 999);
  }

  return { start, end };
}

function UserWork() {
  const [stats, setStats] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState("all");
  const [dateFilter, setDateFilter] = useState("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [totalSheets, setTotalSheets] = useState(0);

  const getToken = () =>
    localStorage.getItem("token") || localStorage.getItem("authToken") || "";

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const token = getToken();

        const response = await fetch(`${API_BASE_URL}/api/sheets/admin/sheet-user-stats`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        const data = await response.json();

        setStats(Array.isArray(data?.stats) ? data.stats : []);
        setUsers(Array.isArray(data?.users) ? data.users : []);
        setTotalSheets(Number(data?.totalSheets || 0));
      } catch (error) {
        console.error("User work fetch error:", error);
        setStats([]);
        setUsers([]);
        setTotalSheets(0);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const filteredStats = useMemo(() => {
    const { start, end } = getDateRange(dateFilter, customFrom, customTo);

    return stats.filter((item) => {
      if (!item.checkedAt) return false;

      const itemDate = new Date(item.checkedAt);
      const matchDate = itemDate >= start && itemDate <= end;

      const matchUser =
        selectedUser === "all" || Number(selectedUser) === Number(item.checkedById);

      const text = `${item.checkedBy || ""} ${item.checkedByEmail || ""} ${item.sheetName || ""} ${item.status || ""} ${item.rowId || ""} ${item.rowData?.Field1 || ""} ${item.rowData?.Field2 || ""} ${item.rowData?.Field3 || ""}`.toLowerCase();

      return matchDate && matchUser && text.includes(search.toLowerCase());
    });
  }, [stats, dateFilter, customFrom, customTo, selectedUser, search]);

  const summary = useMemo(() => {
    return filteredStats.reduce(
      (acc, item) => {
        acc.total += 1;

        if (item.status === "checked") acc.checked += 1;
        else if (item.status === "invalid") acc.invalid += 1;
        else if (item.status === "skipped") acc.skipped += 1;
        else acc.pending += 1;

        return acc;
      },
      { total: 0, checked: 0, pending: 0, invalid: 0, skipped: 0 }
    );
  }, [filteredStats]);

  const selectedUserData = users.find((user) => Number(user.id) === Number(selectedUser));

  const sheetAccessSummary = useMemo(() => {
    if (selectedUser !== "all") {
      return {
        totalSheets: selectedUserData?.totalSheets ?? totalSheets,
        accessSheets: selectedUserData?.accessSheets ?? 0,
        workedSheets: selectedUserData?.workedSheets ?? 0,
      };
    }

    const uniqueAccessSheets = new Set();
    const uniqueWorkedSheets = new Set();

    stats.forEach((item) => {
      if (item.sheetId) uniqueWorkedSheets.add(item.sheetId);
    });

    users.forEach((user) => {
      if (user.role === "admin") return;
      for (let i = 0; i < Number(user.accessSheets || 0); i += 1) {
        uniqueAccessSheets.add(`${user.id}-${i}`);
      }
    });

    return {
      totalSheets,
      accessSheets: uniqueAccessSheets.size,
      workedSheets: uniqueWorkedSheets.size,
    };
  }, [selectedUser, selectedUserData, totalSheets, stats, users]);

  return (
    <div className="user-work-page">
      <div className="user-work-topbar">
        <Link to="/dashboard" className="user-work-back">
          <FaArrowLeft /> Back
        </Link>
      </div>

      <header className="user-work-header">
        <div>
          <span className="user-work-badge">Admin Panel</span>
          <h1>User Work</h1>
          <p>
            {selectedUser === "all"
              ? "Work activity for all users"
              : `Work activity for ${selectedUserData?.name || "selected user"}`}
          </p>
        </div>

        <div className="user-work-search">
          <FaSearch />
          <input
            type="text"
            placeholder="Search user, sheet, status..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </header>

      <section className="user-work-filters">
        <div className="filter-box">
          <FaUser />
          <select value={selectedUser} onChange={(event) => setSelectedUser(event.target.value)}>
            <option value="all">All Users</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email})
              </option>
            ))}
          </select>
        </div>

        <div className="filter-box">
          <FaCalendarAlt />
          <select value={dateFilter} onChange={(event) => setDateFilter(event.target.value)}>
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="thisWeek">This Week</option>
            <option value="lastWeek">Last Week</option>
            <option value="thisMonth">This Month</option>
            <option value="lastMonth">Last Month</option>
            <option value="last3Months">Last 3 Months</option>
            <option value="last6Months">Last 6 Months</option>
            <option value="all">All Time</option>
            <option value="custom">Date To Date</option>
          </select>
        </div>

        {dateFilter === "custom" && (
          <>
            <input
              className="date-input"
              type="date"
              value={customFrom}
              onChange={(event) => setCustomFrom(event.target.value)}
            />

            <input
              className="date-input"
              type="date"
              value={customTo}
              onChange={(event) => setCustomTo(event.target.value)}
            />
          </>
        )}
      </section>

      <section className="user-work-summary">
        <div className="summary-card">
          <span>Total Sheets</span>
          <strong>{sheetAccessSummary.totalSheets}</strong>
        </div>

        <div className="summary-card access">
          <span>Access Sheets</span>
          <strong>{sheetAccessSummary.accessSheets}</strong>
        </div>

        <div className="summary-card worked">
          <span>Worked Sheets</span>
          <strong>{sheetAccessSummary.workedSheets}</strong>
        </div>

        <div className="summary-card">
          <span>Total Work</span>
          <strong>{summary.total}</strong>
        </div>

        <div className="summary-card checked">
          <span>Checked</span>
          <strong>{summary.checked}</strong>
        </div>

        <div className="summary-card pending">
          <span>Pending</span>
          <strong>{summary.pending}</strong>
        </div>

        <div className="summary-card invalid">
          <span>Rejected</span>
          <strong>{summary.invalid}</strong>
        </div>

        <div className="summary-card skipped">
          <span>Skipped</span>
          <strong>{summary.skipped}</strong>
        </div>
      </section>

      <section className="user-work-card">
        <div className="user-work-title">
          <FaTasks />
          <h2>Work Activity</h2>
        </div>

        <div className="user-work-table-wrap">
          <table className="user-work-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Sheet</th>
                <th>Access Sheets</th>
                <th>Worked Sheets</th>
                <th>Row ID</th>
                <th>Status</th>
                <th>Updated At</th>
                <th>Field1</th>
                <th>Field2</th>
                <th>Field3</th>
              </tr>
            </thead>

            <tbody>
              {!loading &&
                filteredStats.map((item) => (
                  <tr key={`${item.sheetId}-${item.rowId}-${item.checkedAt}`}>
                    <td>{item.checkedBy || "-"}</td>
                    <td>{item.checkedByEmail || "-"}</td>
                    <td>{item.sheetName || "-"}</td>
                    <td>{item.accessSheets ?? "-"}</td>
                    <td>{item.workedSheets ?? "-"}</td>
                    <td>{item.rowId || "-"}</td>
                    <td>
                      <span className={`user-work-status ${item.status || "pending"}`}>
                        {item.status || "-"}
                      </span>
                    </td>
                    <td>{item.checkedAt ? new Date(item.checkedAt).toLocaleString() : "-"}</td>
                    <td>{item.rowData?.Field1 || item.rowData?.field1 || "-"}</td>
                    <td>{item.rowData?.Field2 || item.rowData?.field2 || "-"}</td>
                    <td>{item.rowData?.Field3 || item.rowData?.field3 || "-"}</td>
                  </tr>
                ))}

              {!loading && filteredStats.length === 0 && (
                <tr>
                  <td colSpan="11" className="user-work-empty">
                    No work activity found.
                  </td>
                </tr>
              )}

              {loading && (
                <tr>
                  <td colSpan="11" className="user-work-empty">
                    Loading user work...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default UserWork;