import { test, expect } from "bun:test";
import { layout } from "./photo-layout";
test("preserves order and bounds rows, including a short tail", () => {
  for (const desktop of [false, true])
    for (const n of [0, 1, 2, 4, 9, 24, 2000]) {
      const set = Array.from({ length: n }, (_, i) => ({
        width: [1200, 800, 1600, 500, 200, 2400, 900][i % 7],
        height: [800, 1200, 1000, 500, 1600, 400, 600][i % 7],
      }));
      const plan = layout(set, desktop);
      expect(plan.length).toEqual(n);
      expect(
        plan.every(
          ({ row }, i) =>
            !i || row === plan[i - 1].row || row === plan[i - 1].row + 1,
        ),
      ).toBe(true);
      expect(
        plan.every(
          ({ row, width }, i) =>
            !width.includes("NaN") &&
            (![4, 5].includes(i % 7) ||
              (row !== plan[i - 1]?.row && row !== plan[i + 1]?.row)),
        ),
      ).toBe(true);
    }
});
