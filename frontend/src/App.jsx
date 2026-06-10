import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/auth/Login";
import Dashboard from "./pages/dashboard/Dashboard";
import DashboardLayout from "./pages/dashboard/DashboardLayout";
import SheetDetail from "./pages/sheets/SheetDetail";
import UploadSheet from "./pages/sheets/UploadSheet";
import SheetsList from "./pages/sheets/SheetsList";
import AccessManagement from "./pages/access/AccessManagement";
import UsersManagement from "./pages/access/UsersManagement";
import IPLookup from "./pages/ipLookup/IPLookup";
import IPLogs from "./pages/ipLogs/IPLogs";
import IPLink from "./pages/ipLink/IPLink";
import IPKeyChanger from "./pages/ipKeys/IPKeyChanger";
import BulkIPLookup from "./pages/bulkIPLookup/BulkIPLookup";
import BulkLinkLookup from "./pages/bulkLinkLookup/BulkLinkLookup";
import Exports from "./pages/dashboard/Exports";
import UserWork from "./pages/userWork/UserWork";
import ProtectedRoute from "./routes/ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="sheets" element={<SheetsList />} />
          <Route path="sheets/:id" element={<SheetDetail />} />
          <Route path="upload" element={<UploadSheet />} />
          <Route path="access" element={<AccessManagement />} />
          <Route path="users" element={<UsersManagement />} />
          <Route path="user-work" element={<UserWork />} />
          <Route path="ip-lookup" element={<IPLookup />} />
          <Route path="ip-link" element={<IPLink />} />
          <Route path="bulk-ip-lookup" element={<BulkIPLookup />} />
          <Route path="bulk-link-lookup" element={<BulkLinkLookup />} />
          <Route path="ip-key-changer" element={<IPKeyChanger />} />
          <Route path="ip-logs" element={<IPLogs />} />
          <Route path="exports" element={<Exports />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;