import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, Circle, Clock3, Droplets, MapPin, MoonStar, RefreshCw, Sun, Sunrise } from "lucide-react";
import { getTodayPrayerMarks, useApp } from "../contexts/AppContext";
import {
  addCalendarDays,
  fetchPrayerDay,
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
  const [locationMessage, setLocationMessage] = useState("");
  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const requestedDate = useRef("");
  const lastAttempt = useRef(0);
  const completed = getTodayPrayerMarks(prayerMarks);
  const localDate = getLocalDate(now, location.timezone);
  const nextPrayer = useMemo(
    () => today && today.date === localDate ? findNextPrayer(today, tomorrow, adjustments, now) : null,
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

  const chooseDeviceLocation = () => {
    setLocationMessage("");
    if (!navigator.geolocation) {
      setLocationMessage("الموقع الجغرافي غير متاح في هذا المتصفح.");
      return;
    }
    setLocationMessage("سيطلب المتصفح إذن الوصول إلى موقعك. لن يُحفظ إلا على هذا الجهاز.");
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
        setLocationMessage("تم تحديث الموقع. تُرسل الإحداثيات إلى AlAdhan لحساب المواقيت فقط.");
      },
      (geolocationError) => {
        const message = geolocationError.code === geolocationError.PERMISSION_DENIED
          ? "لم يتم منح إذن الموقع. يمكنك اختيار مدينة يدويًا."
          : "تعذر تحديد الموقع. اختر مدينة يدويًا أو حاول مجددًا.";
        setLocationMessage(message);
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
      <section className="page-heading"><div><span className="eyebrow">لحظة للوقوف</span><h1>الصلاة</h1><p>افرغ لحظتك لما يعيدك إلى ما يهم حقًا.</p></div><div className="prayer-heading-mark"><MoonStar size={27} /></div></section>
      <section className="next-prayer-card">
        <div className="next-prayer-top"><span className="eyebrow">الصلاة القادمة · {location.name}</span><span className="demo-pill demo-pill--light">{nextPrayer?.isTomorrow && tomorrowUsingCache ? "بيانات الغد مخزنة" : usingCache ? "بيانات اليوم مخزنة" : `طريقة الحساب ${method}`}</span></div>
        <div className="next-prayer-main"><div><h2>{nextPrayer?.arabic ?? "—"}</h2><p>{nextPrayerLabel}</p></div><div className="countdown-wrap"><span>الوقت المتبقي</span><strong>{countdown(remaining)}</strong></div></div>
        <div className="next-prayer-decoration" aria-hidden="true">☾</div>
      </section>

      <section className="prayer-settings">
        <div className="section-card-heading"><div><span className="eyebrow">إعدادات المواقيت</span><h2>الموقع وطريقة الحساب</h2></div><button className="prayer-refresh" type="button" onClick={() => void refreshSchedule()} aria-label="تحديث مواقيت الصلاة"><RefreshCw size={17} className={loading ? "spin" : ""} /></button></div>
        <div className="prayer-settings-grid">
          <label className="prayer-setting-field"><span>المدينة</span><select value={location.id} onChange={(event) => {
            const selected = PRAYER_CITIES.find((city) => city.id === event.target.value);
            if (selected) {
              setLocation(selected);
              setLocationMessage("");
            }
          }}>
            {!PRAYER_CITIES.some((city) => city.id === location.id) && <option value={location.id}>{location.name}</option>}
            {PRAYER_CITIES.map((city) => <option key={city.id} value={city.id}>{city.name} · {city.arabicName}</option>)}
          </select></label>
          <button className="button button--outline prayer-location-button" type="button" onClick={chooseDeviceLocation}><MapPin size={15} /> استخدم موقعي</button>
          <label className="prayer-setting-field"><span>طريقة الحساب</span><select value={method} onChange={(event) => setMethod(Number(event.target.value))}>
            {PRAYER_METHODS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>
        </div>
        {locationMessage && <p className="prayer-location-message" role="status">{locationMessage}</p>}
        <p className="prayer-location-note">يُحفظ اختيار الموقع على جهازك؛ تُرسل الإحداثيات إلى AlAdhan لحساب المواقيت فقط.</p>
      </section>

      <section className="prayer-times-section">
        <div className="section-card-heading"><div><span className="eyebrow">مواقيت اليوم · {date}</span><h2>الصلوات الخمس</h2></div><span className="live-source-pill">AlAdhan · {location.name}</span></div>
        {loading && !today && <div className="loading-panel compact"><span className="spinner" />جارٍ تحميل مواقيت الصلاة...</div>}
        {error && <div className="error-panel compact" role="alert"><AlertCircle size={18} /><span>{error}</span><button className="button button--outline" type="button" onClick={() => void refreshSchedule()}>إعادة المحاولة</button></div>}
        {usingCache && today && <p className="prayer-cache-note" role="status">تعذر التحديث؛ تُعرض بيانات مخزنة لليوم، آخر تحديث {getUpdatedTime(today.fetchedAt, location.timezone)}. تحقق من مسجدك المحلي.</p>}
        {nextPrayer?.isTomorrow && tomorrowUsingCache && tomorrow && <p className="prayer-cache-note" role="status">وقت فجر الغد مأخوذ من بيانات مخزنة، آخر تحديث {getUpdatedTime(tomorrow.fetchedAt, location.timezone)}.</p>}
        {today && <>
          <div className="prayer-list">{DISPLAY_ORDER.map((prayer, index) => {
            const isSunrise = prayer.key === "Sunrise";
            const isComplete = !isSunrise && completed.includes(prayer.key);
            const isNext = !isSunrise && prayer.key === nextPrayer?.key;
            return (
              <div className={`prayer-row ${isNext ? "prayer-row--next" : ""} ${isSunrise ? "prayer-row--sunrise" : ""}`} key={prayer.key}>
                <span className={`prayer-symbol prayer-symbol--${index}`}>{isSunrise ? <Sunrise size={17} /> : <Sun size={17} />}</span>
                <span className="prayer-name"><strong>{prayer.name}</strong><small>{prayer.arabic}</small>{isNext && <em>قادمة</em>}</span>
                <span className="prayer-time">{getDisplayedTime(prayer.key)}</span>
                {isSunrise ? <span className="prayer-no-check" aria-hidden="true">—</span> : <button className={`prayer-check ${isComplete ? "complete" : ""}`} onClick={() => togglePrayer(prayer.key)} aria-label={isComplete ? `إلغاء إتمام ${prayer.arabic}` : `إتمام ${prayer.arabic}`}>
                  {isComplete ? <Check size={16} /> : <Circle size={17} />}
                </button>}
              </div>
            );
          })}
          </div>
          <details className="prayer-adjustment-settings">
            <summary>ضبط دقائق المواقيت يدويًا</summary>
            <div className="prayer-adjustment-grid">{PRAYER_NAMES.map((prayer) => (
              <div className="prayer-adjustment-row" key={prayer.key}>
                <span><strong>{prayer.name}</strong><small>{prayer.arabic} · {adjustments[prayer.key] > 0 ? "+" : ""}{adjustments[prayer.key]} دقيقة</small></span>
                <button type="button" onClick={() => changeAdjustment(prayer.key, -1)} aria-label={`تقليل ${prayer.arabic} دقيقة`}>−</button>
                <button type="button" onClick={() => changeAdjustment(prayer.key, 1)} aria-label={`زيادة ${prayer.arabic} دقيقة`}>+</button>
              </div>
            ))}</div>
          </details>
        </>}
        <p className="disclaimer"><Clock3 size={14} /> الحسابات قد تختلف عن التوقيت الرسمي للمسجد المحلي؛ قارنها بتقويم مسجدك. الشروق معروض منفصلًا وليس صلاة.</p>
      </section>
      <section className="learning-guide">
        <div className="guide-intro"><span className="eyebrow">تعلم الأساسيات</span><h2>إرشاد بسيط لممارستك.</h2><p>مقدمة خطوة بخطوة. للمزيد من الأحكام التفصيلية، ارجع إلى عالم موثوق.</p><div className="guide-tabs"><button className={learningTab === "wudu" ? "active" : ""} onClick={() => setLearningTab("wudu")}><Droplets size={15} /> الوضوء</button><button className={learningTab === "salah" ? "active" : ""} onClick={() => setLearningTab("salah")}><MoonStar size={15} /> الصلاة</button></div></div>
        <div className="guide-steps">{(learningTab === "wudu" ? wuduSteps : salahSteps).map((step, index) => (
          <div className="guide-step" key={step}><span>{String(index + 1).padStart(2, "0")}</span><p>{step}</p></div>
        ))}<p className="source-note">{learningTab === "wudu" ? "Quran 5:6 · Details of practice may differ by school of thought." : "Sahih al-Bukhari 631 · See also Quran 2:43 and 4:103."}</p></div>
      </section>
    </div>
  );
}
