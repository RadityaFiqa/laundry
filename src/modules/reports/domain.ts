import { addDays, addMonths, type Day, daysBetween } from "@/shared/lib/dates";
import type { Unit } from "@/shared/lib/format";
import type { Bucket, IncomeGroup, Series, Step } from "./contract";

type Dated = { day: Day; amount: number };

function stepFor(from: Day, to: Day): Step {
  const days = daysBetween(from, to) + 1;
  if (days <= 10) return "day";
  return days <= 62 ? "week" : "month";
}

/** Weeks are counted from the first day of the period: 1-7, 8-14, and so on. */
export function seriesOf(rows: Dated[], from: Day, to: Day): Series {
  const step = stepFor(from, to);
  const buckets: Bucket[] = [];
  for (let start = from; start <= to; ) {
    const next = step === "month" ? addMonths(start, 1) : addDays(start, step === "week" ? 7 : 1);
    const end = addDays(next, -1);
    buckets.push({ from: start, to: end < to ? end : to, amount: 0 });
    start = next;
  }
  for (const { day, amount } of rows) {
    const bucket = buckets.find((item) => day >= item.from && day <= item.to);
    if (bucket) bucket.amount += amount;
  }
  return { step, buckets };
}

/** Splits an amount by weight in whole rupiah. The parts always add up to the amount. */
export function splitAmount(amount: number, weights: number[]) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let left = amount;
  let weightLeft = total;
  return weights.map((weight) => {
    const part = weightLeft === 0 ? 0 : Math.round((left * weight) / weightLeft);
    left -= part;
    weightLeft -= weight;
    return part;
  });
}

type PaidLine = { orderId: string; name: string; unit: Unit; payable: number };

/** Money is received per order, so each payment is spread over the lines that had to be paid. */
export function incomeByService(paidByOrder: Map<string, number>, lines: PaidLine[]) {
  const linesOf = new Map<string, PaidLine[]>();
  for (const line of lines) linesOf.set(line.orderId, [...(linesOf.get(line.orderId) ?? []), line]);
  const groups = new Map<string, IncomeGroup>();
  for (const [orderId, paid] of paidByOrder) {
    const own = linesOf.get(orderId) ?? [];
    const parts = splitAmount(
      paid,
      own.map((line) => line.payable),
    );
    own.forEach((line, index) => {
      const kind = line.unit === "kg" ? "kilo" : line.unit === "package" ? "package" : "piece";
      const name = kind === "kilo" ? line.name : null;
      const key = `${kind}:${name}`;
      const group = groups.get(key) ?? { kind, name, amount: 0 };
      group.amount += parts[index] ?? 0;
      groups.set(key, group);
    });
  }
  return [...groups.values()]
    .filter((group) => group.amount > 0)
    .sort((a, b) => b.amount - a.amount);
}
