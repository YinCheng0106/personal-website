import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { taipeiDay, terrainSeed, terrainPaths } from "./quiet-terrain";

test("the calendar changes at Taipei midnight, including leap and year boundaries", () => {
  for (const [before, after] of [
    ["2026-12-31", "2027-01-01"],
    ["2027-02-28", "2027-03-01"],
    ["2028-02-28", "2028-02-29"],
    ["2028-02-29", "2028-03-01"],
  ]) {
    expect(taipeiDay(new Date(before + "T15:59:59.999Z"))).toBe(before);
    expect(taipeiDay(new Date(before + "T16:00:00Z"))).toBe(after);
    expect(taipeiDay(new Date(after + "T00:00:00+08:00"))).toBe(after);
  }
});

test("replays the approved T-C contours in their original order", () => {
  const seed = terrainSeed("2026-12-30");
  const paths = terrainPaths(seed);
  expect(terrainSeed(taipeiDay(new Date("2026-12-29T08:00:00-08:00")))).toBe(
    seed,
  );
  expect(terrainPaths(seed)).toEqual(paths);
  expect(
    createHash("sha256")
      .update(paths.map((p) => p.d).join("|"))
      .digest("hex"),
  ).toBe("0e981ae43734edc02f8b4baa8b566882f0213685b9bf1481dd113c26481b4e81");
  expect(paths.slice(0, 4).map((p) => p.opacity)).toEqual([
    0.2, 0.39, 0.71, 0.77,
  ]);
});

test("a month of distinct bounded paths contains only complete quadratic curves", () => {
  const days = new Set<string>();
  for (let day = 1; day <= 31; day++) {
    const paths = terrainPaths(
      terrainSeed("2026-12-" + String(day).padStart(2, "0")),
    );
    expect(paths.length).toBe(18);
    days.add(paths.map((p) => p.d).join("|"));
    let curves = 0;
    for (const { d, opacity } of paths) {
      expect(opacity > 0 && opacity <= 1).toBe(true);
      expect(d.startsWith("M")).toBe(true);
      for (const segment of d.slice(1).split("M")) {
        const [move, curve, extra] = segment.split("Q");
        expect(extra).toBeUndefined();
        const start = move.split(" ");
        const coords = curve.replace(/Z$/, "").trim().split(" ");
        expect(start.length).toBe(2);
        expect(coords.length % 4).toBe(0);
        expect(coords.length).toBeGreaterThanOrEqual(24);
        expect(
          [...start, ...coords].every(
            (v, i) =>
              /^\d+(\.\d)?$/.test(v) && Number(v) <= (i % 2 ? 720 : 600),
          ),
        ).toBe(true);
        curves += coords.length / 4;
      }
    }
    expect(curves).toBeLessThanOrEqual(5000);
  }
  expect(days.size).toBe(31);
});
