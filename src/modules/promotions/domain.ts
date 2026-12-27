import type { Day } from "@/shared/lib/dates";
import { formatRupiah, type Unit } from "@/shared/lib/format";
import type { PromotionState } from "./contract";

export type PricedLine = {
  serviceId: string | null;
  unit: Unit;
  unitPrice: number;
  quantity: number;
  /** What is left to pay for this line, after kilos from a package. */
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
  if (base === 0) return blocked("Tidak ada yang dibayar untuk layanan ini di nota.");
  const amount = rule.percentOff
    ? Math.floor((base * rule.percentOff) / 100)
    : (rule.amountOff ?? 0);
  return { amount: Math.min(amount, base), blocked: null };
}

export function voucherDiscount(amount: number, lines: PricedLine[]): Outcome {
  const base = laundryTotal(lines);
  return base === 0
    ? blocked("Tidak ada cucian yang dibayar di nota ini.")
    : { amount: Math.min(amount, base), blocked: null };
}
