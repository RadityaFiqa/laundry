import "server-only";
import { type Period, periodInput } from "@/modules/expenses/contract";
import { type Day, dayOf } from "@/shared/lib/dates";

type Query = Record<string, string | string[] | undefined>;

/** Reads the period from the address. Anything unusable falls back to what the screen shows first. */
export function readPeriod(timeZone: string, query: Query, fallback: (today: Day) => Period) {
  const today = dayOf(new Date(), timeZone);
  const parsed = periodInput.safeParse({ from: query.from, to: query.to });
  return { today, period: parsed.data ?? fallback(today) };
}
