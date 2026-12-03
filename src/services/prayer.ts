import { readStorage, writeStorage } from "./storage";

export const PRAYER_CONFIG = {
  method: 19,
  timezone: "Africa/Algiers",
  fallbackLocation: {
    id: "algiers",
    name: "Algiers",
    arabicName: "الجزائر العاصمة",
    latitude: 36.7538,
    longitude: 3.0588,
    timezone: "Africa/Algiers",
  },
} as const;

export const PRAYER_NAMES = [
  { key: "Fajr", name: "Fajr", arabic: "الفجر" },
  { key: "Dhuhr", name: "Dhuhr", arabic: "الظهر" },
  { key: "Asr", name: "Asr", arabic: "العصر" },
  { key: "Maghrib", name: "Maghrib", arabic: "المغرب" },
  { key: "Isha", name: "Isha", arabic: "العشاء" },
] as const;

export type PrayerKey = (typeof PRAYER_NAMES)[number]["key"];
export type PrayerTimeKey = PrayerKey | "Sunrise";
export type PrayerLocation = {
  id: string;
  name: string;
  arabicName?: string;
  latitude: number;
  longitude: number;
  timezone: string;
};
export type PrayerTimings = Record<PrayerTimeKey, string>;
export type PrayerDay = {
  date: string;
  location: string;
  latitude: number;
  longitude: number;
  timezone: string;
  method: number;
  timings: PrayerTimings;
  fetchedAt: string;
};
export type PrayerAdjustments = Record<PrayerKey, number>;
export type NextPrayer = {
  key: PrayerKey;
  name: string;
  arabic: string;
  time: string;
  target: Date;
  isTomorrow: boolean;
};

export const PRAYER_METHODS = [
  { id: 19, name: "Algeria (19)" },
  { id: 1, name: "Karachi (1)" },
  { id: 2, name: "ISNA (2)" },
  { id: 3, name: "Muslim World League (3)" },
  { id: 4, name: "Umm Al-Qura (4)" },
  { id: 5, name: "Egyptian General Authority (5)" },
  { id: 12, name: "Union of Islamic Organizations of France (12)" },
  { id: 13, name: "Diyanet (13)" },
] as const;

export const PRAYER_CITIES: PrayerLocation[] = [
  PRAYER_CONFIG.fallbackLocation,
  { id: "oran", name: "Oran", arabicName: "وهران", latitude: 35.6969, longitude: -0.6331, timezone: PRAYER_CONFIG.timezone },
  { id: "constantine", name: "Constantine", arabicName: "قسنطينة", latitude: 36.365, longitude: 6.6147, timezone: PRAYER_CONFIG.timezone },
  { id: "annaba", name: "Annaba", arabicName: "عنابة", latitude: 36.9, longitude: 7.7667, timezone: PRAYER_CONFIG.timezone },
  { id: "tlemcen", name: "Tlemcen", arabicName: "تلمسان", latitude: 34.8888, longitude: -1.3187, timezone: PRAYER_CONFIG.timezone },
  { id: "setif", name: "Setif", arabicName: "سطيف", latitude: 36.1898, longitude: 5.4108, timezone: PRAYER_CONFIG.timezone },
];

export const DEFAULT_PRAYER_ADJUSTMENTS: PrayerAdjustments = {
  Fajr: 0,
  Dhuhr: 0,
  Asr: 0,
  Maghrib: 0,
  Isha: 0,
};

const CACHE_KEY = "noor.prayerTimesCache";
const LOCATION_KEY = "noor.prayerLocation";
const METHOD_KEY = "noor.prayerMethod";
const ADJUSTMENTS_KEY = "noor.prayerAdjustments";
const TIME_KEYS: PrayerTimeKey[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}

function isPrayerLocation(value: unknown): value is PrayerLocation {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.name === "string"
    && value.name.trim().length > 0
    && typeof value.latitude === "number"
    && Number.isFinite(value.latitude)
    && value.latitude >= -90
    && value.latitude <= 90
    && typeof value.longitude === "number"
    && Number.isFinite(value.longitude)
    && value.longitude >= -180
    && value.longitude <= 180
    && typeof value.timezone === "string"
    && isValidTimezone(value.timezone);
}

export function getSavedPrayerLocation(): PrayerLocation {
  const saved = readStorage<unknown>(LOCATION_KEY, PRAYER_CONFIG.fallbackLocation);
  return isPrayerLocation(saved) ? saved : PRAYER_CONFIG.fallbackLocation;
}

export function getSavedPrayerMethod(): number {
  const method = readStorage<unknown>(METHOD_KEY, PRAYER_CONFIG.method);
  return typeof method === "number" && PRAYER_METHODS.some((item) => item.id === method)
    ? method
    : PRAYER_CONFIG.method;
}

export function getSavedPrayerAdjustments(): PrayerAdjustments {
  const saved = readStorage<unknown>(ADJUSTMENTS_KEY, DEFAULT_PRAYER_ADJUSTMENTS);
  if (!isRecord(saved)) return DEFAULT_PRAYER_ADJUSTMENTS;
  const adjustments = { ...DEFAULT_PRAYER_ADJUSTMENTS };
  PRAYER_NAMES.forEach(({ key }) => {
    const value = saved[key];
    adjustments[key] = typeof value === "number" && Number.isFinite(value)
      ? Math.min(30, Math.max(-30, value))
      : 0;
  });
  return adjustments;
}

export function savePrayerLocation(location: PrayerLocation): void {
  writeStorage(LOCATION_KEY, location);
}

export function savePrayerMethod(method: number): void {
  writeStorage(METHOD_KEY, method);
}

export function savePrayerAdjustments(adjustments: PrayerAdjustments): void {
  writeStorage(ADJUSTMENTS_KEY, adjustments);
}

