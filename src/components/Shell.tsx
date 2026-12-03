import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import {
  BookOpen,
  Compass,
  Headphones,
  Home,
  Moon,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  UserRound,
  Volume2,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";
import PullCord from "./PullCord";

const navigation = [
  { to: "/", label: "الرئيسية", icon: Home, end: true },
  { to: "/quran", label: "القرآن", icon: BookOpen },
  { to: "/learn", label: "تعلم", icon: Compass },
  { to: "/prayer", label: "الصلاة", icon: Moon },
  { to: "/profile", label: "حسابي", icon: UserRound },
];

export function Brand() {
  return (
    <NavLink className="brand" to="/" aria-label="الصفحة الرئيسية - نور">
      <img src="/noor-logo.png" alt="" />
    </NavLink>
  );
}

export function Header() {
  const { darkMode, setDarkMode } = useApp();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              <Icon size={16} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
        </nav>
        <PullCord
          checked={!darkMode}
          onCheckedChange={(checked) => setDarkMode(!checked)}
          label="مصباح نور"
          compact
        />
      </div>
    </header>
  );
}

export function MobileNavigation() {
  return (
    <nav className="mobile-nav" aria-label="Main navigation">
      {navigation.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `mobile-nav-link ${isActive ? "active" : ""}`}>
          <Icon size={20} strokeWidth={1.8} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export function PersistentPlayer() {
  const {
    track,
    playerLoading,
    playerError,
    isPlaying,
    setIsPlaying,
    playAdjacent,
  } = useApp();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [repeat, setRepeat] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    audio.src = track.url;
    audio.load();
    if (isPlaying) {
      void audio.play().catch(() => setIsPlaying(false));
    }
  }, [track?.url, isPlaying, setIsPlaying]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  if (!track && !playerLoading && !playerError) return null;

  return (
    <section className="audio-player" aria-label="Quran audio player">
      <audio
        ref={audioRef}
        loop={repeat}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onEnded={() => setIsPlaying(false)}
        onError={() => {
          if (track) setIsPlaying(false);
        }}
      />
      <div className="player-track">
        <div className="player-cover"><Headphones size={19} /></div>
        <div className="player-title">
          <strong>{playerLoading ? "جار البحث عن التلاوة…" : track?.surahName ?? "التسجيل غير متاح"}</strong>
          <span>{playerError ? "تعذر تحميل التسجيل" : track?.reciterName || "تلاوة قرآنية"}</span>
        </div>
      </div>
      <div className="player-controls">
        <button className={`player-icon ${repeat ? "selected" : ""}`} onClick={() => setRepeat(!repeat)} aria-label="تكرار التشغيل" title="تكرار التشغيل">
          <span className="repeat-glyph">↻</span>
        </button>
        <button className="player-icon" onClick={() => playAdjacent(-1)} disabled={!track || playerLoading} aria-label="السورة السابقة">
          <SkipBack size={17} fill="currentColor" />
        </button>
        <button
          className="player-play"
          onClick={() => {
            const audio = audioRef.current;
            if (!audio) return;
            if (isPlaying) {
              audio.pause();
              setIsPlaying(false);
            } else {
              void audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
            }
          }}
          disabled={!track || playerLoading}
          aria-label={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
        >
          {isPlaying ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        </button>
        <button className="player-icon" onClick={() => playAdjacent(1)} disabled={!track || playerLoading} aria-label="السورة التالية">
          <SkipForward size={17} fill="currentColor" />
        </button>
        <div className="player-progress">
          <span>{formatTime(position)}</span>
          <input
            type="range"
            min="0"
            max={duration || 0}
            value={Math.min(position, duration || 0)}
            onChange={(event) => {
              if (audioRef.current) audioRef.current.currentTime = Number(event.target.value);
            }}
            aria-label="تقدم التسجيل"
          />
          <span>{formatTime(duration)}</span>
        </div>
      </div>
      <label className="player-volume" aria-label="مستوى الصوت">
        <Volume2 size={17} />
        <input type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} aria-label="مستوى الصوت" />
      </label>
    </section>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  }

  const { track, playerError, playerLoading } = useApp();
  return (
    <div className="app-shell">
      <Header />
      {installPrompt && (
        <button className="install-banner" onClick={() => void install()}>
          <span>اجعل نور تطبيقك</span><strong>تثبيت التطبيق</strong>
        </button>
      )}
      <main className={`main-content ${track || playerError || playerLoading ? "has-player" : ""}`}>{children}</main>
      <MobileNavigation />
      <PersistentPlayer />
    </div>
  );
}

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};
