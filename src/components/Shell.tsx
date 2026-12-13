import { useCallback, useEffect, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import {
  BookOpen,
  Compass,
  GraduationCap,
  Headphones,
  Home,
  Pause,
  Play,
  Sparkles,
  SkipBack,
  SkipForward,
  UserRound,
  Volume2,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { readStorage, writeStorage } from "../services/storage";
import type { AudioResumeEntry } from "../types";
import PullCord from "./PullCord";
import LanguageToggle from "./LanguageToggle";
import { useLanguage } from "../i18n/LanguageContext";
import type { TranslationKey } from "../i18n";

const navigation = [
  { to: "/dashboard", key: "navHome", icon: Home, end: true },
  { to: "/quran", key: "navQuran", icon: BookOpen },
  { to: "/learn", key: "navLearn", icon: GraduationCap },
  { to: "/prayer", key: "navExplore", icon: Compass },
  { to: "/assistant", key: "assistantNav", icon: Sparkles },
  { to: "/profile", key: "navProfile", icon: UserRound },
];

export function Brand() {
  const { t } = useLanguage();
  return (
    <NavLink className="brand" to="/dashboard" aria-label={t("shellBrandLabel")}>
      <img src="/noor-logo.png" alt="" />
    </NavLink>
  );
}

export function Header() {
  const { darkMode, setDarkMode } = useApp();
  const { t } = useLanguage();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Brand />
        <NavLink className="site-home-link" to="/" aria-label={t("shellHomeLabel")}>
          نور
        </NavLink>
        <nav className="desktop-nav" aria-label={t("shellNavigationLabel")}>
          {navigation.map(({ to, key, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              <Icon size={16} strokeWidth={1.8} />
              {t(key as TranslationKey)}
            </NavLink>
          ))}
        </nav>
        <LanguageToggle />
        <PullCord
          checked={!darkMode}
          onCheckedChange={(checked) => setDarkMode(!checked)}
          label={t("themeLamp")}
          compact
        />
      </div>
    </header>
  );
}

export function MobileNavigation() {
  const { t } = useLanguage();
  return (
    <nav className="mobile-nav" aria-label={t("shellNavigationLabel")}>
      {navigation.map(({ to, key, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `mobile-nav-link ${isActive ? "active" : ""}`}
        >
          <Icon size={20} strokeWidth={1.8} />
          <span>{t(key as TranslationKey)}</span>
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
    resumePosition,
    setResumePosition,
    playAdjacent,
  } = useApp();
  const { t, language } = useLanguage();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [duration, setDuration] = useState(0);
  const [position, setPosition] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [repeat, setRepeat] = useState(false);
  const [playbackNotice, setPlaybackNotice] = useState("");
  const lastPersistedAtRef = useRef(0);

  const persistPosition = useCallback(
    (seconds: number) => {
      if (!track || !Number.isFinite(seconds)) return;
      const saved = readStorage<Record<number, AudioResumeEntry>>("noor.audioResume", {});
      writeStorage("noor.audioResume", {
        ...saved,
        [track.surahId]: { ...track, position: Math.max(0, seconds) },
      });
    },
    [track],
  );

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track?.url) return;
    if (audio.src !== track.url) {
      audio.src = track.url;
      audio.load();
    }
    setPosition(0);
    setDuration(0);
    lastPersistedAtRef.current = 0;
  }, [track?.url]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      void audio.play().catch(() => {
        setIsPlaying(false);
        setPlaybackNotice(t("playerAutoplayError"));
      });
    } else {
      audio.pause();
    }
  }, [isPlaying, setIsPlaying, t]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  if (!track && !playerLoading && !playerError) return null;

  function seekTo(seconds: number) {
    const audio = audioRef.current;
    if (!audio) return;
    const max = Number.isFinite(audio.duration) ? audio.duration : seconds;
    const nextPosition = Math.max(0, Math.min(max, seconds));
    audio.currentTime = nextPosition;
    setPosition(nextPosition);
    persistPosition(nextPosition);
  }

  return (
    <section
      className="audio-player"
      role="application"
      aria-label={t("playerLabel")}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.code === "Space" && event.target === event.currentTarget) {
          event.preventDefault();
          setIsPlaying(!isPlaying);
        }
      }}
    >
      {/* Quran.com does not provide synchronized captions for these recitation tracks. */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={audioRef}
        loop={repeat}
        onTimeUpdate={(event) => {
          const currentTime = event.currentTarget.currentTime;
          setPosition(currentTime);
          if (Date.now() - lastPersistedAtRef.current >= 2000) {
            persistPosition(currentTime);
            lastPersistedAtRef.current = Date.now();
          }
        }}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onPlay={() => {
          setIsPlaying(true);
          setPlaybackNotice("");
        }}
        onPause={(event) => {
          setIsPlaying(false);
          if (!event.currentTarget.ended) persistPosition(event.currentTarget.currentTime);
        }}
        onEnded={(event) => {
          setIsPlaying(false);
          setPosition(event.currentTarget.duration || event.currentTarget.currentTime);
          persistPosition(0);
          setResumePosition(null);
        }}
        onError={() => {
          if (track) {
            setIsPlaying(false);
            setPlaybackNotice(t("playerLoadError"));
          }
        }}
      />
      <div className="player-track">
        <div className="player-cover">
          <Headphones size={19} />
        </div>
        <div className="player-title">
          <strong>
            {playerLoading ? t("playerLoading") : (track?.surahName ?? t("playerUnavailable"))}
          </strong>
          <span aria-live="polite">
            {playbackNotice || playerError || track?.reciterName || t("playerQuranRecitation")}
          </span>
          {resumePosition !== null && resumePosition > 0 && (
            <button
              className="player-resume"
              onClick={() => {
                seekTo(resumePosition);
                setResumePosition(null);
                setIsPlaying(true);
              }}
            >
              {t("playerResume")} · {formatTime(resumePosition)}
            </button>
          )}
        </div>
      </div>
      <div className="player-controls">
        <button
          className={`player-icon ${repeat ? "selected" : ""}`}
          onClick={() => setRepeat(!repeat)}
          aria-label={t("playerRepeat")}
          title={t("playerRepeat")}
        >
          <span className="repeat-glyph">↻</span>
        </button>
        <button
          className="player-icon"
          onClick={() => playAdjacent(-1)}
          disabled={!track || playerLoading}
          aria-label={t("playerPrevious")}
        >
          <SkipBack size={17} fill="currentColor" />
        </button>
        <button
          className="player-play"
          onClick={() => setIsPlaying(!isPlaying)}
          disabled={!track || playerLoading}
          aria-label={isPlaying ? t("playerPause") : t("playerPlay")}
        >
          {isPlaying ? (
            <Pause size={17} fill="currentColor" />
          ) : (
            <Play size={17} fill="currentColor" />
          )}
        </button>
        <button
          className="player-icon"
          onClick={() => playAdjacent(1)}
          disabled={!track || playerLoading}
          aria-label={t("playerNext")}
        >
          <SkipForward size={17} fill="currentColor" />
        </button>
        <div className="player-progress">
          <span>{formatTime(position)}</span>
          <input
            type="range"
            min="0"
            max={duration || 0}
            value={Math.min(position, duration || 0)}
            dir="ltr"
            aria-valuetext={
              language === "ar"
                ? `${formatTime(position)} من ${formatTime(duration)}`
                : `${formatTime(position)} of ${formatTime(duration)}`
            }
            onChange={(event) => seekTo(Number(event.target.value))}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
              event.preventDefault();
              seekTo(position + (event.key === "ArrowRight" ? 5 : -5));
            }}
            aria-label={t("playerProgress")}
          />
          <span>{formatTime(duration)}</span>
        </div>
      </div>
      <label className="player-volume" aria-label={t("playerVolume")}>
        <Volume2 size={17} />
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volume}
          onChange={(event) => setVolume(Number(event.target.value))}
          aria-label={t("playerVolume")}
        />
      </label>
    </section>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { language, t } = useLanguage();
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
    <div className="app-shell" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
      <Header />
      {installPrompt && (
        <button className="install-banner" onClick={() => void install()}>
          <span>{t("installPromptLead")}</span>
          <strong>{t("installPromptAction")}</strong>
        </button>
      )}
      <main className={`main-content ${track || playerError || playerLoading ? "has-player" : ""}`}>
        {children}
      </main>
      <MobileNavigation />
      <PersistentPlayer />
    </div>
  );
}

export type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};
