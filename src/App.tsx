import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppProvider } from "./contexts/AppContext";
import { AppShell } from "./components/Shell";
import HomePage from "./pages/HomePage";
import QuranPage from "./pages/QuranPage";
import ReaderPage from "./pages/ReaderPage";
import LearnPage from "./pages/LearnPage";
import PrayerPage from "./pages/PrayerPage";
import ProfilePage from "./pages/ProfilePage";
import RecitationsPage from "./pages/RecitationsPage";

function RoutedApp() {
  useEffect(() => {
    document.documentElement.lang = "ar";
    document.documentElement.dir = "rtl";
  }, []);

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/quran" element={<QuranPage />} />
        <Route path="/quran/:id" element={<ReaderPage />} />
        <Route path="/learn" element={<LearnPage />} />
        <Route path="/prayer" element={<PrayerPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/recitations" element={<RecitationsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return <AppProvider><BrowserRouter><RoutedApp /></BrowserRouter></AppProvider>;
}
