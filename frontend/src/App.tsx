import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { LoginPage } from './pages/LoginPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminEmployeesPage } from './pages/admin/AdminEmployeesPage';
import { AdminAttendancePage } from './pages/admin/AdminAttendancePage';
import { AdminLeavesPage } from './pages/admin/AdminLeavesPage';
import { AdminPayrollPage } from './pages/admin/AdminPayrollPage';
import { AdminAdvancesPage } from './pages/admin/AdminAdvancesPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { EmployeeHomePage } from './pages/employee/EmployeeHomePage';
import { EmployeeAttendancePage } from './pages/employee/EmployeeAttendancePage';
import { EmployeeLeavesPage } from './pages/employee/EmployeeLeavesPage';
import { EmployeeSalaryPage } from './pages/employee/EmployeeSalaryPage';
import { EmployeePaymentsPage } from './pages/employee/EmployeePaymentsPage';
import { EmployeeProfilePage } from './pages/employee/EmployeeProfilePage';

const ProtectedRoute: React.FC<{
  role: 'ADMIN' | 'EMPLOYEE';
  children: React.ReactNode;
}> = ({ role, children }) => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/employee'} replace />;
  }
  return <DashboardLayout>{children}</DashboardLayout>;
};

const RootRedirect: React.FC = () => {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/employee'} replace />;
};

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<RootRedirect />} />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminOverviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/employees"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminEmployeesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/attendance"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminAttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/leaves"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminLeavesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/payroll"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminPayrollPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/advances"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminAdvancesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/notifications"
              element={
                <ProtectedRoute role="ADMIN">
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute role="ADMIN">
                  <AdminSettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Employee Routes */}
            <Route
              path="/employee"
              element={
                <ProtectedRoute role="EMPLOYEE">
                  <EmployeeHomePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employee/attendance"
              element={
                <ProtectedRoute role="EMPLOYEE">
                  <EmployeeAttendancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employee/leaves"
              element={
                <ProtectedRoute role="EMPLOYEE">
                  <EmployeeLeavesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employee/salary"
              element={
                <ProtectedRoute role="EMPLOYEE">
                  <EmployeeSalaryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employee/payments"
              element={
                <ProtectedRoute role="EMPLOYEE">
                  <EmployeePaymentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employee/profile"
              element={
                <ProtectedRoute role="EMPLOYEE">
                  <EmployeeProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/employee/notifications"
              element={
                <ProtectedRoute role="EMPLOYEE">
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
