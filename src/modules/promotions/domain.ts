import type { Day } from "@/shared/lib/dates";
import { formatRupiah, lineTotal, type Unit } from "@/shared/lib/format";
import type { PromotionState } from "./contract";

export type PricedLine = {
  serviceId: string | null;
  unit: Unit;
  unitPrice: number;
  quantity: number;
  subtotal: number;
};

type PromotionRule = {
  percentOff: number | null;
  amountOff: number | null;
  minSubtotal: number;
  serviceId: string | null;
  startsOn: Day;
  endsOn: Day | null;
  isActive: boolean;
};

export function promotionState(rule: PromotionRule, today: Day): PromotionState {
  if (!rule.isActive) return "off";
  if (rule.startsOn > today) return "scheduled";
  return rule.endsOn && rule.endsOn < today ? "ended" : "running";
}

/** Discounts apply to laundry, never to the sale of a prepaid package. */
const laundryTotal = (lines: PricedLine[], serviceId: string | null = null) =>
  lines
    .filter((line) => line.serviceId && (!serviceId || line.serviceId === serviceId))
    .reduce((sum, line) => sum + line.subtotal, 0);

type Outcome = { amount: number; blocked: string | null };
const blocked = (reason: string): Outcome => ({ amount: 0, blocked: reason });

export function promotionDiscount(rule: PromotionRule, lines: PricedLine[], today: Day): Outcome {
  if (promotionState(rule, today) !== "running")
    return blocked("Diskon ini tidak sedang berjalan.");
  if (laundryTotal(lines) < rule.minSubtotal)
    return blocked(`Untuk nota minimal ${formatRupiah(rule.minSubtotal)}.`);
  const base = laundryTotal(lines, rule.serviceId);
  if (base === 0) return blocked("Layanannya tidak ada di nota ini.");
  const amount = rule.percentOff
    ? Math.floor((base * rule.percentOff) / 100)
    : (rule.amountOff ?? 0);
  return { amount: Math.min(amount, base), blocked: null };
}

export function voucherDiscount(amount: number, lines: PricedLine[]): Outcome {
  const base = laundryTotal(lines);
  return base === 0
    ? blocked("Belum ada cucian di nota ini.")
    : { amount: Math.min(amount, base), blocked: null };
}

/** Kilos come out of the package first. Whatever it cannot cover is paid as usual. */
export function packageCover(
  owned: { serviceId: string; remaining: number },
  lines: PricedLine[],
): Outcome & { quantity: number } {
  const line = lines.find((item) => item.serviceId === owned.serviceId);
  if (!line) return { ...blocked("Layanan paketnya tidak ada di nota ini."), quantity: 0 };
  if (owned.remaining <= 0) return { ...blocked("Kilonya sudah habis."), quantity: 0 };
  const quantity = Math.min(line.quantity, owned.remaining);
  return { amount: lineTotal(line.unitPrice, quantity), blocked: null, quantity };
}

export const packageSaving = (servicePrice: number, quantity: number, price: number) =>
  Math.max(0, lineTotal(servicePrice, quantity) - price);
