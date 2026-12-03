import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { AuthPage } from './pages/auth/AuthPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';

import { FounderDashboardPage } from './pages/founder/FounderDashboardPage';
import { FounderOnboardingPage } from './pages/founder/FounderOnboardingPage';
import { AssessmentPage } from './pages/founder/AssessmentPage';
import { AssessmentResultsPage } from './pages/founder/AssessmentResultsPage';
import { ModulesPage } from './pages/founder/ModulesPage';
import { CoachDiscoveryPage } from './pages/founder/CoachDiscoveryPage';
import { CoachProfilePage } from './pages/founder/CoachProfilePage';
import { FounderSessionsPage } from './pages/founder/FounderSessionsPage';
import { GoalsPage } from './pages/founder/GoalsPage';
import { ProgressPage } from './pages/founder/ProgressPage';

import { CoachDashboardPage } from './pages/coach/CoachDashboardPage';
import { CoachOnboardingPage } from './pages/coach/CoachOnboardingPage';
import { CoachAvailabilityPage } from './pages/coach/CoachAvailabilityPage';
import { CoachSessionsWorkspacePage } from './pages/coach/CoachSessionsWorkspacePage';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminCoachesPage } from './pages/admin/AdminCoachesPage';
import { AdminAssessmentsPage } from './pages/admin/AdminAssessmentsPage';
import { AdminContentPage } from './pages/admin/AdminContentPage';
import { AdminSessionsPage } from './pages/admin/AdminSessionsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

function RootRedirect() {
  const { user, loading, getHomeRoute } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRoute(user.role)} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<AuthPage initialMode="login" />} />
            <Route path="/register" element={<AuthPage initialMode="register" />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Founder Routes */}
            <Route element={<ProtectedRoute allowedRoles={['founder']} />}>
              <Route path="/dashboard" element={<FounderDashboardPage />} />
              <Route path="/onboarding" element={<FounderOnboardingPage />} />
              <Route path="/assessment" element={<AssessmentPage />} />
              <Route path="/assessment/results" element={<AssessmentResultsPage />} />
              <Route path="/modules" element={<ModulesPage />} />
              <Route path="/coaches" element={<CoachDiscoveryPage />} />
              <Route path="/coaches/:userId" element={<CoachProfilePage />} />
              <Route path="/sessions" element={<FounderSessionsPage />} />
              <Route path="/goals" element={<GoalsPage />} />
              <Route path="/progress" element={<ProgressPage />} />
            </Route>

            {/* Coach Routes */}
            <Route element={<ProtectedRoute allowedRoles={['coach']} />}>
              <Route path="/coach/dashboard" element={<CoachDashboardPage />} />
              <Route path="/coach/onboarding" element={<CoachOnboardingPage />} />
              <Route path="/coach/availability" element={<CoachAvailabilityPage />} />
              <Route path="/coach/sessions" element={<CoachSessionsWorkspacePage />} />
            </Route>

            {/* Admin Routes */}
            <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/coaches" element={<AdminCoachesPage />} />
              <Route path="/admin/assessments" element={<AdminAssessmentsPage />} />
              <Route path="/admin/content" element={<AdminContentPage />} />
              <Route path="/admin/sessions" element={<AdminSessionsPage />} />
              <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
              <Route path="/admin/settings" element={<AdminSettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
