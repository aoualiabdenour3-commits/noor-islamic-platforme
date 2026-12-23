import { lazy, Suspense } from "react";
import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";
import { AppProvider } from "./contexts/AppContext";
import { AppShell } from "./components/Shell";
import QuranPage from "./pages/QuranPage";
import ReaderPage from "./pages/ReaderPage";
import LearnPage from "./pages/LearnPage";
import PrayerPage from "./pages/PrayerPage";
import RecitationsPage from "./pages/RecitationsPage";
import LandingPage from "./pages/LandingPage";
import NotFoundPage from "./pages/NotFoundPage";
import PageMeta from "./components/PageMeta";
import PrivacyPage from "./pages/PrivacyPage";
import { LanguageProvider } from "./i18n/LanguageContext";
import { AuthProvider } from "./contexts/AuthContext";
import AuthPage from "./pages/AuthPage";
import AccountPage from "./pages/AccountPage";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import AdminContentPage from "./pages/AdminContentPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import AdminCategoriesPage from "./pages/AdminCategoriesPage";
import AdminQuranPage from "./pages/AdminQuranPage";
import AdminLogsPage from "./pages/AdminLogsPage";
import AdminActivitiesPage from "./pages/AdminActivitiesPage";
import OnboardingPage from "./pages/OnboardingPage";
import DashboardEntry from "./components/DashboardEntry";
import IslamicAssistantPage from "./pages/IslamicAssistantPage";
import SupportPage from "./pages/SupportPage";
import AdminFeedbackPage from "./pages/AdminFeedbackPage";
import AdminUsagePage from "./pages/AdminUsagePage";
import DownloadAppPage from "./pages/DownloadAppPage";
import RanksPage from "./pages/RanksPage";

const ProfilePage = lazy(() => import("./pages/ProfilePage"));

function AppLayout() {
  return (
    <AppProvider>
      <AppShell>
        <Outlet />
      </AppShell>
    </AppProvider>
  );
}

function RoutedApp() {
  return (
    <>
      <PageMeta />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/download" element={<DownloadAppPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/auth/callback" element={<AuthPage />} />
        <Route path="/auth/:mode" element={<AuthPage />} />
        <Route element={<AppLayout />}>
          <Route path="/assistant" element={<IslamicAssistantPage />} />
          <Route path="/ranks" element={<RanksPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowGuest>
                <DashboardEntry />
              </ProtectedRoute>
            }
          />
          <Route path="/quran" element={<QuranPage />} />
          <Route path="/quran/:id" element={<ReaderPage />} />
          <Route path="/learn" element={<LearnPage />} />
          <Route path="/prayer" element={<PrayerPage />} />
          <Route
            path="/profile"
            element={
              <Suspense
                fallback={
                  <div className="loading-panel">
                    <div className="spinner" />
                  </div>
                }
              >
                <ProfilePage />
              </Suspense>
            }
          />
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <AccountPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <Outlet />
              </AdminRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="content" element={<AdminContentPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="activities" element={<AdminActivitiesPage />} />
            <Route path="quran" element={<AdminQuranPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="feedback" element={<AdminFeedbackPage />} />
            <Route path="usage" element={<AdminUsagePage />} />
            <Route path="logs" element={<AdminLogsPage />} />
          </Route>
          <Route path="/recitations" element={<RecitationsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <RoutedApp />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
