import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";
import { AppProvider } from "./contexts/AppContext";
import { AppShell } from "./components/Shell";
import HomePage from "./pages/HomePage";
import QuranPage from "./pages/QuranPage";
import ReaderPage from "./pages/ReaderPage";
import LearnPage from "./pages/LearnPage";
import PrayerPage from "./pages/PrayerPage";
import ProfilePage from "./pages/ProfilePage";
import RecitationsPage from "./pages/RecitationsPage";
import LandingPage from "./pages/LandingPage";
import NotFoundPage from "./pages/NotFoundPage";
import PageMeta from "./components/PageMeta";
import PrivacyPage from "./pages/PrivacyPage";
import { LanguageProvider } from "./i18n/LanguageContext";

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
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<HomePage />} />
          <Route path="/quran" element={<QuranPage />} />
          <Route path="/quran/:id" element={<ReaderPage />} />
          <Route path="/learn" element={<LearnPage />} />
          <Route path="/prayer" element={<PrayerPage />} />
          <Route path="/profile" element={<ProfilePage />} />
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
      <BrowserRouter>
        <RoutedApp />
      </BrowserRouter>
    </LanguageProvider>
  );
}
