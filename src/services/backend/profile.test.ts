import { describe, expect, it } from "vitest";
import {
  AVATAR_VARIANT_COUNT,
  createAvatarConfiguration,
  DEFAULT_AVATAR_CONFIGURATION,
  parseAvatarConfiguration,
} from "./profile";

describe("avatar configuration", () => {
  it("creates a deterministic bounded configuration", () => {
    expect(createAvatarConfiguration("sister", 13)).toEqual({
      version: 1,
      category: "sister",
      variant: 1,
      seed: "noor-avatar-v1:sister:1",
    });
    expect(AVATAR_VARIANT_COUNT).toBe(12);
  });

  it("accepts valid saved values and falls back for malformed values", () => {
    expect(parseAvatarConfiguration(DEFAULT_AVATAR_CONFIGURATION)).toEqual(
      DEFAULT_AVATAR_CONFIGURATION,
    );
    expect(parseAvatarConfiguration({ category: "sister", variant: 2 })).toBeNull();
    expect(
      parseAvatarConfiguration({
        ...createAvatarConfiguration("brother", 1),
        seed: "different-seed",
      }),
    ).toBeNull();
    expect(
      parseAvatarConfiguration({
        ...createAvatarConfiguration("brother", 12),
        variant: 12,
      }),
    ).toBeNull();
  });
});
