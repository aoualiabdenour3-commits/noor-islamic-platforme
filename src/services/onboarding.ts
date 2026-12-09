import {
  DEFAULT_AVATAR_CONFIGURATION,
  parseAvatarConfiguration,
  type AvatarConfiguration,
} from "./backend/profile";
import { readStorage, writeStorage } from "./storage";

export const ONBOARDING_STORAGE_KEY = "noor.onboarding";
export const ONBOARDING_AVATAR_IDS = [
  "person-brother-0",
  "person-brother-3",
  "person-brother-7",
  "person-sister-0",
  "person-sister-3",
  "person-sister-7",
  "pattern-geometric",
  "pattern-star",
  "pattern-arch",
  "pattern-rosette",
  "symbol-crescent",
  "symbol-lantern",
  "initial-emerald",
  "initial-gold",
] as const;

export type OnboardingAvatarId = (typeof ONBOARDING_AVATAR_IDS)[number];
export type OnboardingPreferences = {
  version: 1;
  completed: boolean;
  displayName: string;
  avatarId: OnboardingAvatarId;
  avatar: AvatarConfiguration;
  language: "ar" | "en";
  interests: string[];
  learningTopics: string[];
  reciterId: number | null;
  ageGroup: "under-13" | "13-17" | "18-24" | "25-34" | "35-54" | "55-plus" | null;
  dailyQuranGoal: number;
  notifications: {
    prayer: boolean;
    quran: boolean;
    adhkar: boolean;
    verse: boolean;
  };
};

const AGE_GROUPS = ["under-13", "13-17", "18-24", "25-34", "35-54", "55-plus"] as const;
const INTEREST_IDS = ["quran", "adhkar", "stories", "learn", "prayer", "hadith", "history"];
const LEARNING_TOPIC_IDS = ["tafsir", "seerah", "fiqh", "arabic", "hadith", "history"];
const DEFAULT_ONBOARDING: OnboardingPreferences = {
  version: 1,
  completed: false,
  displayName: "",
  avatarId: "person-brother-0",
  avatar: DEFAULT_AVATAR_CONFIGURATION,
  language: "ar",
  interests: [],
  learningTopics: [],
  reciterId: null,
  ageGroup: null,
  dailyQuranGoal: 10,
  notifications: { prayer: false, quran: false, adhkar: false, verse: false },
};

export function createDefaultOnboarding(language: "ar" | "en" = "ar"): OnboardingPreferences {
  return {
    ...DEFAULT_ONBOARDING,
    language,
    notifications: { ...DEFAULT_ONBOARDING.notifications },
  };
}

export function parseOnboardingPreferences(value: unknown): OnboardingPreferences | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<OnboardingPreferences>;
  const validReciter =
    candidate.reciterId === null ||
    (typeof candidate.reciterId === "number" &&
      Number.isInteger(candidate.reciterId) &&
      candidate.reciterId > 0);
  const validAgeGroup =
    candidate.ageGroup === null ||
    (typeof candidate.ageGroup === "string" &&
      AGE_GROUPS.some((ageGroup) => ageGroup === candidate.ageGroup));
  if (
    candidate.version !== 1 ||
    typeof candidate.completed !== "boolean" ||
    typeof candidate.displayName !== "string" ||
    typeof candidate.avatarId !== "string" ||
    !ONBOARDING_AVATAR_IDS.includes(candidate.avatarId as OnboardingAvatarId) ||
    (candidate.language !== "ar" && candidate.language !== "en") ||
    !Array.isArray(candidate.interests) ||
    candidate.interests.length > INTEREST_IDS.length ||
    !candidate.interests.every((item) => typeof item === "string" && INTEREST_IDS.includes(item)) ||
    !Array.isArray(candidate.learningTopics) ||
    candidate.learningTopics.length > LEARNING_TOPIC_IDS.length ||
    !candidate.learningTopics.every(
      (item) => typeof item === "string" && LEARNING_TOPIC_IDS.includes(item),
    ) ||
    !validReciter ||
    !validAgeGroup ||
    !Number.isInteger(candidate.dailyQuranGoal) ||
    (candidate.dailyQuranGoal ?? 0) < 1 ||
    (candidate.dailyQuranGoal ?? 0) > 100 ||
    !candidate.notifications ||
    typeof candidate.notifications.prayer !== "boolean" ||
    typeof candidate.notifications.quran !== "boolean" ||
    typeof candidate.notifications.adhkar !== "boolean" ||
    typeof candidate.notifications.verse !== "boolean" ||
    !parseAvatarConfiguration(candidate.avatar)
  ) {
    return null;
  }
  return candidate as OnboardingPreferences;
}

export function readOnboardingPreferences(language: "ar" | "en" = "ar") {
  return (
    parseOnboardingPreferences(readStorage<unknown>(ONBOARDING_STORAGE_KEY, null)) ??
    createDefaultOnboarding(language)
  );
}

export function saveLocalOnboarding(preferences: OnboardingPreferences) {
  writeStorage(ONBOARDING_STORAGE_KEY, preferences);
  writeStorage("noor.onboarding.completed", preferences.completed);
}

export function applyOnboardingPreferencesLocally(preferences: OnboardingPreferences) {
  saveLocalOnboarding(preferences);
  writeStorage("noor.displayName", preferences.displayName);
  writeStorage("noor.avatar", preferences.avatar);
  writeStorage("noor.language", preferences.language);
  writeStorage("noor.preferredReciter", preferences.reciterId);
  const savedWird = readStorage<Record<string, unknown>>("noor.wird", {});
  writeStorage("noor.wird", {
    ...savedWird,
    goal: preferences.dailyQuranGoal,
    unit: "verses",
  });
  const savedPrayerReminders = readStorage("noor.prayerReminderSettings", {
    enabled: false,
    minutesBefore: 10,
    prayers: { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true },
  });
  writeStorage("noor.prayerReminderSettings", {
    ...savedPrayerReminders,
    enabled: preferences.notifications.prayer,
  });
}

export function isOnboardingCompleteLocally() {
  const saved = readOnboardingPreferences();
  return saved.completed || readStorage<boolean>("noor.onboarding.completed", false);
}
