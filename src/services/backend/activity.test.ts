import { describe, expect, it } from "vitest";
import { aggregateActivityDays, getActivityLevel, type ActivityEvent } from "./activity";

describe("activity heatmap scoring", () => {
  it("maps completed activity scores to the five heatmap levels", () => {
    expect([0, 1, 2, 4, 7].map(getActivityLevel)).toEqual([0, 1, 2, 3, 4]);
  });

  it("aggregates counts and weighted scores by local activity date", () => {
    const events: ActivityEvent[] = [
      { activity_date: "2026-12-08", activity_count: 1, activity_score: 2 },
      { activity_date: "2026-12-08", activity_count: 3, activity_score: 3 },
      { activity_date: "2026-12-09", activity_count: 1, activity_score: 2 },
    ];

    expect(aggregateActivityDays(events)).toEqual(
      new Map([
        ["2026-12-08", { count: 4, score: 5 }],
        ["2026-12-09", { count: 1, score: 2 }],
      ]),
    );
  });
});
