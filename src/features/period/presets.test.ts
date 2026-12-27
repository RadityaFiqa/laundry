import { expect, it } from "vitest";
import { presetOf, presetPeriod } from "./presets";

it("knows the shop's months, also in January", () => {
  expect(presetPeriod("last-month", "2027-01-15")).toEqual({
    from: "2026-12-01",
    to: "2026-12-31",
  });
  expect(presetPeriod("last-month", "2027-03-31")).toEqual({
    from: "2027-02-01",
    to: "2027-02-28",
  });
  expect(presetPeriod("week", "2027-01-03")).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  expect(presetOf({ from: "2026-12-01", to: "2026-12-27" }, "2026-12-27")).toBe("month");
  expect(presetOf({ from: "2026-12-02", to: "2026-12-27" }, "2026-12-27")).toBeUndefined();
});