export function getLocalDate(date: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addCalendarDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function toApiDate(date: string): string {
  return date.split("-").reverse().join("-");
}

function parseTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function isPrayerDay(value: unknown): value is PrayerDay {
  if (!isRecord(value) || !isRecord(value.timings)) return false;
  const timings = value.timings;
  return typeof value.date === "string"
    && /^\d{4}-\d{2}-\d{2}$/.test(value.date)
    && typeof value.location === "string"
    && typeof value.latitude === "number"
    && Number.isFinite(value.latitude)
    && typeof value.longitude === "number"
    && Number.isFinite(value.longitude)
    && typeof value.timezone === "string"
    && isValidTimezone(value.timezone)
    && typeof value.method === "number"
    && typeof value.fetchedAt === "string"
    && Number.isFinite(Date.parse(value.fetchedAt))
    && TIME_KEYS.every((key) => parseTime(timings[key]) !== null);
}

function sameCoordinates(left: number, right: number): boolean {
  return left.toFixed(4) === right.toFixed(4);
}

export function getCachedPrayerDay(
  date: string,
  location: PrayerLocation,
  method: number,
): PrayerDay | null {
  const cached = readStorage<unknown>(CACHE_KEY, []);
  if (!Array.isArray(cached)) return null;
  return cached.find((item): item is PrayerDay => isPrayerDay(item)
    && item.date === date
    && item.method === method
    && sameCoordinates(item.latitude, location.latitude)
    && sameCoordinates(item.longitude, location.longitude)) ?? null;
}

function cachePrayerDay(day: PrayerDay): void {
  const current = readStorage<unknown>(CACHE_KEY, []);
  const valid = Array.isArray(current) ? current.filter(isPrayerDay) : [];
  const remaining = valid.filter((item) => !(item.date === day.date
    && item.method === day.method
    && sameCoordinates(item.latitude, day.latitude)
    && sameCoordinates(item.longitude, day.longitude)));
  writeStorage(CACHE_KEY, [day, ...remaining].slice(0, 20));
}

export async function fetchPrayerDay(
  location: PrayerLocation,
  date: string,
  method: number,
  signal?: AbortSignal,
): Promise<PrayerDay> {
  const url = new URL(`https://api.aladhan.com/v1/timings/${toApiDate(date)}`);
  url.searchParams.set("latitude", String(location.latitude));
  url.searchParams.set("longitude", String(location.longitude));
  url.searchParams.set("method", String(method));
  url.searchParams.set("timezonestring", location.timezone);

  const request = new AbortController();
  const abortRequest = () => request.abort();
  if (signal?.aborted) request.abort();
  else signal?.addEventListener("abort", abortRequest, { once: true });
  const timeout = window.setTimeout(abortRequest, 15_000);

  try {
    const response = await fetch(url, { signal: request.signal });
    if (!response.ok) throw new Error("Prayer-times service is unavailable.");

    const result: unknown = await response.json();
    if (!isRecord(result) || result.code !== 200 || !isRecord(result.data) || !isRecord(result.data.timings)) {
      throw new Error("The prayer-times response was invalid.");
    }

    const timings = {} as PrayerTimings;
    for (const key of TIME_KEYS) {
      const time = parseTime(result.data.timings[key]);
      if (!time) throw new Error(`The prayer-times response is missing ${key}.`);
      timings[key] = time;
    }

    const day: PrayerDay = {
      date,
      location: location.name,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone: location.timezone,
      method,
      timings,
      fetchedAt: new Date().toISOString(),
    };
    cachePrayerDay(day);
    return day;
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener("abort", abortRequest);
  }
}

export function formatAdjustedTime(time: string, adjustment = 0): string {
  const parsed = parseTime(time);
  if (!parsed) return "";
  const [hour, minute] = parsed.split(":").map(Number);
  const total = (hour * 60 + minute + adjustment + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function zonedParts(date: Date, timezone: string): Record<string, number> {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts
    .filter((part) => ["year", "month", "day", "hour", "minute"].includes(part.type))
    .map((part) => [part.type, Number(part.value)]));
}

function localDateTimeToDate(date: string, time: string, timezone: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute);
  let timestamp = desiredUtc;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = zonedParts(new Date(timestamp), timezone);
    const representedUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
    const nextTimestamp = timestamp + desiredUtc - representedUtc;
    if (nextTimestamp === timestamp) break;
    timestamp = nextTimestamp;
  }

  return new Date(timestamp);
}

export function findNextPrayer(
  today: PrayerDay,
  tomorrow: PrayerDay | null,
  adjustments: PrayerAdjustments,
  now: Date,
): NextPrayer | null {
  const candidates = PRAYER_NAMES.map((prayer) => ({
    ...prayer,
    time: formatAdjustedTime(today.timings[prayer.key], adjustments[prayer.key]),
    target: localDateTimeToDate(
      today.date,
      formatAdjustedTime(today.timings[prayer.key], adjustments[prayer.key]),
      today.timezone,
    ),
    isTomorrow: false,
  })).filter((prayer) => prayer.target.getTime() > now.getTime());

  if (candidates.length) {
    candidates.sort((left, right) => left.target.getTime() - right.target.getTime());
    return candidates[0];
  }

  if (!tomorrow || tomorrow.date !== addCalendarDays(today.date, 1)) return null;
  const fajrTime = formatAdjustedTime(tomorrow.timings.Fajr, adjustments.Fajr);
  return {
    ...PRAYER_NAMES[0],
    time: fajrTime,
    target: localDateTimeToDate(tomorrow.date, fajrTime, tomorrow.timezone),
    isTomorrow: true,
  };
}
