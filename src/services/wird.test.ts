import { describe, expect, it } from "vitest";
import { addDay, countWirdProgress, getWirdStreak, type WirdState } from "./wird";

const state: WirdState = {
  goal: 3,
  unit: "verses",
  days: {
    "2026-12-01": ["a", "b", "c"],
    "2026-12-02": ["a", "b", "c", "d"],
    "2026-12-03": ["a", "b", "c"],
    "2026-12-04": ["a"],
  },
};

describe("daily wird progress", () => {
  it("counts unique daily items", () => {
    expect(countWirdProgress(state, "2026-12-02")).toBe(4);
  });
  it("counts a streak ending yesterday when today is not complete", () => {
    expect(getWirdStreak(state, "2026-12-04")).toBe(3);
  });
  it("resets streak after a missed day without guilt messaging", () => {
    expect(getWirdStreak(state, "2026-12-05")).toBe(0);
  });
  it("moves dates across month boundaries", () => {
    expect(addDay("2026-12-01", -1)).toBe("2026-11-30");
  });
});
