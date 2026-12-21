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
  Trophy,
  SkipBack,
  SkipForward,
  UserRound,
  Volume2,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { readStorage, writeStorage } from "../services/storage";
import { audioResumeKey } from "../services/quranAudio";
import type { AudioResumeEntry } from "../types";
import ThemeSwitch from "./ThemeSwitch";
import LanguageToggle from "./LanguageToggle";
import { useLanguage } from "../i18n/LanguageContext";
import type { TranslationKey } from "../i18n";
import { useAuth } from "../contexts/AuthContext";
import { requireSupabase } from "../lib/supabase";
import { startUsageSession, touchUsageSession, endUsageSession } from "../services/backend/usage";

const navigation = [
  { to: "/dashboard", key: "navHome", icon: Home, end: true },
  { to: "/quran", key: "navQuran", icon: BookOpen },
  { to: "/learn", key: "navLearn", icon: GraduationCap },
  { to: "/prayer", key: "navExplore", icon: Compass },
  { to: "/assistant", key: "assistantNav", icon: Sparkles },
  { to: "/ranks", key: "ranksNav", icon: Trophy },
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
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [adminRole, setAdminRole] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (!user) {
      setAdminRole(null);
      return () => { active = false; };
    }
    void requireSupabase().from("app_admin_roles").select("role").eq("user_id", user.id).maybeSingle()
      .then(({ data, error }) => { if (active) setAdminRole(!error && typeof data?.role === "string" ? data.role : null); });
    return () => { active = false; };
  }, [user]);
  const canAdmin = adminRole === "super_admin" || adminRole === "content_editor" || adminRole === "moderator";
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Brand />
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
          {canAdmin && <NavLink className={({ isActive }) => `nav-link admin-nav-link ${isActive ? "active" : ""}`} to="/admin">{language === "ar" ? "الإدارة" : "Admin"}</NavLink>}
        </nav>
        <LanguageToggle />
        <ThemeSwitch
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
  const [playbackRate, setPlaybackRate] = useState(() => readStorage("noor.audioSpeed", 1));
  const [repeat, setRepeat] = useState(false);
  const [playbackNotice, setPlaybackNotice] = useState("");
  const lastPersistedAtRef = useRef(0);

  const persistPosition = useCallback(
    (seconds: number) => {
      if (!track || !Number.isFinite(seconds)) return;
      const saved = readStorage<Record<string, AudioResumeEntry>>("noor.audioResume", {});
      writeStorage("noor.audioResume", {
        ...saved,
        [audioResumeKey(track)]: { ...track, position: Math.max(0, seconds) },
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
  }, [track?.url, volume]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = playbackRate;
    writeStorage("noor.audioSpeed", playbackRate);
  }, [playbackRate, track?.url]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    if (track && "MediaMetadata" in window) {
      session.metadata = new MediaMetadata({
        title: track.surahName,
        artist: track.reciterName,
        album: track.riwayahName || t("playerQuranRecitation"),
        artwork: track.reciterPhotoUrl ? [{ src: track.reciterPhotoUrl }] : undefined,
      });
    }
    session.playbackState = isPlaying ? "playing" : track ? "paused" : "none";
    const actions: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      ["play", () => setIsPlaying(true)],
      ["pause", () => setIsPlaying(false)],
      ["previoustrack", () => playAdjacent(-1)],
      ["nexttrack", () => playAdjacent(1)],
    ];
    actions.forEach(([action, handler]) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // Some browsers support only a subset of media controls.
      }
    });
    return () => {
      actions.forEach(([action]) => {
        try {
          session.setActionHandler(action, null);
        } catch {
          // Ignore unsupported media actions when the player unmounts.
        }
      });
    };
  }, [isPlaying, playAdjacent, setIsPlaying, t, track]);

  if (!track && !playerLoading && !playerError) return null;

  function hasAdjacent(direction: -1 | 1) {
    if (!track) return false;
    if (track.provider === "mp3quran") {
      return (track.availableSurahs ?? []).some((surahId) =>
        direction === 1 ? surahId > track.surahId : surahId < track.surahId,
      );
    }
    return (
      track.reciterId !== undefined && (direction === 1 ? track.surahId < 114 : track.surahId > 1)
    );
  }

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
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio
        ref={audioRef}
        preload="none"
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
          {track?.reciterPhotoUrl ? (
            <img src={track.reciterPhotoUrl} alt={track.reciterName ?? track.surahName} />
          ) : (
            <Headphones size={19} />
          )}
        </div>
        <div className="player-title">
          <strong>
            {playerLoading ? t("playerLoading") : (track?.surahName ?? t("playerUnavailable"))}
          </strong>
          <div className="player-title-meta">
            <span aria-live="polite">
              {playbackNotice ||
                playerError ||
                (track
                  ? [track.reciterName, track.riwayahName, track.style].filter(Boolean).join(" · ")
                  : t("playerQuranRecitation"))}
            </span>
            <label className="player-speed-control">
              <select
                aria-label={t("playerSpeed")}
                value={playbackRate}
                onChange={(event) => setPlaybackRate(Number(event.target.value))}
              >
                {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}×
                  </option>
                ))}
              </select>
            </label>
          </div>
          {track?.creditUrl && (
            <a className="player-credit" href={track.creditUrl} target="_blank" rel="noreferrer">
              {language === "ar" ? "مصدر الصوت: " : "Audio source: "}
              {track.creditText || track.provider}
            </a>
          )}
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
          disabled={!track || playerLoading || !hasAdjacent(-1)}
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
          disabled={!track || playerLoading || !hasAdjacent(1)}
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
  const { user } = useAuth();
  useEffect(() => { if (!user) return; let id: string | null = null; let timer: number | undefined; void startUsageSession().then((value) => { id=value; if (id) timer=window.setInterval(()=>void touchUsageSession(id!), 60000); }); return () => { if (timer) window.clearInterval(timer); if (id) void endUsageSession(id); }; }, [user]);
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
