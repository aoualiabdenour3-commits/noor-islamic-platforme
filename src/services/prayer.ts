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

const WILAYAS: Array<[string, string, number, number]> = [
  ["Adrar", "أدرار", 27.8743, -0.2939],
  ["Chlef", "الشلف", 36.1653, 1.3345],
  ["Laghouat", "الأغواط", 33.8, 2.865],
  ["Oum El Bouaghi", "أم البواقي", 35.8754, 7.1135],
  ["Batna", "باتنة", 35.555, 6.1741],
  ["Bejaia", "بجاية", 36.7509, 5.0567],
  ["Biskra", "بسكرة", 34.8504, 5.7281],
  ["Bechar", "بشار", 31.6167, -2.2167],
  ["Blida", "البليدة", 36.47, 2.8277],
  ["Bouira", "البويرة", 36.3749, 3.902],
  ["Tamanrasset", "تمنراست", 22.785, 5.5228],
  ["Tebessa", "تبسة", 35.4042, 8.1242],
  ["Tlemcen", "تلمسان", 34.8888, -1.3188],
  ["Tiaret", "تيارت", 35.371, 1.3169],
  ["Tizi Ouzou", "تيزي وزو", 36.7169, 4.0497],
  ["Algiers", "الجزائر العاصمة", 36.7538, 3.0588],
  ["Djelfa", "الجلفة", 34.6728, 3.263],
  ["Jijel", "جيجل", 36.821, 5.7667],
  ["Setif", "سطيف", 36.1911, 5.4137],
  ["Saida", "سعيدة", 34.8303, 0.1517],
  ["Skikda", "سكيكدة", 36.8762, 6.9092],
  ["Sidi Bel Abbes", "سيدي بلعباس", 35.1899, -0.6309],
  ["Annaba", "عنابة", 36.9, 7.7667],
  ["Guelma", "قالمة", 36.4621, 7.4261],
  ["Constantine", "قسنطينة", 36.365, 6.6147],
  ["Medea", "المدية", 36.2679, 2.7502],
  ["Mostaganem", "مستغانم", 35.9311, 0.0892],
  ["M'Sila", "المسيلة", 35.7058, 4.5419],
  ["Mascara", "معسكر", 35.3966, 0.1403],
  ["Ouargla", "ورقلة", 31.952, 5.333],
  ["Oran", "وهران", 35.6969, -0.6331],
  ["El Bayadh", "البيض", 33.6831, 1.0193],
  ["Illizi", "إليزي", 26.4833, 8.4667],
  ["Bordj Bou Arreridj", "برج بوعريريج", 36.0732, 4.7611],
  ["Boumerdes", "بومرداس", 36.7595, 3.4724],
  ["El Tarf", "الطارف", 36.7672, 8.3138],
  ["Tindouf", "تندوف", 27.6742, -8.1478],
  ["Tissemsilt", "تيسمسيلت", 35.6072, 1.8108],
  ["El Oued", "الوادي", 33.3561, 6.8632],
  ["Khenchela", "خنشلة", 35.4358, 7.1433],
  ["Souk Ahras", "سوق أهراس", 36.2864, 7.9511],
  ["Tipaza", "تيبازة", 36.5897, 2.4475],
  ["Mila", "ميلة", 36.4503, 6.2644],
  ["Ain Defla", "عين الدفلى", 36.2641, 1.9679],
  ["Naama", "النعامة", 33.2667, -0.3167],
  ["Ain Temouchent", "عين تموشنت", 35.2975, -1.1404],
  ["Ghardaia", "غرداية", 32.4909, 3.6735],
  ["Relizane", "غليزان", 35.7373, 0.55599],
  ["Timimoun", "تيميمون", 29.2639, 0.231],
  ["Bordj Badji Mokhtar", "برج باجي مختار", 21.327, 0.955],
  ["Ouled Djellal", "أولاد جلال", 34.4333, 5.0667],
  ["Beni Abbes", "بني عباس", 30.1333, -2.1667],
  ["In Salah", "عين صالح", 27.197, 2.48],
  ["In Guezzam", "عين قزام", 19.5667, 5.7667],
  ["Touggourt", "تقرت", 33.1, 6.0667],
  ["Djanet", "جانت", 24.55, 9.4833],
  ["El M'Ghair", "المغير", 33.95, 5.9167],
  ["El Meniaa", "المنيعة", 30.5833, 2.8833],
];
export const PRAYER_CITIES: PrayerLocation[] = WILAYAS.map(
  ([name, arabicName, latitude, longitude]) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name,
    arabicName,
    latitude,
    longitude,
    timezone: PRAYER_CONFIG.timezone,
  }),
);

export function getQiblaBearing(latitude: number, longitude: number): number {
  const kaabaLat = (21.4225 * Math.PI) / 180;
  const lat = (latitude * Math.PI) / 180;
  const deltaLon = ((39.8262 - longitude) * Math.PI) / 180;
  const y = Math.sin(deltaLon);
  const x = Math.cos(lat) * Math.tan(kaabaLat) - Math.sin(lat) * Math.cos(deltaLon);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function formatHijriDate(date: Date, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      calendar: "islamic-umalqura",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(locale, {
      calendar: "islamic",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  }
}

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
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    typeof value.latitude === "number" &&
    Number.isFinite(value.latitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.longitude) &&
    value.longitude >= -180 &&
    value.longitude <= 180 &&
    typeof value.timezone === "string" &&
    isValidTimezone(value.timezone)
  );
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
    adjustments[key] =
      typeof value === "number" && Number.isFinite(value) ? Math.min(30, Math.max(-30, value)) : 0;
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
  return (
    typeof value.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
    typeof value.location === "string" &&
    typeof value.latitude === "number" &&
    Number.isFinite(value.latitude) &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.longitude) &&
    typeof value.timezone === "string" &&
    isValidTimezone(value.timezone) &&
    typeof value.method === "number" &&
    typeof value.fetchedAt === "string" &&
    Number.isFinite(Date.parse(value.fetchedAt)) &&
    TIME_KEYS.every((key) => parseTime(timings[key]) !== null)
  );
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
  return (
    cached.find(
      (item): item is PrayerDay =>
        isPrayerDay(item) &&
        item.date === date &&
        item.method === method &&
        sameCoordinates(item.latitude, location.latitude) &&
        sameCoordinates(item.longitude, location.longitude),
    ) ?? null
  );
}

function cachePrayerDay(day: PrayerDay): void {
  const current = readStorage<unknown>(CACHE_KEY, []);
  const valid = Array.isArray(current) ? current.filter(isPrayerDay) : [];
  const remaining = valid.filter(
    (item) =>
      !(
        item.date === day.date &&
        item.method === day.method &&
        sameCoordinates(item.latitude, day.latitude) &&
        sameCoordinates(item.longitude, day.longitude)
      ),
  );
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
    if (
      !isRecord(result) ||
      result.code !== 200 ||
      !isRecord(result.data) ||
      !isRecord(result.data.timings)
    ) {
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
  return Object.fromEntries(
    parts
      .filter((part) => ["year", "month", "day", "hour", "minute"].includes(part.type))
      .map((part) => [part.type, Number(part.value)]),
  );
}

function localDateTimeToDate(date: string, time: string, timezone: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const desiredUtc = Date.UTC(year, month - 1, day, hour, minute);
  let timestamp = desiredUtc;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = zonedParts(new Date(timestamp), timezone);
    const representedUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
    );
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
