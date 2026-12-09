import { describe, expect, it } from "vitest";
import { selectDailyVerseReference } from "./dailyVerse";
import type { Chapter } from "../types";

const chapters: Chapter[] = [
  {
    id: 2,
    name_arabic: "البقرة",
    name_simple: "Al-Baqarah",
    verses_count: 3,
    revelation_place: "madinah",
    translated_name: { name: "The Cow" },
  },
  {
    id: 1,
    name_arabic: "الفاتحة",
    name_simple: "Al-Fatihah",
    verses_count: 2,
    revelation_place: "makkah",
    translated_name: { name: "The Opening" },
  },
];

describe("selectDailyVerseReference", () => {
  it("selects the same verse for the same date regardless of chapter ordering", () => {
    const first = selectDailyVerseReference(chapters, "2026-12-09");
    const second = selectDailyVerseReference([...chapters].reverse(), "2026-12-09");

    expect(first).toEqual(second);
  });

  it("advances the selected verse on a new day", () => {
    const today = selectDailyVerseReference(chapters, "2026-12-09");
    const tomorrow = selectDailyVerseReference(chapters, "2026-12-10");

    expect(today).not.toEqual(tomorrow);
  });

  it("uses validated verse counts and rejects invalid dates", () => {
    expect(selectDailyVerseReference(chapters, "2026-02-30")).toBeNull();
    expect(selectDailyVerseReference([], "2026-12-09")).toBeNull();
  });
});
