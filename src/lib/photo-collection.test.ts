import { test, expect } from "bun:test";
import { sampleMode } from "./photo-mode.mjs";
import { releasePhotos } from "./photo-collection";
test("keeps samples out of production even with a stray fixture flag", () => {
  expect(
    sampleMode({ VERCEL_ENV: "production", PHOTOS_FIXTURES: "sample" }),
  ).toBe("off");
  expect(sampleMode({ VERCEL: "1", PHOTOS_FIXTURES: "sample" })).toBe("off");
  expect(sampleMode({ VERCEL_ENV: "preview" })).toBe("sample");
  expect(sampleMode({})).toBe("off");
  expect(releasePhotos("", "not approved")).toEqual([]);
  expect(() => releasePhotos("b".repeat(64), "[]")).toThrow();
});
