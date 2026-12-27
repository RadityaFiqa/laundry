/** Calendar days are "YYYY-MM-DD" in the shop's time zone. Instants are Date objects. */
export type Day = string;

const formatters = new Map<string, Intl.DateTimeFormat>();
function parts(instant: Date, timeZone: string) {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return Object.fromEntries(formatter.formatToParts(instant).map((p) => [p.type, p.value]));
}

export function dayOf(instant: Date, timeZone: string): Day {
  const { year, month, day } = parts(instant, timeZone);
  return `${year}-${month}-${day}`;
}

/** The instant at which a clock in the shop shows this day and time. */
export function instantAt(day: Day, time: string, timeZone: string) {
  const guess = new Date(`${day}T${time}:00Z`);
  const p = parts(guess, timeZone);
  const shown = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  return new Date(guess.getTime() - (shown - guess.getTime()));
}

export function addDays(day: Day, count: number): Day {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export const daysBetween = (from: Day, to: Day) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** ISO weekday: 1 is Monday, 7 is Sunday. */
export const weekdayOf = (day: Day) => new Date(`${day}T00:00:00Z`).getUTCDay() || 7;

export const startOfMonth = (day: Day): Day => `${day.slice(0, 7)}-01`;

/** `startOfMonth` of the month `count` months away. */
export function addMonths(day: Day, count: number): Day {
  const date = new Date(`${startOfMonth(day)}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return date.toISOString().slice(0, 10);
}

const isRealDay = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
export const isDay = (value: unknown): value is Day =>
  typeof value === "string" && isRealDay(value);

/** For a laundry that has no branch yet. */
export const DEFAULT_TIME_ZONE = "Asia/Jakarta";
