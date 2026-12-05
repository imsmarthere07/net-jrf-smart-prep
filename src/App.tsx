import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { AppProvider } from './context/AppContext';
import { hasAuthCallbackInUrl } from './lib/authCallback';
import { AdminPortal } from './pages/admin/AdminPortal';
import { AdminLoginPage, AuthCallbackPage, LegalPage, ResetPasswordPage } from './pages/public/AuthPages';
import { LandingPage } from './pages/public/LandingPage';
import { AITeacherPage } from './pages/student/AITeacherPage';
import { DailyNotesPage } from './pages/student/DailyNotesPage';
import { ExamResultPage } from './pages/student/ExamResultPage';
import { ExamRunnerPage } from './pages/student/ExamRunnerPage';
import { MockTestsPage } from './pages/student/MockTestsPage';
import { MotivationHubPage } from './pages/student/MotivationHubPage';
import { MyLearningPage, MyProfilePage } from './pages/student/MyLearningAndProfile';
import { MyPerformancePage } from './pages/student/MyPerformancePage';
import { PaperLearningPage } from './pages/student/PaperLearningPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { YouTubeHubPage } from './pages/student/YouTubeHubPage';

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <>{children}</>;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={<Navigate to="/app" replace />} />
    <Route path="/admin/login" element={<AdminLoginPage />} />
    <Route path="/auth/callback" element={<AuthCallbackPage />} />
    <Route path="/register" element={<Navigate to="/app" replace />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
    <Route path="/privacy" element={<LegalPage type="privacy" />} />
    <Route path="/terms" element={<LegalPage type="terms" />} />

    <Route
      path="/app"
      element={
        <RequireAuth>
          <AppShell />
        </RequireAuth>
      }
    >
      <Route index element={<StudentDashboard />} />
      <Route path="learning" element={<MyLearningPage />} />
      <Route path="paper-1" element={<PaperLearningPage paperType="paper_1" />} />
      <Route path="paper-2" element={<PaperLearningPage paperType="paper_2" />} />
      <Route path="tests" element={<MockTestsPage />} />
      <Route path="results/:attemptId" element={<ExamResultPage />} />
      <Route path="notes" element={<DailyNotesPage />} />
      <Route path="videos" element={<YouTubeHubPage />} />
      <Route path="motivation" element={<MotivationHubPage />} />
      <Route path="ai-teacher" element={<AITeacherPage />} />
      <Route path="performance" element={<MyPerformancePage />} />
      <Route path="profile" element={<MyProfilePage />} />
    </Route>

    <Route
      path="/exam/:examId"
      element={
        <RequireAuth>
          <ExamRunnerPage />
        </RequireAuth>
      }
    />

    <Route path="/admin/*" element={<AdminPortal />} />
    <Route
      path="*"
      element={
        typeof window !== 'undefined' && hasAuthCallbackInUrl(window.location.search, window.location.hash) ? (
          <AuthCallbackPage />
        ) : (
          <Navigate to="/" replace />
        )
      }
    />
  </Routes>
);

export function App() {
  return (
    <AppProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </AppProvider>
  );
}

export default App;
