import { describe, expect, it } from "vitest";
import {
  createDefaultOnboarding,
  ONBOARDING_AVATAR_IDS,
  parseOnboardingPreferences,
} from "./onboarding";

describe("onboarding preferences", () => {
  it("provides a default profile and at least twelve avatar choices", () => {
    const defaults = createDefaultOnboarding("en");
    expect(defaults).toMatchObject({
      version: 1,
      completed: false,
      language: "en",
      dailyQuranGoal: 10,
      avatarId: "person-brother-0",
    });
    expect(ONBOARDING_AVATAR_IDS.length).toBeGreaterThanOrEqual(12);
  });

  it("accepts a complete saved profile and rejects invalid stored choices", () => {
    const saved = {
      ...createDefaultOnboarding(),
      completed: true,
      interests: ["quran", "prayer"],
      learningTopics: ["tafsir"],
      notifications: { prayer: true, quran: false, adhkar: true, verse: false },
    };
    expect(parseOnboardingPreferences(saved)).toEqual(saved);
    expect(parseOnboardingPreferences({ ...saved, dailyQuranGoal: 0 })).toBeNull();
    expect(parseOnboardingPreferences({ ...saved, interests: ["made-up-interest"] })).toBeNull();
    expect(parseOnboardingPreferences({ ...saved, avatarId: "unknown-avatar" })).toBeNull();
  });
});
