import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Circle,
  Clock3,
  Compass,
  Droplets,
  Headphones,
  MapPin,
  MoonStar,
  RefreshCw,
  Sun,
  Sunrise,
} from "lucide-react";
import { getTodayPrayerMarks, useApp } from "../contexts/AppContext";
import { Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { syncPrayerPreferences } from "../services/backend";
import { useLanguage } from "../i18n/LanguageContext";
import type { TranslationKey } from "../i18n";
import { readStorage, writeStorage } from "../services/storage";
import {
  getMuadhin,
  getSavedAdhanSettings,
  MUADHINS,
  saveAdhanSettings,
  type AdhanSettings,
} from "../services/adhan";
import {
  addCalendarDays,
  fetchPrayerDay,
  formatHijriDate,
  getQiblaBearing,
  findNextPrayer,
  formatAdjustedTime,
  getCachedPrayerDay,
  getLocalDate,
  getSavedPrayerAdjustments,
  getSavedPrayerLocation,
  getSavedPrayerMethod,
  PRAYER_CITIES,
  PRAYER_CONFIG,
  PRAYER_METHODS,
  PRAYER_NAMES,
  savePrayerAdjustments,
  savePrayerLocation,
  savePrayerMethod,
  type PrayerAdjustments,
  type PrayerDay,
  type PrayerKey,
  type PrayerLocation,
  type PrayerTimeKey,
} from "../services/prayer";

const wuduSteps = [
  "انوِ التطهر وابدأ بقول بسم الله.",
  "اغسل اليدين حتى الرسغين ثلاثًا.",
  "تمضمض واستنشق، ثم اغسل الوجه ثلاثًا.",
  "اغسل كل ذراع حتى المرفق، بدءًا باليمنى.",
  "امسح الرأس والأذنين بيدين مبلولتين.",
  "اغسل كل قدم حتى الكعبين، بدءًا باليمنى.",
];
const salahSteps = [
  "قف مستقبل القبلة، وانوِ الصلاة في قلبك، وابدأ بتكبيرة الإحرام.",
  "اقرأ الفاتحة قائمًا، ويمكنك تلاوة آيات أخرى.",
  "اركع واطمئن، ثم ارفع ورَكّع سجدتين مع جلسة قصيرة بينهما.",
  "كرر الركعات المطلوبة للصلاة، ثم اجلس للتشهد وسلم.",
];
const DISPLAY_ORDER: Array<{ key: PrayerTimeKey; name: string; arabic: string }> = [
  PRAYER_NAMES[0],
  { key: "Sunrise", name: "Sunrise", arabic: "الشروق" },
  ...PRAYER_NAMES.slice(1),
];

function countdown(ms: number | null) {
  if (ms === null) return "--:--:--";
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const hours = String(Math.floor(seconds / 3600)).padStart(2, "0");
  const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, "0");
  const remainder = String(seconds % 60).padStart(2, "0");
  return `${hours}:${minutes}:${remainder}`;
}

