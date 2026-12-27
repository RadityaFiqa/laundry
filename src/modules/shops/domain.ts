import { formatClock } from "@/shared/lib/clock";
import { addDays, type Day, dayOf, instantAt, weekdayOf } from "@/shared/lib/dates";
import type { OpeningHours } from "./contract";

export const DEFAULT_HOURS: OpeningHours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
  weekday,
  opensAt: "08:00",
  closesAt: "20:00",
}));

/** Laundry promised for a day is ready by then, or by closing time when the shop closes earlier. */
const READY_BY = "17:00";

/** Customers know the laundry, not only its branch. A name that already says both stays as it is. */
export const publicName = (business: string, branch: string) =>
  branch.toLowerCase().includes(business.toLowerCase()) ? branch : `${business} ${branch}`;

/** For each weekday, Monday first: when laundry is ready, or null when the branch is closed. */
export const readyTimes = (hours: OpeningHours) =>
  [1, 2, 3, 4, 5, 6, 7].map((weekday) => {
    const open = hours.find((day) => day.weekday === weekday);
    if (!open) return null;
    return open.closesAt < READY_BY || open.opensAt > READY_BY ? open.closesAt : READY_BY;
  });

/** Someone may still promise a closed day on purpose, for example for a regular customer. */
export const readyTimeOn = (day: Day, hours: OpeningHours) =>
  readyTimes(hours)[weekdayOf(day) - 1] ?? READY_BY;

/**
 * The day and time to promise, in the branch's own time zone. A closed day moves the promise to
 * the next open day, so customers never come to a closed shop.
 */
export function promiseReady(orderDate: Day, turnaroundDays: number, hours: OpeningHours) {
  const times = readyTimes(hours);
  for (let i = 0; i < 7; i++) {
    const date = addDays(orderDate, turnaroundDays + i);
    const time = times[weekdayOf(date) - 1];
    if (time) return { date, time };
  }
  throw new Error("A branch needs at least one open day.");
}

/** Like `promiseReady`, and never a time that has already passed. */
export function suggestReady(
  now: Date,
  turnaroundDays: number,
  hours: OpeningHours,
  timeZone: string,
) {
  const today = dayOf(now, timeZone);
  const ready = promiseReady(today, turnaroundDays, hours);
  if (instantAt(ready.date, ready.time, timeZone) > now) return ready;
  return promiseReady(addDays(ready.date, 1), 0, hours);
}

const WEEKDAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

/**
 * For customers: "Hari ini buka 08.00 - 20.00". Once the shop has closed for the day, or stays
 * closed today, it names the next time the door opens.
 */
export function describeToday(hours: OpeningHours, now: Date, timeZone: string) {
  const today = dayOf(now, timeZone);
  const time = now.toLocaleTimeString("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" });
  const on = (day: Day) => hours.find((row) => row.weekday === weekdayOf(day));
  const open = on(today);
  if (open && time < open.closesAt)
    return `Hari ini buka ${formatClock(open.opensAt)} - ${formatClock(open.closesAt)}`;
  for (let ahead = 1; ahead <= 7; ahead++) {
    const next = on(addDays(today, ahead));
    if (!next) continue;
    const name = ahead === 1 ? "besok" : `hari ${WEEKDAYS[next.weekday - 1]}`;
    return `${open ? "Sudah tutup" : "Hari ini tutup"}. Buka lagi ${name}, ${formatClock(next.opensAt)} - ${formatClock(next.closesAt)}`;
  }
  return null;
}
