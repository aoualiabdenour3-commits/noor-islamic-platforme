import { getLocalDate } from "./prayer";
import { readStorage, writeStorage } from "./storage";

export type WirdState = {
  goal: number;
  unit: "verses" | "pages";
  days: Record<string, string[]>;
};

export const WIRD_KEY = "noor.wird";
export const DEFAULT_WIRD: WirdState = { goal: 10, unit: "verses", days: {} };

export function readWird(): WirdState {
  const state = readStorage<Partial<WirdState>>(WIRD_KEY, DEFAULT_WIRD);
  return {
    goal: Number.isFinite(state.goal) ? Math.max(1, Math.floor(state.goal!)) : DEFAULT_WIRD.goal,
    unit: state.unit === "pages" ? "pages" : "verses",
    days: state.days && typeof state.days === "object" ? state.days : {},
  };
}

export function countWirdProgress(
  state: WirdState,
  date = getLocalDate(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"),
): number {
  return state.days[date]?.length ?? 0;
}

export function markWirdItem(
  state: WirdState,
  item: string,
  date = getLocalDate(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"),
): WirdState {
  const items = state.days[date] ?? [];
  if (items.includes(item)) return state;
  const next = { ...state, days: { ...state.days, [date]: [...items, item] } };
  writeStorage(WIRD_KEY, next);
  return next;
}

export function getWirdStreak(
  state: WirdState,
  today = getLocalDate(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"),
): number {
  const metGoal = (date: string) => (state.days[date]?.length ?? 0) >= state.goal;
  let cursor = metGoal(today) ? today : addDay(today, -1);
  let streak = 0;
  while (metGoal(cursor)) {
    streak += 1;
    cursor = addDay(cursor, -1);
  }
  return streak;
}

export function addDay(date: string, amount: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}
