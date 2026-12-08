import { getLocalDate } from "../prayer";
import { requireSupabase } from "../../lib/supabase";
import { toBackendError, type BackendError } from "./errors";

export const ACTIVITY_UPDATED_EVENT = "noor:activity-updated";

export type NoorActivityType =
  | "quran_reading"
  | "quran_goal"
  | "prayer_completed"
  | "lesson_completed"
  | "quiz_completed"
  | "adhkar_session";

export type ActivityEvent = {
  activity_date: string;
  activity_count: number;
  activity_score: number;
};

export type DailyActivity = {
  count: number;
  score: number;
};

export type ActivitySummary = {
  totalActiveDays: number;
  totalActivities: number;
  currentStreak: number;
  longestStreak: number;
};

export type ActivityResult<T> = { data: T; error: null } | { data: null; error: BackendError };

export function getActivityDate(now = new Date()): string {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  return getLocalDate(now, timezone);
}

export function getActivityLevel(score: number): 0 | 1 | 2 | 3 | 4 {
  if (score <= 0) return 0;
  if (score < 2) return 1;
  if (score < 4) return 2;
  if (score < 7) return 3;
  return 4;
}

export function aggregateActivityDays(events: ActivityEvent[]): Map<string, DailyActivity> {
  const days = new Map<string, DailyActivity>();
  for (const event of events) {
    const current = days.get(event.activity_date) ?? { count: 0, score: 0 };
    days.set(event.activity_date, {
      count: current.count + event.activity_count,
      score: current.score + event.activity_score,
    });
  }
  return days;
}

export async function recordNoorActivity(
  type: NoorActivityType,
  key: string,
  metadata: Record<string, string | number | boolean> = {},
): Promise<ActivityResult<{ recorded: boolean }>> {
  try {
    const result = await requireSupabase().rpc("record_my_activity", {
      p_activity_type: type,
      p_activity_key: key,
      p_activity_date: getActivityDate(),
      p_metadata: metadata,
    });
    if (result.error) return { data: null, error: toBackendError(result.error) };
    const recorded = result.data === true;
    if (recorded && typeof window !== "undefined") {
      window.dispatchEvent(new Event(ACTIVITY_UPDATED_EVENT));
    }
    return { data: { recorded }, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}

export async function fetchUserActivity(
  userId: string,
  startDate: string,
  endDate: string,
  localToday: string,
): Promise<ActivityResult<{ days: Map<string, DailyActivity>; summary: ActivitySummary }>> {
  try {
    const client = requireSupabase();
    const [eventsResult, summaryResult] = await Promise.all([
      client
        .from("user_activity_events")
        .select("activity_date, activity_count, activity_score")
        .eq("user_id", userId)
        .gte("activity_date", startDate)
        .lte("activity_date", endDate)
        .order("activity_date", { ascending: true }),
      client.rpc("get_my_activity_stats", { p_local_today: localToday }),
    ]);

    if (eventsResult.error) return { data: null, error: toBackendError(eventsResult.error) };
    if (summaryResult.error) return { data: null, error: toBackendError(summaryResult.error) };

    const events: ActivityEvent[] = (eventsResult.data ?? []).map((row) => ({
      activity_date: String(row.activity_date),
      activity_count: Number(row.activity_count),
      activity_score: Number(row.activity_score),
    }));
    const row = Array.isArray(summaryResult.data) ? summaryResult.data[0] : null;
    const summary: ActivitySummary = {
      totalActiveDays: Number(row?.total_active_days ?? 0),
      totalActivities: Number(row?.total_activities ?? 0),
      currentStreak: Number(row?.current_streak ?? 0),
      longestStreak: Number(row?.longest_streak ?? 0),
    };
    if (Object.values(summary).some((value) => !Number.isFinite(value) || value < 0)) {
      return {
        data: null,
        error: { code: "invalid_activity_summary", message: "Activity summary was invalid." },
      };
    }
    return { data: { days: aggregateActivityDays(events), summary }, error: null };
  } catch (error) {
    return { data: null, error: toBackendError(error) };
  }
}
