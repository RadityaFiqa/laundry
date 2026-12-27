import { expect, it } from "vitest";
import { openingHoursSchema } from "./contract";
import { DEFAULT_HOURS, promiseReady } from "./domain";

// 2026-12-25 is a Friday.
const closedOnSunday = DEFAULT_HOURS.filter((h) => h.weekday !== 7);

it("promises five in the afternoon on an open day", () => {
  expect(promiseReady("2026-12-25", 1, closedOnSunday)).toEqual({
    date: "2026-12-26",
    time: "17:00",
  });
});

it("moves a closed day to the next open one, also across a new year", () => {
  expect(promiseReady("2026-12-25", 2, closedOnSunday).date).toBe("2026-12-28");
  const onlyMonday = DEFAULT_HOURS.filter((h) => h.weekday === 1);
  expect(promiseReady("2026-12-29", 1, onlyMonday).date).toBe("2027-01-04");
});

it("uses closing time when the shop closes before five", () => {
  const hours = [{ weekday: 6, opensAt: "08:00", closesAt: "13:00" }];
  expect(promiseReady("2026-12-25", 1, hours)).toEqual({ date: "2026-12-26", time: "13:00" });
});

it.each([
  [[]],
  [[{ weekday: 1, opensAt: "20:00", closesAt: "08:00" }]],
  [[DEFAULT_HOURS[0], DEFAULT_HOURS[0]]],
])("rejects impossible hours", (value) => {
  expect(openingHoursSchema.safeParse(value).success).toBe(false);
});
