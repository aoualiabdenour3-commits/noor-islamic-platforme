import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  ACTIVITY_UPDATED_EVENT,
  fetchUserActivity,
  getActivityDate,
  getActivityLevel,
  type ActivitySummary,
  type DailyActivity,
} from "../services/backend/activity";

type Props = {
  userId: string;
  language: "ar" | "en";
};

type Week = string[];

function shiftDate(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function getSixMonthWeeks(today: string): Week[] {
  const [year, month, day] = today.split("-").map(Number);
  const sixMonthsBack = new Date(Date.UTC(year, month - 7, 1));
  const firstDay = new Date(
    Date.UTC(
      sixMonthsBack.getUTCFullYear(),
      sixMonthsBack.getUTCMonth(),
      Math.min(
        day,
        new Date(
          Date.UTC(sixMonthsBack.getUTCFullYear(), sixMonthsBack.getUTCMonth() + 1, 0),
        ).getUTCDate(),
      ),
    ),
  );
  const start = shiftDate(firstDay.toISOString().slice(0, 10), -firstDay.getUTCDay());
  const weeks: Week[] = [];
  let cursor = start;
  while (cursor <= today) {
    weeks.push(Array.from({ length: 7 }, (_, index) => shiftDate(cursor, index)));
    cursor = shiftDate(cursor, 7);
  }
  return weeks;
}

function formatDate(date: string, language: "ar" | "en"): string {
  return new Intl.DateTimeFormat(language, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00.000Z`));
}

function formatCount(count: number, language: "ar" | "en"): string {
  const number = new Intl.NumberFormat(language).format(count);
  if (language === "ar") return `${number} نشاط`;
  return `${number} ${count === 1 ? "activity" : "activities"}`;
}

const EMPTY_SUMMARY: ActivitySummary = {
  totalActiveDays: 0,
  totalActivities: 0,
  currentStreak: 0,
  longestStreak: 0,
};

export default function ActivityHeatmap({ userId, language }: Props) {
  const today = getActivityDate();
  const weeks = useMemo(() => getSixMonthWeeks(today), [today]);
  const startDate = weeks[0]?.[0] ?? today;
  const [days, setDays] = useState<Map<string, DailyActivity>>(() => new Map());
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selectedDate, setSelectedDate] = useState(today);
  const [focusedDate, setFocusedDate] = useState(today);

  const loadActivity = useCallback(async () => {
    setLoading(true);
    setError(false);
    const result = await fetchUserActivity(userId, startDate, today, today);
    if (result.error) {
      setError(true);
      setLoading(false);
      return;
    }
    setDays(result.data.days);
    setSummary(result.data.summary);
    setLoading(false);
  }, [startDate, today, userId]);

  useEffect(() => {
    void loadActivity();
    const refresh = () => void loadActivity();
    window.addEventListener(ACTIVITY_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(ACTIVITY_UPDATED_EVENT, refresh);
  }, [loadActivity]);

  const selectedActivity = days.get(selectedDate) ?? { count: 0, score: 0 };
  const number = (value: number) => new Intl.NumberFormat(language).format(value);
  const weekdays =
    language === "ar"
      ? ["أح", "اث", "ثل", "أر", "خم", "جم", "سب"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const monthFormatter = new Intl.DateTimeFormat(language, {
    month: "short",
    timeZone: "UTC",
  });
  const monthLabels = weeks.flatMap((week, index) => {
    const firstOfMonth = week.find((date) => date.endsWith("-01"));
    if (!firstOfMonth && index !== 0) return [];
    const date = firstOfMonth ?? week[0];
    return [
      <span key={index} style={{ gridColumn: index + 1 }}>
        {monthFormatter.format(new Date(`${date}T12:00:00.000Z`))}
      </span>,
    ];
  });

  function moveFocus(date: string, amount: number) {
    const target = shiftDate(date, amount);
    if (target < startDate || target > today) return;
    setFocusedDate(target);
    document.getElementById(`activity-day-${target}`)?.focus();
  }

  return (
    <section className="activity-heatmap-card" aria-labelledby="activity-heatmap-title">
      <header className="activity-heatmap-heading">
        <div>
          <span className="eyebrow">
            {language === "ar" ? "رحلتك على نور" : "YOUR NOOR JOURNEY"}
          </span>
          <h2 id="activity-heatmap-title">{language === "ar" ? "النشاط" : "Activity"}</h2>
          <p>
            {language === "ar" ? "ثباتك وتقدمك على نور." : "Your consistency and progress on Noor."}
          </p>
        </div>
        {error && (
          <button
            className="activity-retry"
            type="button"
            onClick={() => void loadActivity()}
            disabled={loading}
          >
            <RefreshCw size={15} />
            {language === "ar" ? "إعادة المحاولة" : "Retry"}
          </button>
        )}
      </header>

      <div
        className="activity-summary"
        aria-label={language === "ar" ? "ملخص النشاط" : "Activity summary"}
      >
        {[
          [language === "ar" ? "أيام نشطة" : "Active days", summary.totalActiveDays],
          [language === "ar" ? "أنشطة مكتملة" : "Activities completed", summary.totalActivities],
          [language === "ar" ? "السلسلة الحالية" : "Current streak", summary.currentStreak],
          [language === "ar" ? "أطول سلسلة" : "Longest streak", summary.longestStreak],
        ].map(([label, value]) => (
          <div className="activity-stat" key={String(label)}>
            <strong>{loading || error ? "—" : number(Number(value))}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>

      {error ? (
        <div className="activity-state activity-state--error" role="alert">
          {language === "ar"
            ? "تعذر تحميل سجل النشاط. تأكد من اتصالك وحاول مجددًا."
            : "Activity could not be loaded. Check your connection and try again."}
        </div>
      ) : loading ? (
        <div
          className="activity-skeleton"
          role="status"
          aria-label={language === "ar" ? "جارٍ تحميل النشاط" : "Loading activity"}
        />
      ) : (
        <>
          <div className="activity-calendar-scroll" dir="ltr">
            <div className="activity-calendar">
              <div
                className="activity-month-labels"
                style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
                aria-hidden="true"
              >
                {monthLabels}
              </div>
              <div className="activity-calendar-body">
                <div className="activity-weekdays" aria-hidden="true">
                  {weekdays.map((label, index) => (
                    <span key={index}>{index % 2 === 0 ? label : ""}</span>
                  ))}
                </div>
                <div
                  className="activity-weeks"
                  role="group"
                  aria-label={
                    language === "ar" ? "نشاط آخر ستة أشهر" : "Activity in the last six months"
                  }
                  style={{ gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))` }}
                >
                  {weeks.map((week, weekIndex) => (
                    <div className="activity-week" key={weekIndex}>
                      {week.map((date) => {
                        const activity = days.get(date) ?? { count: 0, score: 0 };
                        const isFuture = date > today;
                        const label = `${formatDate(date, language)} · ${formatCount(activity.count, language)}`;
                        return (
                          <button
                            className={`activity-cell activity-level-${getActivityLevel(activity.score)}`}
                            data-tooltip={label}
                            id={`activity-day-${date}`}
                            key={date}
                            type="button"
                            disabled={isFuture}
                            tabIndex={date === focusedDate ? 0 : -1}
                            aria-label={label}
                            aria-pressed={selectedDate === date}
                            title={label}
                            onFocus={() => {
                              setSelectedDate(date);
                              setFocusedDate(date);
                            }}
                            onClick={() => setSelectedDate(date)}
                            onKeyDown={(event) => {
                              const offsets: Record<string, number> = {
                                ArrowLeft: -1,
                                ArrowRight: 1,
                                ArrowUp: -7,
                                ArrowDown: 7,
                              };
                              const offset = offsets[event.key];
                              if (offset !== undefined) {
                                event.preventDefault();
                                moveFocus(date, offset);
                              }
                            }}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="activity-calendar-footer">
            <p aria-live="polite">
              <strong>{formatDate(selectedDate, language)}</strong>
              <span>{formatCount(selectedActivity.count, language)}</span>
            </p>
            <div
              className="activity-legend"
              aria-label={language === "ar" ? "مستوى النشاط" : "Activity level"}
            >
              <span>{language === "ar" ? "أقل" : "Less"}</span>
              {[0, 1, 2, 3, 4].map((level) => (
                <span
                  className={`activity-cell activity-level-${level}`}
                  key={level}
                  aria-hidden="true"
                />
              ))}
              <span>{language === "ar" ? "أكثر" : "More"}</span>
            </div>
          </div>
          {summary.totalActivities === 0 && (
            <p className="activity-empty">
              {language === "ar"
                ? "ابدأ بقراءة القرآن أو إكمال درس، وستظهر خطواتك هنا."
                : "Read Quran or complete a lesson to see your progress here."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
