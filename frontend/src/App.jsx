import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";

import Login from "./pages/auth/Login";

import DashboardLayout from "./pages/dashboard/DashboardLayout";
import Dashboard from "./pages/dashboard/Dashboard";

import SheetsList from "./pages/sheets/SheetsList";
import SheetDetail from "./pages/sheets/SheetDetail";
import UploadSheet from "./pages/sheets/UploadSheet";

import UsersManagement from "./pages/access/UsersManagement";
import AccessManagement from "./pages/access/AccessManagement";

import IPLookup from "./pages/ipLookup/IPLookup";
import BulkIPLookup from "./pages/bulkIPLookup/BulkIPLookup";

import IPLink from "./pages/ipLink/IPLink";
import BulkLinkLookup from "./pages/bulkLinkLookup/BulkLinkLookup";

import UserAgents from "./pages/userAgents/UserAgents";
import MyUserAgents from "./pages/myUserAgents/MyUserAgents";
import UserWork from "./pages/userWork/UserWork";

import IPLogs from "./pages/ipLogs/IPLogs";
import IPKeyChanger from "./pages/ipKeys/IPKeyChanger";

import AdminAudit from "./pages/adminAudit/AdminAudit";

// Clean page (no sidebar/header)
import RowStatus from "./pages/sheets/RowStatus";

function PrivateRoute({ children }) {
  const token = localStorage.getItem("token") || localStorage.getItem("authToken");
  return token ? children : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <Router>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Login />} />

        {/* Clean Row Status page */}
        <Route
          path="/row-status/:sheetId/:rowId"
          element={
            <PrivateRoute>
              <RowStatus />
            </PrivateRoute>
          }
        />

        {/* Dashboard Layout */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <DashboardLayout />
            </PrivateRoute>
          }
        >
          <Route index element={<Dashboard />} />

          <Route path="sheets" element={<SheetsList />} />
          <Route path="sheets/:id" element={<SheetDetail />} />

          <Route path="upload" element={<UploadSheet />} />

          <Route path="users" element={<UsersManagement />} />
          <Route path="access" element={<AccessManagement />} />

          <Route path="ip-lookup" element={<IPLookup />} />
          <Route path="bulk-ip-lookup" element={<BulkIPLookup />} />

          <Route path="ip-link" element={<IPLink />} />
          <Route path="bulk-link-lookup" element={<BulkLinkLookup />} />

          <Route path="user-agents" element={<UserAgents />} />
          <Route path="my-user-agents" element={<MyUserAgents />} />
          <Route path="user-work" element={<UserWork />} />

          <Route path="ip-logs" element={<IPLogs />} />
          <Route path="ip-key-changer" element={<IPKeyChanger />} />

          <Route path="admin-audit" element={<AdminAudit />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </Router>
  );
}