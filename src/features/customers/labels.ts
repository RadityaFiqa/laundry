import type { PackagePurchase } from "@/modules/promotions/contract";

export const PURCHASE_STATE_LABEL: Record<PackagePurchase["state"], string> = {
  active: "Aktif",
  empty: "Habis",
  expired: "Kedaluwarsa",
};

export const awayText = (daysAway: number | null) =>
  daysAway === null
    ? "Belum pernah mencuci"
    : daysAway === 0
      ? "Terakhir mencuci hari ini"
      : `Terakhir mencuci ${daysAway} hari lalu`;
