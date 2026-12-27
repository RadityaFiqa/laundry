import { EXPENSE_CATEGORY_LABEL } from "@/features/expenses/labels";
import type { Bucket, IncomeGroup, Series, Step } from "@/modules/reports/contract";
import { formatDay, formatShortDate } from "@/shared/lib/format";

export const STEP_LABEL: Record<Step, string> = {
  day: "per hari",
  week: "per minggu",
  month: "per bulan",
};

export const incomeGroupLabel = ({ kind, name }: IncomeGroup) =>
  name ?? (kind === "package" ? "Paket prabayar" : "Satuan");

function bucketLabel({ from, to }: Bucket, { step, buckets }: Series) {
  if (step === "month") return formatShortDate(from).split(" ")[1] ?? "";
  // "Sen" within a week, "29" when a weekday would appear twice.
  if (step === "day")
    return buckets.length <= 7
      ? (formatDay(from).split(" ")[0] ?? "")
      : String(Number(from.slice(8)));
  return from === to
    ? `${Number(from.slice(8))}`
    : `${Number(from.slice(8))}-${Number(to.slice(8))}`;
}
/** Twelve months can contain the same name twice, so the labels are made different. */
export function barsOf(series: Series) {
  const seen = new Set<string>();
  return series.buckets.map((bucket) => {
    let label = bucketLabel(bucket, series);
    if (seen.has(label)) label = `${label} ${bucket.from.slice(2, 4)}`;
    seen.add(label);
    return { label, amount: bucket.amount };
  });
}

export { EXPENSE_CATEGORY_LABEL };
