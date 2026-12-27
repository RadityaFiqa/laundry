import { AppError } from "@/shared/lib/app-error";
import { type Day, daysBetween } from "@/shared/lib/dates";

/** Days since the last visit when that is longer than `limit`, otherwise null. */
export function awayDays(lastVisitOn: Day | null, today: Day, limit: number) {
  if (!lastVisitOn) return null;
  const days = daysBetween(lastVisitOn, today);
  return days > limit ? days : null;
}

/** Someone the shop still owes something, or who still owes the shop, cannot be forgotten yet. */
export function assertCanErase(state: {
  hasOpenOrder: boolean;
  balanceDue: number;
  packageKilos: number;
}) {
  const reason = state.hasOpenOrder
    ? "Cuciannya masih di toko."
    : state.balanceDue > 0
      ? "Tagihannya belum lunas."
      : state.packageKilos > 0
        ? "Paketnya masih aktif."
        : null;
  if (reason) throw new AppError("RULE_VIOLATION", `Data belum bisa dihapus. ${reason}`);
}
