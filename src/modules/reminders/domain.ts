import { AppError } from "@/shared/lib/app-error";
import { addDays, type Day } from "@/shared/lib/dates";
import { formatLongDate, formatRupiah, formatShortDate } from "@/shared/lib/format";
import { DAILY_LIMIT } from "./contract";

const PERIODS = [30, 60, 90];
/** The usual periods, with the one the branch chose. */
export const periodChoices = (setting: number) =>
  [...new Set([...PERIODS, setting])].sort((a, b) => a - b);

/** Null once the customer may be reminded again. */
export function waitingFor(remindedOn: Day | null, cooldownDays: number, today: Day) {
  if (!remindedOn) return null;
  const until = addDays(remindedOn, cooldownDays);
  return until > today ? { remindedOn, until } : null;
}

export function assertCanRemind(state: {
  acceptsReminders: boolean;
  hasOpenOrder: boolean;
  hasPackage: boolean;
  /** Null for someone who never came. */
  awayDays: number | null;
  minimumDays: number;
  waiting: { remindedOn: Day; until: Day } | null;
  sentToday: number;
}) {
  const refuse = (message: string) => {
    throw new AppError("RULE_VIOLATION", message);
  };
  if (!state.acceptsReminders) refuse("Pelanggan ini tidak mau dikirimi pengingat.");
  if (state.waiting)
    refuse(
      `Sudah diingatkan ${formatShortDate(state.waiting.remindedOn)}. Tunggu sampai ${formatShortDate(state.waiting.until)}.`,
    );
  if (state.hasOpenOrder) refuse("Cuciannya masih di toko.");
  if (state.hasPackage) refuse("Paketnya masih aktif.");
  if (state.awayDays === null || state.awayDays <= state.minimumDays)
    refuse("Pelanggan ini baru saja datang.");
  if (state.sentToday >= DAILY_LIMIT)
    refuse(`Sudah ${DAILY_LIMIT} pengingat hari ini. Lanjutkan besok supaya nomor toko aman.`);
}

const STOP = "Tidak ingin menerima pesan seperti ini? Balas STOP.";
const ABOUT_DISCOUNT = /\{(nilai|tanggal)\}/;

/** Whatever the text says, it always tells how to stop. */
export const withStop = (text: string) => (/\bSTOP\b/.test(text) ? text : `${text}\n\n${STOP}`);

/** Without a discount, the rest of the line is left out from the sentence that mentions it. */
const leaveOutDiscount = (template: string) =>
  template
    .split("\n")
    .map((line) => {
      const sentences = line.split(/(?<=[.!?])\s+/);
      const first = sentences.findIndex((sentence) => ABOUT_DISCOUNT.test(sentence));
      return first < 0 ? line : sentences.slice(0, first).join(" ");
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");

export function reminderText(
  template: string,
  values: {
    customerName: string;
    shopName: string;
    discount: { amount: number; validUntil: Day } | null;
  },
) {
  const { discount } = values;
  const words: Record<string, string> = {
    "{nama}": values.customerName,
    "{toko}": values.shopName,
    "{nilai}": discount ? formatRupiah(discount.amount) : "",
    "{tanggal}": discount ? formatLongDate(discount.validUntil) : "",
  };
  // One pass, so a customer name that looks like a placeholder is left alone.
  const text = (discount ? template : leaveOutDiscount(template)).replace(
    /\{[a-z]+\}/g,
    (word) => words[word] ?? word,
  );
  return withStop(text.trim());
}
