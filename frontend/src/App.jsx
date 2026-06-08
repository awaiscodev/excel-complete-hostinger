import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/auth/Login";
import Dashboard from "./pages/dashboard/Dashboard";
import SheetDetail from "./pages/sheets/SheetDetail";
import UploadSheet from "./pages/sheets/UploadSheet";
import SheetsList from "./pages/sheets/SheetsList";
import AccessManagement from "./pages/access/AccessManagement";
import UsersManagement from "./pages/access/UsersManagement";
import IPLookup from "./pages/ipLookup/IPLookup";
import IPLogs from "./pages/ipLogs/IPLogs";
import Exports from "./pages/dashboard/Exports";
import UserWork from "./pages/userWork/UserWork";
import ProtectedRoute from "./routes/ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<Login />} />

        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/dashboard/upload" element={<ProtectedRoute><UploadSheet /></ProtectedRoute>} />
        <Route path="/dashboard/sheets" element={<ProtectedRoute><SheetsList /></ProtectedRoute>} />
        <Route path="/dashboard/sheets/:id" element={<ProtectedRoute><SheetDetail /></ProtectedRoute>} />
        <Route path="/dashboard/access" element={<ProtectedRoute><AccessManagement /></ProtectedRoute>} />
        <Route path="/dashboard/access/users" element={<ProtectedRoute><UsersManagement /></ProtectedRoute>} />
        <Route path="/dashboard/ip-lookup" element={<ProtectedRoute><IPLookup /></ProtectedRoute>} />
        <Route path="/dashboard/ip-logs" element={<ProtectedRoute><IPLogs /></ProtectedRoute>} />
        <Route path="/dashboard/exports" element={<ProtectedRoute><Exports /></ProtectedRoute>} />
        <Route path="/dashboard/user-work" element={<ProtectedRoute><UserWork /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;