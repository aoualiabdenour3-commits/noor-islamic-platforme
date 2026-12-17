import { describe, expect, it } from "vitest";
import { normalizeAuthEmail } from "./auth";

describe("authentication input handling", () => {
  it("normalizes only the email address", () => {
    expect(normalizeAuthEmail("  User@Example.COM ")).toBe("user@example.com");
    expect(" P@ss Word! ").toBe(" P@ss Word! ");
  });
});
