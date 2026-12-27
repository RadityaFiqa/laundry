import type { OpeningHours } from "./contract";

export const DEFAULT_HOURS: OpeningHours = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
  weekday,
  opensAt: "08:00",
  closesAt: "20:00",
}));

/** Laundry promised for a day is ready by then, or by closing time when the shop closes earlier. */
const READY_BY = "17:00";

/**
 * The day and time to promise, in the branch's own time zone. A closed day moves the promise to
 * the next open day, so customers never come to a closed shop.
 */
export function promiseReady(orderDate: string, turnaroundDays: number, hours: OpeningHours) {
  const day = new Date(`${orderDate}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + turnaroundDays);
  for (let i = 0; i < 7; i++) {
    const open = hours.find((h) => h.weekday === (day.getUTCDay() || 7));
    if (open) {
      const time = open.closesAt < READY_BY || open.opensAt > READY_BY ? open.closesAt : READY_BY;
      return { date: day.toISOString().slice(0, 10), time };
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  throw new Error("A branch needs at least one open day.");
}
