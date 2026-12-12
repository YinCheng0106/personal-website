import { expect, test } from "bun:test";
import {
  countdown,
  initialClock,
  localTarget,
  nextTick,
  SHOW_MS,
  showingFireworks,
  timeParts,
  updateClock,
} from "./clock";

const target = Date.parse("2027-01-01T00:00:00Z");
const read = (offset: number) => ({
  now: target + offset,
  target,
  minute: 0,
  zone: "UTC",
  visible: true,
  reduced: false,
});

test("starts with a timeless shell, then changes only on a displayed tick", () => {
  expect(initialClock.phase).toBe("INITIALIZING");
  const clock = updateClock(initialClock, read(-1601286000));
  expect(timeParts(clock.seconds)).toEqual([18, 12, 48, 6]);
  expect(updateClock(clock, read(-1601285001))).toBe(clock);
  expect(timeParts(clock.seconds - 1)).toEqual([18, 12, 48, 5]);
  expect(timeParts(86400)).toEqual([1, 0, 0, 0]);
  expect(timeParts(86399)).toEqual([0, 23, 59, 59]);
});

for (const [ms, phase, seconds] of [
  [-11_000, "COUNTDOWN", 11],
  [-10_001, "COUNTDOWN", 11],
  [-10_000, "FINAL_COUNTDOWN", 10],
  [-1, "FINAL_COUNTDOWN", 1],
  [0, "CELEBRATING", 0],
  [458_999, "CELEBRATING", 0],
  [459_000, "COMPLETED", 0],
  [365 * 86400_000, "COMPLETED", 0],
] as const) {
  test(`midnight ${ms} ms enters ${phase} with ${seconds} s left`, () => {
    expect(countdown(target + ms, target)).toEqual({ phase, seconds });
  });
}

test("late timers and foreground recovery skip elapsed phases in both directions", () => {
  const before = updateClock(initialClock, read(-11_000));
  const live = updateClock(before, read(350));
  expect(showingFireworks(live)).toBe(true);
  const hidden = updateClock(live, { ...read(450), visible: false });
  expect(showingFireworks(hidden)).toBe(false);
  const recovered = updateClock(hidden, read(500_000));
  expect(showingFireworks(recovered)).toBe(false);
  expect(recovered.phase).toBe("COMPLETED");
  expect(updateClock(recovered, read(-7800)).seconds).toBe(8);
  expect(nextTick(target + 350, null)).toBe(650);
});

test("reloading never extends the automatic window or rolls the year forward", () => {
  const reload = updateClock(initialClock, read(458_999));
  expect(showingFireworks(reload)).toBe(true);
  const expired = updateClock(reload, read(459_000));
  expect(showingFireworks(expired)).toBe(false);
  expect(updateClock(initialClock, read(459_001))).toEqual(expired);
});

test("stop persists, replay crosses automatic expiry and ends at its own deadline", () => {
  const live = updateClock(initialClock, read(0));
  const stopped = updateClock(live, read(120), true);
  expect(showingFireworks(updateClock(stopped, read(600)))).toBe(false);
  const replay = updateClock(stopped, read(458_321), true);
  const after = updateClock(replay, read(459_000));
  expect(after.phase).toBe("COMPLETED");
  expect(showingFireworks(after)).toBe(true);
  const end = 458_321 + SHOW_MS;
  expect(nextTick(target + end - 1, target + end)).toBe(1);
  expect(showingFireworks(updateClock(after, read(end - 1)))).toBe(true);
  const expired = updateClock(after, read(end));
  expect(showingFireworks(expired)).toBe(false);
  const again = updateClock(expired, read(end + 1), true);
  expect(showingFireworks(again)).toBe(true);
  expect(showingFireworks(updateClock(again, read(end + 2), true))).toBe(false);
  expect(showingFireworks(updateClock(again, read(end - 1)))).toBe(false);
});

test("motion changes suspend automatic effects and never animate a static request", () => {
  const quiet = { ...read(100), reduced: true };
  const reduced = updateClock(initialClock, quiet);
  expect(showingFireworks(reduced)).toBe(false);
  const live = updateClock(reduced, read(101));
  expect(showingFireworks(live)).toBe(true);
  expect(showingFireworks(updateClock(live, quiet))).toBe(false);
  const still = updateClock(reduced, quiet, true);
  expect(still.playback).toBe("static");
  expect(showingFireworks(updateClock(still, read(200)))).toBe(false);
});

test("the same instant follows changes of the device-local New Year", () => {
  const original = process.env.TZ;
  let clock = initialClock;
  try {
    for (const [zone, iso, phase] of [
      ["Asia/Taipei", "2026-12-31T16:00:00Z", "COMPLETED"],
      ["UTC", "2027-01-01T00:00:00Z", "CELEBRATING"],
      ["America/Los_Angeles", "2027-01-01T08:00:00Z", "COUNTDOWN"],
    ] as const) {
      process.env.TZ = zone;
      expect(localTarget()).toBe(Date.parse(iso));
      clock = updateClock(clock, { ...read(0), zone, target: localTarget() });
      expect(clock.zone).toBe(zone);
      expect(clock.phase).toBe(phase);
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});
