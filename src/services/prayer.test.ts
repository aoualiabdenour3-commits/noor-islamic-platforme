import { describe, expect, it } from "vitest";
import { formatHijriDate, getQiblaBearing } from "./prayer";

describe("Qibla bearing", () => {
  it("returns a north-east bearing from Algiers", () => {
    expect(getQiblaBearing(36.7538, 3.0588)).toBeCloseTo(105.4, 0);
  });
});

describe("Hijri date", () => {
  it("uses the Umm al-Qura calendar when available", () => {
    expect(formatHijriDate(new Date("2026-12-05T12:00:00Z"), "en")).toContain("1448");
  });
});
