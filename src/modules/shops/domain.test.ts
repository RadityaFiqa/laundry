import { expect, it } from "vitest";
import { instantAt } from "@/shared/lib/dates";
import { openingHoursSchema } from "./contract";
import {
  DEFAULT_HOURS,
  describeToday,
  promiseReady,
  publicName,
  readyTimeOn,
  suggestReady,
} from "./domain";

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

it("never suggests a time that has passed, and skips closed days after that too", () => {
  const at = (day: string, time: string) => instantAt(day, time, "Asia/Jakarta");
  const suggest = (day: string, time: string, days: number) =>
    suggestReady(at(day, time), days, closedOnSunday, "Asia/Jakarta").date;
  expect(suggest("2026-12-25", "09:00", 0)).toBe("2026-12-25");
  expect(suggest("2026-12-25", "18:00", 0)).toBe("2026-12-26");
  expect(suggest("2026-12-26", "18:00", 0)).toBe("2026-12-28");
});

it("tells customers the name of the laundry and the branch", () => {
  expect(publicName("Bersih Jaya", "Pusat")).toBe("Bersih Jaya Pusat");
  expect(publicName("Bersih Jaya", "Bersih Jaya Melati")).toBe("Bersih Jaya Melati");
});

it("still knows a time for a closed day that someone picks on purpose", () =>
  expect(readyTimeOn("2026-12-27", closedOnSunday)).toBe("17:00"));

it("tells customers today's hours, or when the door opens again", () => {
  const at = (day: string, time: string) =>
    describeToday(closedOnSunday, instantAt(day, time, "Asia/Jakarta"), "Asia/Jakarta");
  expect(at("2026-12-26", "10:00")).toBe("Hari ini buka 08.00 - 20.00");
  expect(at("2026-12-26", "21:00")).toBe("Sudah tutup. Buka lagi hari Senin, 08.00 - 20.00");
  expect(at("2026-12-27", "10:00")).toBe("Hari ini tutup. Buka lagi besok, 08.00 - 20.00");
});

it.each([
  [[]],
  [[{ weekday: 1, opensAt: "20:00", closesAt: "08:00" }]],
  [[DEFAULT_HOURS[0], DEFAULT_HOURS[0]]],
])("rejects impossible hours", (value) => {
  expect(openingHoursSchema.safeParse(value).success).toBe(false);
});