function getUpdatedTime(value: string, timezone: string): string {
  return new Intl.DateTimeFormat("ar", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function PrayerPage() {
  const { prayerMarks, togglePrayer } = useApp();
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const [location, setLocation] = useState<PrayerLocation>(getSavedPrayerLocation);
  const [method, setMethod] = useState(getSavedPrayerMethod);
  const [adjustments, setAdjustments] = useState<PrayerAdjustments>(getSavedPrayerAdjustments);
  const [now, setNow] = useState(() => new Date());
  const [learningTab, setLearningTab] = useState<"wudu" | "salah">("wudu");
  const [today, setToday] = useState<PrayerDay | null>(null);
  const [tomorrow, setTomorrow] = useState<PrayerDay | null>(null);
  const [tomorrowUsingCache, setTomorrowUsingCache] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [usingCache, setUsingCache] = useState(false);
  const [locationMessageKey, setLocationMessageKey] = useState<TranslationKey | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [compassEnabled, setCompassEnabled] = useState(false);
  const [compassMessage, setCompassMessage] = useState("");
  const [cityQuery, setCityQuery] = useState(location.name);
  const [reminderSettings, setReminderSettings] = useState(() =>
    readStorage("noor.prayerReminderSettings", {
      enabled: false,
      minutesBefore: 10,
      prayers: { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true },
    }),
  );
  const [reminderMessage, setReminderMessage] = useState("");
  const [adhanSettings, setAdhanSettings] = useState<AdhanSettings>(getSavedAdhanSettings);
  const [adhanPreview, setAdhanPreview] = useState<HTMLAudioElement | null>(null);
  const [adhanMessage, setAdhanMessage] = useState("");
  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const requestedDate = useRef("");
  const lastAttempt = useRef(0);
  const completed = getTodayPrayerMarks(prayerMarks);
  const localDate = getLocalDate(now, location.timezone);
  const nextPrayer = useMemo(
    () =>
      today && today.date === localDate ? findNextPrayer(today, tomorrow, adjustments, now) : null,
    [today, tomorrow, adjustments, now, localDate],
  );
  const remaining = nextPrayer ? nextPrayer.target.getTime() - now.getTime() : null;
  const date = new Intl.DateTimeFormat("ar", {
    timeZone: location.timezone,
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);
  const nextPrayerDate = nextPrayer
    ? new Intl.DateTimeFormat("ar", {
        timeZone: location.timezone,
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(nextPrayer.target)
    : date;
  const nextPrayerLabel = nextPrayer
    ? `${nextPrayer.name} · ${nextPrayerDate} · ${nextPrayer.time}`
    : loading
      ? "جارٍ تحميل المواقيت..."
      : today && !tomorrow && today.date === localDate
        ? "بيانات فجر الغد غير متاحة؛ حدّث الجدول عند توفر الإنترنت."
        : "لا تتوفر بيانات الصلاة القادمة";
  const qiblaBearing = getQiblaBearing(location.latitude, location.longitude);
  const hijriDate = formatHijriDate(now, language === "ar" ? "ar" : "en");
  const selectedMuadhin = getMuadhin(adhanSettings.muadhinId);

  const enableCompass = async () => {
    setCompassMessage("");
    try {
      const orientation = DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<"granted" | "denied">;
      };
      if (
        typeof orientation.requestPermission === "function" &&
        (await orientation.requestPermission()) !== "granted"
      ) {
        setCompassMessage(
          language === "ar"
            ? "لم يُسمح باستخدام مستشعر الاتجاه؛ يمكنك استخدام زاوية القبلة الثابتة."
            : "Orientation access was denied; use the static Qibla bearing.",
        );
        return;
      }
      setCompassEnabled(true);
      setCompassMessage(
        language === "ar"
          ? "حرّك الجهاز بعيدًا عن مصادر التشويش المغناطيسي."
          : "Move away from magnetic interference for a steadier reading.",
      );
    } catch {
      setCompassMessage(
        language === "ar"
          ? "تعذر تفعيل البوصلة على هذا الجهاز."
          : "The compass could not be enabled on this device.",
      );
    }
  };

  useEffect(() => {
    if (!compassEnabled) return;
    const onOrientation = (event: DeviceOrientationEvent) => {
      const compassHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof compassHeading === "number") setHeading(compassHeading);
      else if (typeof event.alpha === "number") setHeading((360 - event.alpha) % 360);
    };
    window.addEventListener("deviceorientation", onOrientation);
    return () => window.removeEventListener("deviceorientation", onOrientation);
  }, [compassEnabled]);

  const refreshSchedule = useCallback(async () => {
    const currentRequest = ++requestId.current;
    const dateForToday = getLocalDate(new Date(), location.timezone);
    const dateForTomorrow = addCalendarDays(dateForToday, 1);
    const cachedToday = getCachedPrayerDay(dateForToday, location, method);
    const cachedTomorrow = getCachedPrayerDay(dateForTomorrow, location, method);

    requestedDate.current = dateForToday;
    lastAttempt.current = Date.now();
    controller.current?.abort();
    const activeController = new AbortController();
    controller.current = activeController;

    if (cachedToday) {
      setToday(cachedToday);
      setUsingCache(true);
    } else {
      setToday(null);
      setUsingCache(false);
    }
    setTomorrow(cachedTomorrow);
    setTomorrowUsingCache(Boolean(cachedTomorrow));
    setLoading(!cachedToday);
    setError("");

    const [todayResult, tomorrowResult] = await Promise.allSettled([
      fetchPrayerDay(location, dateForToday, method, activeController.signal),
      fetchPrayerDay(location, dateForTomorrow, method, activeController.signal),
    ]);

    if (currentRequest !== requestId.current) return;

    if (todayResult.status === "fulfilled") {
      setToday(todayResult.value);
      setUsingCache(false);
    } else if (cachedToday) {
      setToday(cachedToday);
      setUsingCache(true);
    } else if (!activeController.signal.aborted) {
      setToday(null);
      setError("تعذر تحميل مواقيت اليوم. تحقق من اتصال الإنترنت ثم أعد المحاولة.");
    }

    if (tomorrowResult.status === "fulfilled") {
      setTomorrow(tomorrowResult.value);
      setTomorrowUsingCache(false);
    } else if (!cachedTomorrow) {
      setTomorrow(null);
      setTomorrowUsingCache(false);
    } else {
      setTomorrowUsingCache(true);
    }

    if (todayResult.status === "fulfilled" || tomorrowResult.status === "fulfilled") {
      lastAttempt.current = Date.now();
    }
    setLoading(false);
  }, [location, method]);

  useEffect(() => {
    void refreshSchedule();
    return () => {
      requestId.current += 1;
      controller.current?.abort();
    };
  }, [refreshSchedule]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const checkDate = () => {
      if (document.visibilityState === "hidden") return;
      const currentDate = getLocalDate(new Date(), location.timezone);
      if (currentDate !== requestedDate.current) {
        void refreshSchedule();
      }
    };
    const refreshWhenActive = () => {
      if (document.visibilityState === "hidden") return;
      const currentDate = getLocalDate(new Date(), location.timezone);
      if (currentDate !== requestedDate.current || Date.now() - lastAttempt.current > 15 * 60_000) {
        void refreshSchedule();
      }
    };
    const timer = window.setInterval(checkDate, 60_000);
    document.addEventListener("visibilitychange", refreshWhenActive);
    window.addEventListener("focus", refreshWhenActive);
    window.addEventListener("online", refreshSchedule);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWhenActive);
      window.removeEventListener("focus", refreshWhenActive);
      window.removeEventListener("online", refreshSchedule);
    };
  }, [location.timezone, refreshSchedule]);

  useEffect(() => savePrayerLocation(location), [location]);
  useEffect(() => savePrayerMethod(method), [method]);
  useEffect(() => savePrayerAdjustments(adjustments), [adjustments]);
  useEffect(() => {
    if (!user) return;
    void syncPrayerPreferences(user.id, location, method, adjustments, adhanSettings);
  }, [adjustments, adhanSettings, location, method, user]);
  useEffect(() => {
    writeStorage("noor.prayerReminderSettings", reminderSettings);
    if (
      !reminderSettings.enabled ||
      !nextPrayer ||
      !reminderSettings.prayers[nextPrayer.key] ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    )
      return;
    const secondsUntil = Math.floor((nextPrayer.target.getTime() - Date.now()) / 1000);
    if (
      secondsUntil <= reminderSettings.minutesBefore * 60 &&
      secondsUntil > reminderSettings.minutesBefore * 60 - 30
    ) {
      const key = `${nextPrayer.key}.${nextPrayer.target.toISOString().slice(0, 10)}`;
      const reminded = readStorage<Record<string, boolean>>("noor.prayerReminded", {});
      if (reminded[key]) return;
      new Notification("نور · تذكير الصلاة", {
        body: `${nextPrayer.arabic} بعد ${reminderSettings.minutesBefore} دقائق`,
      });
      writeStorage("noor.prayerReminded", { ...reminded, [key]: true });
    }
  }, [reminderSettings, nextPrayer, now]);

  useEffect(() => saveAdhanSettings(adhanSettings), [adhanSettings]);

  useEffect(() => () => adhanPreview?.pause(), [adhanPreview]);

  useEffect(() => {
    if (
      !adhanSettings.enabled ||
      !nextPrayer ||
      !adhanSettings.prayers[nextPrayer.key] ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    )
      return;
    const secondsUntil = Math.floor((nextPrayer.target.getTime() - now.getTime()) / 1000);
    const reminderSeconds = adhanSettings.minutesBefore * 60;
    if (secondsUntil > reminderSeconds || secondsUntil < Math.max(0, reminderSeconds - 30)) return;
    const dateKey = nextPrayer.target.toISOString().slice(0, 10);
    const key = `adhan.${nextPrayer.key}.${dateKey}.${adhanSettings.minutesBefore}`;
    const played = readStorage<Record<string, boolean>>("noor.adhanTriggered", {});
    if (played[key]) return;
    const title = language === "ar" ? `نور · ${nextPrayer.arabic}` : `Noor · ${nextPrayer.name}`;
    new Notification(title, {
      body: language === "ar" ? "حان وقت الصلاة" : "It is time for prayer",
      tag: key,
    });
    if (
      adhanSettings.automaticPlayback &&
      adhanSettings.mode !== "notification" &&
      selectedMuadhin.audioUrl
    ) {
      const audio = new Audio(selectedMuadhin.audioUrl);
      audio.volume = 1;
      if (adhanSettings.mode === "short") {
        audio.addEventListener("timeupdate", () => {
          if (audio.currentTime >= 20) audio.pause();
        });
      }
      void audio
        .play()
        .catch(() =>
          setAdhanMessage(
            language === "ar"
              ? "منع المتصفح التشغيل التلقائي؛ اضغط معاينة لتشغيل الصوت."
              : "The browser blocked automatic playback; use Preview to play the audio.",
          ),
        );
    }
    if (adhanSettings.vibration && "vibrate" in navigator) navigator.vibrate([250, 120, 250]);
    writeStorage("noor.adhanTriggered", { ...played, [key]: true });
  }, [adhanSettings, language, nextPrayer, now, selectedMuadhin]);

  const previewMuadhin = (muadhinId: string) => {
    const muadhin = getMuadhin(muadhinId);
    adhanPreview?.pause();
    if (!muadhin.audioUrl) {
      setAdhanMessage(
        language === "ar"
          ? "لا يتوفر لهذا المؤذن تسجيل موثق بعد."
          : "A verified recording is not available for this Muadhin yet.",
      );
      return;
    }
    const audio = new Audio(muadhin.audioUrl);
    audio.preload = "none";
    audio.onended = () => setAdhanPreview(null);
    void audio
      .play()
      .then(() => setAdhanPreview(audio))
      .catch(() => {
        setAdhanMessage(
          language === "ar" ? "تعذر تشغيل المعاينة." : "The preview could not be played.",
        );
      });
  };

  const chooseDeviceLocation = () => {
    setLocationMessageKey(null);
    if (!navigator.geolocation) {
      setLocationMessageKey("prayerLocationUnavailable");
      return;
    }
    setLocationMessageKey("prayerLocationPrompt");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || PRAYER_CONFIG.timezone;
        setLocation({
          id: "device-location",
          name: "موقعي الحالي",
          latitude: coords.latitude,
          longitude: coords.longitude,
          timezone,
        });
        setCityQuery(language === "ar" ? "موقعي الحالي" : "Current location");
        setLocationMessageKey("prayerLocationUpdated");
      },
      (geolocationError) => {
        setLocationMessageKey(
          geolocationError.code === geolocationError.PERMISSION_DENIED
            ? "prayerLocationDenied"
            : "prayerLocationFailed",
        );
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 3_600_000 },
    );
  };

  const changeAdjustment = (key: PrayerKey, amount: number) => {
    setAdjustments((current) => ({
      ...current,
      [key]: Math.min(30, Math.max(-30, current[key] + amount)),
    }));
  };

  const getDisplayedTime = (key: PrayerTimeKey) => {
    if (!today) return "--:--";
    const adjustment = key === "Sunrise" ? 0 : adjustments[key];
    return formatAdjustedTime(today.timings[key], adjustment);
  };

  return (
    <div className="page prayer-page">
      <section className="page-heading">
        <div>
          <span className="eyebrow">لحظة للوقوف</span>
          <h1>الصلاة</h1>
          <p>افرغ لحظتك لما يعيدك إلى ما يهم حقًا.</p>
        </div>
        <div className="prayer-heading-mark">
          <MoonStar size={27} />
        </div>
      </section>
      <section className="next-prayer-card">
        <div className="next-prayer-top">
          <span className="eyebrow">
            {hijriDate} · {nextPrayer?.name ?? "الصلاة القادمة"} · {location.name}
          </span>
          <span className="demo-pill demo-pill--light">
            {nextPrayer?.isTomorrow && tomorrowUsingCache
              ? "بيانات الغد مخزنة"
              : usingCache
                ? "بيانات اليوم مخزنة"
                : `طريقة الحساب ${method}`}
          </span>
        </div>
        <div className="next-prayer-main">
          <div>
            <h2>{nextPrayer?.arabic ?? "—"}</h2>
            <p>{nextPrayerLabel}</p>
          </div>
          <div className="countdown-wrap">
            <span>الوقت المتبقي</span>
            <strong>{countdown(remaining)}</strong>
          </div>
        </div>
        <div className="next-prayer-decoration" aria-hidden="true">
          ☾
        </div>
      </section>

      <section className="qibla-card" aria-labelledby="qibla-heading">
        <div className="qibla-icon" aria-hidden="true">
          <Compass size={23} />
        </div>
        <div className="qibla-copy">
          <span className="eyebrow">{language === "ar" ? "اتجاه القبلة" : "Qibla direction"}</span>
          <h2 id="qibla-heading">
            {Math.round(qiblaBearing)}° {language === "ar" ? "من الشمال" : "from north"}
          </h2>
          <p>
            {language === "ar"
              ? "زاوية تقريبية من موقع المدينة المختارة إلى الكعبة."
              : "Approximate great-circle bearing from the selected city to the Kaaba."}
          </p>
          {compassMessage && <p role="status">{compassMessage}</p>}
        </div>
        <div
          className="qibla-needle"
          style={{ transform: `rotate(${qiblaBearing - (heading ?? 0)}deg)` }}
          aria-hidden="true"
        >
          ↑
        </div>
        <button
          type="button"
          className="button button--outline"
          onClick={() => void enableCompass()}
        >
          {language === "ar" ? "تفعيل البوصلة" : "Enable compass"}
        </button>
      </section>

      <section className="prayer-settings">
        <div className="section-card-heading">
          <div>
            <span className="eyebrow">إعدادات المواقيت</span>
            <h2>الموقع وطريقة الحساب</h2>
          </div>
          <button
            className="prayer-refresh"
            type="button"
            onClick={() => void refreshSchedule()}
            aria-label="تحديث مواقيت الصلاة"
          >
            <RefreshCw size={17} className={loading ? "spin" : ""} />
          </button>
        </div>
        <div className="prayer-settings-grid">
          <label className="prayer-setting-field">
            <span>{language === "ar" ? "ابحث عن الولاية" : "Search wilaya"}</span>
            <input
              list="prayer-wilayas"
              value={cityQuery}
              onChange={(event) => {
                setCityQuery(event.target.value);
                const selected = PRAYER_CITIES.find(
                  (city) =>
                    city.name === event.target.value || city.arabicName === event.target.value,
                );
                if (selected) {
                  setLocation(selected);
                  setLocationMessageKey(null);
                }
              }}
            />
            <datalist id="prayer-wilayas">
              {PRAYER_CITIES.map((city) => (
                <option key={city.id} value={language === "ar" ? city.arabicName : city.name}>
                  {city.name} · {city.arabicName}
                </option>
              ))}
            </datalist>
          </label>
          <div className="prayer-location-action">
            <button
              className="button button--outline prayer-location-button"
              type="button"
              onClick={chooseDeviceLocation}
            >
              <MapPin size={15} /> {t("prayerLocationAction")}
            </button>
            <span className="prayer-location-consent">
              {t("prayerLocationConsentNotice")}{" "}
              <Link to="/privacy">{t("prayerLocationPrivacyLink")}</Link>
            </span>
          </div>
          <label className="prayer-setting-field">
            <span>طريقة الحساب</span>
            <select value={method} onChange={(event) => setMethod(Number(event.target.value))}>
              {PRAYER_METHODS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {locationMessageKey && (
          <p className="prayer-location-message" role="status">
            {t(locationMessageKey)}
          </p>
        )}
      </section>

      <section className="prayer-times-section">
        <div className="section-card-heading">
          <div>
            <span className="eyebrow">مواقيت اليوم · {date}</span>
            <h2>الصلوات الخمس</h2>
          </div>
          <span className="live-source-pill">AlAdhan · {location.name}</span>
        </div>
        {loading && !today && (
          <div className="loading-panel compact">
            <span className="spinner" />
            جارٍ تحميل مواقيت الصلاة...
          </div>
        )}
        {error && (
          <div className="error-panel compact" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
            <button
              className="button button--outline"
              type="button"
              onClick={() => void refreshSchedule()}
            >
              إعادة المحاولة
            </button>
          </div>
        )}
        {usingCache && today && (
          <p className="prayer-cache-note" role="status">
            تعذر التحديث؛ تُعرض بيانات مخزنة لليوم، آخر تحديث{" "}
            {getUpdatedTime(today.fetchedAt, location.timezone)}. تحقق من مسجدك المحلي.
          </p>
        )}
        {nextPrayer?.isTomorrow && tomorrowUsingCache && tomorrow && (
          <p className="prayer-cache-note" role="status">
            وقت فجر الغد مأخوذ من بيانات مخزنة، آخر تحديث{" "}
            {getUpdatedTime(tomorrow.fetchedAt, location.timezone)}.
          </p>
        )}
        {today && (
          <>
            <div className="prayer-list">
              {DISPLAY_ORDER.map((prayer, index) => {
                const isSunrise = prayer.key === "Sunrise";
                const isComplete = !isSunrise && completed.includes(prayer.key);
                const isNext = !isSunrise && prayer.key === nextPrayer?.key;
                return (
                  <div
                    className={`prayer-row ${isNext ? "prayer-row--next" : ""} ${isSunrise ? "prayer-row--sunrise" : ""}`}
                    key={prayer.key}
                  >
                    <span className={`prayer-symbol prayer-symbol--${index}`}>
                      {isSunrise ? <Sunrise size={17} /> : <Sun size={17} />}
                    </span>
                    <span className="prayer-name">
                      <strong>{prayer.name}</strong>
                      <small>{prayer.arabic}</small>
                      {isNext && <em>قادمة</em>}
                    </span>
                    <span className="prayer-time">{getDisplayedTime(prayer.key)}</span>
                    {isSunrise ? (
                      <span className="prayer-no-check" aria-hidden="true">
                        —
                      </span>
                    ) : (
                      <button
                        className={`prayer-check ${isComplete ? "complete" : ""}`}
                        onClick={() => togglePrayer(prayer.key)}
                        aria-label={
                          isComplete ? `إلغاء إتمام ${prayer.arabic}` : `إتمام ${prayer.arabic}`
                        }
                      >
                        {isComplete ? <Check size={16} /> : <Circle size={17} />}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <details className="prayer-adjustment-settings">
              <summary>ضبط دقائق المواقيت يدويًا</summary>
              <div className="prayer-adjustment-grid">
                {PRAYER_NAMES.map((prayer) => (
                  <div className="prayer-adjustment-row" key={prayer.key}>
                    <span>
                      <strong>{prayer.name}</strong>
                      <small>
                        {prayer.arabic} · {adjustments[prayer.key] > 0 ? "+" : ""}
                        {adjustments[prayer.key]} دقيقة
                      </small>
                    </span>
                    <button
                      type="button"
                      onClick={() => changeAdjustment(prayer.key, -1)}
                      aria-label={`تقليل ${prayer.arabic} دقيقة`}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      onClick={() => changeAdjustment(prayer.key, 1)}
                      aria-label={`زيادة ${prayer.arabic} دقيقة`}
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>
            </details>
          </>
        )}
        <p className="disclaimer">
          <Clock3 size={14} /> الحسابات قد تختلف عن التوقيت الرسمي للمسجد المحلي؛ قارنها بتقويم
          مسجدك. الشروق معروض منفصلًا وليس صلاة.
        </p>
      </section>
      <section className="prayer-reminder-card">
        <div className="section-card-heading">
          <div>
            <span className="eyebrow">
              {language === "ar" ? "تذكيرات اختيارية" : "Optional reminders"}
            </span>
            <h2>{language === "ar" ? "تذكير قبل الصلاة" : "Prayer reminders"}</h2>
          </div>
          <button
            type="button"
            className="button button--outline"
            onClick={async () => {
              if (!("Notification" in window)) {
                setReminderMessage(
                  language === "ar"
                    ? "الإشعارات غير مدعومة في هذا المتصفح."
                    : "Notifications are not supported in this browser.",
                );
                return;
              }
              const permission = await Notification.requestPermission();
              setReminderSettings((current) => ({ ...current, enabled: permission === "granted" }));
              setReminderMessage(
                permission === "granted"
                  ? language === "ar"
                    ? "تم تفعيل التذكيرات."
                    : "Reminders enabled."
                  : language === "ar"
                    ? "لم يتم منح إذن الإشعارات."
                    : "Notification permission was not granted.",
              );
            }}
          >
            {language === "ar" ? "تفعيل الإشعارات" : "Enable notifications"}
          </button>
        </div>
        <p>
          {language === "ar"
            ? "يعمل الفحص المجدول أثناء فتح التطبيق فقط؛ لا نضمن التنبيه بعد إغلاقه من دون خدمة إشعارات خلفية."
            : "Scheduled checks run only while the app is open; closed-app delivery is not guaranteed without a push backend."}
        </p>
        {reminderMessage && <p role="status">{reminderMessage}</p>}
        <label>
          {language === "ar" ? "قبل الموعد بدقائق" : "Minutes before"}
          <select
            value={reminderSettings.minutesBefore}
            onChange={(event) =>
              setReminderSettings((current) => ({
                ...current,
                minutesBefore: Number(event.target.value),
              }))
            }
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={15}>15</option>
            <option value={30}>30</option>
          </select>
        </label>
        <div className="reminder-prayers">
          {PRAYER_NAMES.map((prayer) => (
            <label key={prayer.key}>
              <input
                type="checkbox"
                checked={reminderSettings.prayers[prayer.key]}
                onChange={(event) =>
                  setReminderSettings((current) => ({
                    ...current,
                    prayers: { ...current.prayers, [prayer.key]: event.target.checked },
                  }))
                }
              />
              {prayer.arabic}
            </label>
          ))}
        </div>
      </section>
      <section className="prayer-reminder-card adhan-companion-card">
        <div className="section-card-heading">
          <div>
            <span className="eyebrow">{language === "ar" ? "رفيق الأذان" : "Adhan companion"}</span>
            <h2>{language === "ar" ? "إعدادات الأذان" : "Adhan settings"}</h2>
          </div>
          <Headphones size={20} aria-hidden="true" />
        </div>
        <p>
          {language === "ar"
            ? "اختر مؤذناً، وفعّل التنبيه المناسب لك. تشغيل الصوت تلقائياً يعتمد على إبقاء التطبيق مفتوحاً وسياسات المتصفح."
            : "Choose a Muadhin and notification mode. Automatic audio depends on keeping Noor open and browser policies."}
        </p>
        <div className="adhan-setting-grid">
          <label>
            {language === "ar" ? "المؤذن" : "Muadhin"}
            <select
              value={adhanSettings.muadhinId}
              onChange={(event) => {
                setAdhanSettings((current) => ({ ...current, muadhinId: event.target.value }));
                setAdhanMessage("");
              }}
            >
              {MUADHINS.map((muadhin) => (
                <option value={muadhin.id} key={muadhin.id}>
                  {language === "ar" ? muadhin.arabicName : muadhin.englishName}
                </option>
              ))}
            </select>
          </label>
          <label>
            {language === "ar" ? "نوع التنبيه" : "Alert type"}
            <select
              value={adhanSettings.mode}
              onChange={(event) =>
                setAdhanSettings((current) => ({
                  ...current,
                  mode: event.target.value as AdhanSettings["mode"],
                }))
              }
            >
              <option value="notification">
                {language === "ar" ? "إشعار فقط" : "Notification only"}
              </option>
              <option value="full">{language === "ar" ? "الأذان الكامل" : "Full Adhan"}</option>
              <option value="short">{language === "ar" ? "تنبيه قصير" : "Short alert"}</option>
            </select>
          </label>
          <label>
            {language === "ar" ? "التذكير قبل الصلاة" : "Reminder before prayer"}
            <select
              value={adhanSettings.minutesBefore}
              onChange={(event) =>
                setAdhanSettings((current) => ({
                  ...current,
                  minutesBefore: Number(event.target.value) as AdhanSettings["minutesBefore"],
                }))
              }
            >
              <option value={0}>{language === "ar" ? "وقت الصلاة" : "At prayer time"}</option>
              <option value={5}>5 {language === "ar" ? "دقائق" : "minutes"}</option>
              <option value={10}>10 {language === "ar" ? "دقائق" : "minutes"}</option>
              <option value={15}>15 {language === "ar" ? "دقائق" : "minutes"}</option>
            </select>
          </label>
        </div>
        <div className="adhan-selected-row">
          <div>
            <strong>
              {language === "ar" ? selectedMuadhin.arabicName : selectedMuadhin.englishName}
            </strong>
            <small>
              {language === "ar" ? selectedMuadhin.biographyAr : selectedMuadhin.biographyEn}
            </small>
          </div>
          <button
            type="button"
            className="button button--outline"
            onClick={() => previewMuadhin(selectedMuadhin.id)}
          >
            {language === "ar" ? "معاينة" : "Preview"}
          </button>
        </div>
        {selectedMuadhin.sourceUrl && (
          <p className="prayer-cache-note">
            {language === "ar" ? "المصدر والترخيص: " : "Source and licence: "}
            <a href={selectedMuadhin.sourceUrl} target="_blank" rel="noreferrer">
              {selectedMuadhin.sourceLabel}
            </a>
          </p>
        )}
        <div className="reminder-prayers">
          {PRAYER_NAMES.map((prayer) => (
            <label key={prayer.key}>
              <input
                type="checkbox"
                checked={adhanSettings.prayers[prayer.key]}
                onChange={(event) =>
                  setAdhanSettings((current) => ({
                    ...current,
                    prayers: { ...current.prayers, [prayer.key]: event.target.checked },
                  }))
                }
              />
              {prayer.arabic}
            </label>
          ))}
        </div>
        <label className="adhan-toggle-line">
          <input
            type="checkbox"
            checked={adhanSettings.enabled}
            onChange={(event) =>
              setAdhanSettings((current) => ({ ...current, enabled: event.target.checked }))
            }
          />
          {language === "ar" ? "تفعيل رفيق الأذان" : "Enable Adhan companion"}
        </label>
        <label className="adhan-toggle-line">
          <input
            type="checkbox"
            checked={adhanSettings.automaticPlayback}
            onChange={(event) =>
              setAdhanSettings((current) => ({
                ...current,
                automaticPlayback: event.target.checked,
              }))
            }
          />
          {language === "ar"
            ? "السماح بالتشغيل التلقائي عند توفره"
            : "Allow automatic playback when supported"}
        </label>
        {adhanMessage && <p role="status">{adhanMessage}</p>}
      </section>
      <section className="prayer-summary-card">
        <div className="section-card-heading">
          <div>
            <span className="eyebrow">{language === "ar" ? "متابعة بلطف" : "Gentle check-in"}</span>
            <h2>{language === "ar" ? "سجل الصلاة" : "Prayer check-ins"}</h2>
          </div>
          <span>{language === "ar" ? "آخر 7 أيام" : "Last 7 days"}</span>
        </div>
        <div className="prayer-week-summary">
          {Array.from({ length: 7 }, (_, index) => {
            const day = addCalendarDays(localDate, index - 6);
            const marks = prayerMarks[day]?.length ?? 0;
            return (
              <div key={day} title={`${day}: ${marks}/5`}>
                <span>
                  {new Intl.DateTimeFormat(language, {
                    weekday: "short",
                    timeZone: location.timezone,
                  }).format(new Date(`${day}T12:00:00`))}
                </span>
                <strong>{marks}/5</strong>
                <i style={{ height: `${Math.max(8, marks * 20)}%` }} />
              </div>
            );
          })}
        </div>
        <h3>
          {language === "ar"
            ? `أيام ${new Intl.DateTimeFormat("ar", { month: "long", timeZone: location.timezone }).format(now)}`
            : `${new Intl.DateTimeFormat("en", { month: "long", timeZone: location.timezone }).format(now)} days`}
        </h3>
        <div
          className="prayer-month-grid"
          role="list"
          aria-label={
            language === "ar" ? "ملخص إتمام الصلوات لهذا الشهر" : "Prayer check-ins this month"
          }
        >
          {Array.from(
            {
              length: new Date(
                Number(localDate.slice(0, 4)),
                Number(localDate.slice(5, 7)),
                0,
              ).getDate(),
            },
            (_, index) => {
              const day = `${localDate.slice(0, 7)}-${String(index + 1).padStart(2, "0")}`;
              const marks = prayerMarks[day]?.length ?? 0;
              return (
                <div
                  role="listitem"
                  key={day}
                  title={`${day}: ${marks}/5`}
                  aria-label={`${index + 1}: ${marks} ${language === "ar" ? "من خمس صلوات" : "of five prayers"}`}
                  className={marks === 5 ? "complete" : marks > 0 ? "partial" : ""}
                >
                  <span>{(index + 1).toLocaleString(language)}</span>
                </div>
              );
            },
          )}
        </div>
        <p>
          {language === "ar" ? "ملخص شهري محفوظ محليًا: " : "This month, saved locally: "}
          {Object.entries(prayerMarks)
            .filter(([day]) => day.startsWith(localDate.slice(0, 7)))
            .reduce((sum, [, marks]) => sum + marks.length, 0)}{" "}
          {language === "ar" ? "إتمام صلاة" : "prayer check-ins"}
        </p>
      </section>
      <section className="learning-guide">
        <div className="guide-intro">
          <span className="eyebrow">تعلم الأساسيات</span>
          <h2>إرشاد بسيط لممارستك.</h2>
          <p>مقدمة خطوة بخطوة. للمزيد من الأحكام التفصيلية، ارجع إلى عالم موثوق.</p>
          <div className="guide-tabs">
            <button
              className={learningTab === "wudu" ? "active" : ""}
              onClick={() => setLearningTab("wudu")}
            >
              <Droplets size={15} /> الوضوء
            </button>
            <button
              className={learningTab === "salah" ? "active" : ""}
              onClick={() => setLearningTab("salah")}
            >
              <MoonStar size={15} /> الصلاة
            </button>
          </div>
        </div>
        <div className="guide-steps">
          {(learningTab === "wudu" ? wuduSteps : salahSteps).map((step, index) => (
            <div className="guide-step" key={step}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <p>{step}</p>
            </div>
          ))}
          <p className="source-note">
            {learningTab === "wudu"
              ? "Quran 5:6 · Details of practice may differ by school of thought."
              : "Sahih al-Bukhari 631 · See also Quran 2:43 and 4:103."}
          </p>
        </div>
      </section>
    </div>
  );
}
