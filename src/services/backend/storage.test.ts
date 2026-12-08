import { describe, expect, it } from "vitest";
import { validateMediaFile } from "./storage";

function makeFile(name: string, type: string, size: number): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe("media upload validation", () => {
  it("allows supported images in the public content bucket", () => {
    expect(
      validateMediaFile(makeFile("cover.webp", "image/webp", 1024), "noor-public-content"),
    ).toBeNull();
  });

  it("rejects documents in the public content bucket", () => {
    expect(
      validateMediaFile(makeFile("notes.pdf", "application/pdf", 1024), "noor-public-content"),
    ).toMatchObject({ code: "invalid_file_type" });
  });

  it("rejects empty uploads", () => {
    expect(
      validateMediaFile(makeFile("empty.png", "image/png", 0), "noor-user-content"),
    ).toMatchObject({ code: "empty_file" });
  });

  it("applies the private-content bucket size limit", () => {
    expect(
      validateMediaFile(
        makeFile("worksheet.pdf", "application/pdf", 10 * 1024 * 1024 + 1),
        "noor-private-content",
      ),
    ).toMatchObject({ code: "file_too_large" });
  });

  it("rejects empty or excessively long names", () => {
    expect(validateMediaFile(makeFile("", "image/png", 1), "noor-user-content")).toMatchObject({
      code: "invalid_file_name",
    });
    expect(
      validateMediaFile(makeFile(`${"a".repeat(181)}.png`, "image/png", 1), "noor-user-content"),
    ).toMatchObject({ code: "invalid_file_name" });
  });
});
