import { describe, expect, it } from "vitest";
import { fetchDailyVerse, getDailyVerseTranslation, selectDailyVerseReference } from "./dailyVerse";
import type { Chapter } from "../types";
import { afterEach, vi } from "vitest";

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

describe("fetchDailyVerse", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the verified fallback when chapter metadata is unavailable", async () => {
    const result = await fetchDailyVerse([], "2026-12-09");

    expect(result.isFallback).toBe(true);
    expect(result.chapterId).toBe(94);
    expect(result.verse.verse_key).toBe("94:5");
    expect(result.verse.text_uthmani).toBe("فَإِنَّ مَعَ الْعُسْرِ يُسْرًا");
    expect(getDailyVerseTranslation(result.verse)).toBe(
      "For indeed, with hardship [will be] ease.",
    );
  });

  it("caches a fetched verse for its date and preserves trusted API content", async () => {
    const cache = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => cache.get(key) ?? null,
      setItem: (key: string, value: string) => cache.set(key, value),
    });
    const verse = {
      id: 1,
      verse_number: 1,
      verse_key: "1:1",
      text_uthmani: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ",
      translations: [
        { text: "In the name of Allah, the Entirely Merciful, the Especially Merciful." },
      ],
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ verses: [verse] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const chapter = { ...chapters.find((item) => item.id === 1)!, verses_count: 1 };

    const first = await fetchDailyVerse([chapter], "2026-12-09");
    const second = await fetchDailyVerse([chapter], "2026-12-09");

    expect(first.verse).toEqual(verse);
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to a known authentic verse when Quran.com is unavailable", async () => {
    const cache = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => cache.get(key) ?? null,
      setItem: (key: string, value: string) => cache.set(key, value),
    });
    const fetchMock = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    const chapter = { ...chapters.find((item) => item.id === 1)!, verses_count: 1 };

    const result = await fetchDailyVerse([chapter], "2026-12-09");
    const reloaded = await fetchDailyVerse([chapter], "2026-12-09");

    expect(result.isFallback).toBe(true);
    expect(result.verse.verse_key).toBe("94:5");
    expect(reloaded).toEqual(result);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
