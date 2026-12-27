import { dayOf, daysBetween } from "@/shared/lib/dates";

const DAY_MS = 86_400_000;
export const lapsedSince = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS);

export const daysAway = (lastWashAt: Date | null, now: Date, timeZone: string) =>
  lastWashAt ? Math.max(0, daysBetween(dayOf(lastWashAt, timeZone), dayOf(now, timeZone))) : null;
