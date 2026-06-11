import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from './components/layout/DashboardLayout';
import Dashboard from './pages/Dashboard';
import Projects from './pages/Projects';
import Clients from './pages/Clients';
import UploadUpdate from './pages/UploadUpdate';
import ReportsHistory from './pages/ReportsHistory';
import ProjectDetails from './pages/ProjectDetails';
import Settings from './pages/Settings';
import SubscriptionCenter from './pages/SubscriptionCenter';
import HealthMonitor from './pages/HealthMonitor';
import RetryQueue from './pages/RetryQueue';
import Login from './pages/Login';
import ChangePassword from './pages/ChangePassword';
import Builders from './pages/Builders';
import Analytics from './pages/Analytics';
import WeeklyReports from './pages/WeeklyReports';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/layout/ProtectedRoute';

function AppRoutes() {
  const { user, logout } = useAuth();

  return (
    <Routes>
      {/* Public Route */}
      <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />

      {/* Protected Routes */}
      <Route element={<ProtectedRoute />}>
        <Route path="/change-password" element={<ChangePassword />} />
        
        <Route element={<DashboardLayout onLogout={logout} />}>
          <Route index element={<Dashboard />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:projectId" element={<ProjectDetails />} />
          <Route path="clients" element={<Clients />} />
          <Route path="upload" element={<UploadUpdate />} />
          <Route path="reports" element={<ReportsHistory />} />
          <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BUILDER']} />}>
            <Route path="weekly-reports" element={<WeeklyReports />} />
          </Route>
          <Route path="subscription" element={<SubscriptionCenter />} />
          <Route path="settings" element={<Settings />} />
          
          {/* Admin Only Route */}
          <Route element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']} />}>
            <Route path="builders" element={<Builders />} />
            <Route path="health" element={<HealthMonitor />} />
            <Route path="retry-queue" element={<RetryQueue />} />
            <Route path="analytics" element={<Analytics />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
