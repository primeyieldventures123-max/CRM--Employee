import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { checkAndApplyOtaUpdate } from './lib/otaUpdater';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { LoginPage } from './pages/LoginPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminEmployeesPage } from './pages/admin/AdminEmployeesPage';
import { AdminAttendancePage } from './pages/admin/AdminAttendancePage';
import { AdminLeavesPage } from './pages/admin/AdminLeavesPage';
import { AdminPayrollHubPage } from './pages/admin/AdminPayrollHubPage';
import { AdminPaymentHistoryPage } from './pages/admin/AdminPaymentHistoryPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminProfilePage } from './pages/admin/AdminProfilePage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <DashboardLayout>{children}</DashboardLayout>;
};

export function App() {
  useEffect(() => {
    checkAndApplyOtaUpdate();
  }, []);

  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<Navigate to="/admin" replace />} />
            <Route path="/admin" element={<AdminRoute><AdminOverviewPage /></AdminRoute>} />
            <Route path="/admin/employees" element={<AdminRoute><AdminEmployeesPage /></AdminRoute>} />
            <Route path="/admin/attendance" element={<AdminRoute><AdminAttendancePage /></AdminRoute>} />
            <Route path="/admin/leaves" element={<AdminRoute><AdminLeavesPage /></AdminRoute>} />
            <Route path="/admin/payroll" element={<AdminRoute><AdminPayrollHubPage /></AdminRoute>} />
            <Route path="/admin/payments" element={<AdminRoute><AdminPaymentHistoryPage /></AdminRoute>} />
            <Route path="/admin/reports" element={<AdminRoute><AdminReportsPage /></AdminRoute>} />
            <Route path="/admin/settings" element={<AdminRoute><AdminSettingsPage /></AdminRoute>} />
            <Route path="/admin/profile" element={<AdminRoute><AdminProfilePage /></AdminRoute>} />
            <Route path="/admin/users" element={<AdminRoute><AdminUsersPage /></AdminRoute>} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
