import { expect, it } from "vitest";
import { assertCanErase, awayDays } from "./domain";

it("counts someone as away only after the limit", () => {
  expect(awayDays("2026-10-28", "2026-12-27", 60)).toBeNull();
  expect(awayDays("2026-10-27", "2026-12-27", 60)).toBe(61);
  expect(awayDays(null, "2026-12-27", 60)).toBeNull();
});

const settled = { hasOpenOrder: false, balanceDue: 0, packageKilos: 0 };
it.each([
  [{ ...settled, hasOpenOrder: true }, "Cuciannya"],
  [{ ...settled, balanceDue: 1 }, "Tagihannya"],
  [{ ...settled, packageKilos: 0.1 }, "Paketnya"],
])("keeps customers with unfinished business", (state, reason) =>
  expect(() => assertCanErase(state)).toThrow(reason),
);

it("lets the others go", () => expect(() => assertCanErase(settled)).not.toThrow());
