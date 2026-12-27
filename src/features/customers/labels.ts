import type { RecentOrder } from "@/modules/customers/contract";
import type { PackagePurchase } from "@/modules/promotions/contract";
import { type Day, daysBetween } from "@/shared/lib/dates";
import { formatNumber, formatQuantity, formatShortDate } from "@/shared/lib/format";

export const PURCHASE_STATE_LABEL: Record<PackagePurchase["state"], string> = {
  active: "Aktif",
  empty: "Habis",
  expired: "Kedaluwarsa",
};

/** 11 nota, terakhir 22 Des */
export function visitText(
  { orderCount, lastVisitOn }: { orderCount: number; lastVisitOn: Day | null },
  today: Day,
) {
  if (!lastVisitOn) return "Belum ada nota";
  const days = daysBetween(lastVisitOn, today);
  const last =
    days === 0 ? "hari ini" : days === 1 ? "kemarin" : `terakhir ${formatShortDate(lastVisitOn)}`;
  return `${orderCount} nota, ${last}`;
}

/** 3,1 kg dari paket, 1 selimut */
export function contentsText({ items, packageKilos }: Pick<RecentOrder, "items" | "packageKilos">) {
  let covered = packageKilos;
  const rest = items.flatMap(({ name, unit, quantity }) => {
    if (unit !== "kg") return [`${formatNumber(quantity)} ${name.toLowerCase()}`];
    const byPackage = Math.min(covered, quantity);
    covered -= byPackage;
    const paid = Math.round((quantity - byPackage) * 10) / 10;
    return paid > 0 ? [`${formatQuantity(paid, "kg")} ${name.toLowerCase()}`] : [];
  });
  return [packageKilos > 0 && `${formatQuantity(packageKilos, "kg")} dari paket`, ...rest]
    .filter(Boolean)
    .join(", ");
}
