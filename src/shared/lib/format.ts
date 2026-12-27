import { addDays, type Day, dayOf } from "./dates";

export const formatNumber = (value: number) => value.toLocaleString("id-ID");
export const formatRupiah = (amount: number) =>
  amount < 0 ? `-Rp${formatNumber(-amount)}` : `Rp${formatNumber(amount)}`;

export type Unit = "kg" | "piece" | "pair" | "package";
const UNIT_LABEL: Record<Unit, string> = {
  kg: "kg",
  piece: "potong",
  pair: "pasang",
  package: "paket",
};
export const formatQuantity = (quantity: number, unit: Unit) =>
  `${formatNumber(quantity)} ${UNIT_LABEL[unit]}`;
export const unitLabel = (unit: Unit) => UNIT_LABEL[unit];

/** Price times quantity, rounded like the database does. Quantities have at most one decimal. */
export const lineTotal = (price: number, quantity: number) =>
  Math.round((price * Math.round(quantity * 10)) / 10);

const read = (value: Date, timeZone: string, options: Intl.DateTimeFormatOptions) => {
  const list = new Intl.DateTimeFormat("id-ID", {
    timeZone,
    hourCycle: "h23",
    ...options,
  }).formatToParts(value);
  return (type: Intl.DateTimeFormatPartTypes) =>
    list.find((part) => part.type === type)?.value ?? "";
};
const noon = (day: Day) => new Date(`${day}T12:00:00Z`);

export function formatTime(value: string | Date, timeZone: string) {
  const get = read(new Date(value), timeZone, { hour: "2-digit", minute: "2-digit" });
  return `${get("hour")}.${get("minute")}`;
}

/** Sel 29 Des */
export function formatDay(day: Day) {
  const get = read(noon(day), "UTC", { weekday: "short", day: "numeric", month: "short" });
  return `${get("weekday")} ${get("day")} ${get("month")}`;
}

/** 29 Des */
export const formatShortDate = (day: Day) => formatDay(day).split(" ").slice(1).join(" ");

/** 29 Desember 2026 */
export function formatLongDate(day: Day) {
  const get = read(noon(day), "UTC", { day: "numeric", month: "long", year: "numeric" });
  return `${get("day")} ${get("month")} ${get("year")}`;
}

/** Sel 29 Des, 17.00 */
export const formatDateTime = (value: string | Date, timeZone: string) =>
  `${formatDay(dayOf(new Date(value), timeZone))}, ${formatTime(value, timeZone)}`;

/** Hari ini, 17.00 */
export function formatRelative(value: string | Date, timeZone: string, now: number) {
  const day = dayOf(new Date(value), timeZone);
  const today = dayOf(new Date(now), timeZone);
  const names: Record<Day, string> = {
    [today]: "Hari ini",
    [addDays(today, 1)]: "Besok",
    [addDays(today, -1)]: "Kemarin",
  };
  return `${names[day] ?? formatDay(day)}, ${formatTime(value, timeZone)}`;
}

/** The same inside a sentence: "Terakhir masuk hari ini, 17.00" */
export const formatRelativeLower = (value: string | Date, timeZone: string, now: number) =>
  formatRelative(value, timeZone, now).replace(/^(Hari|Besok|Kemarin)/, (word) =>
    word.toLowerCase(),
  );

/** 1 - 27 Desember 2026 */
export function formatRange(from: Day, to: Day) {
  if (from === to) return formatLongDate(from);
  const [toLong, fromLong] = [formatLongDate(to), formatLongDate(from)];
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))} - ${toLong}`;
  return from.slice(0, 4) === to.slice(0, 4)
    ? `${fromLong.slice(0, -5)} - ${toLong}`
    : `${fromLong} - ${toLong}`;
}
