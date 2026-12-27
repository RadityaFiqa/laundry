import type { PromotionState } from "@/modules/promotions/contract";

export const STATE_LABEL: Record<PromotionState, string> = {
  running: "Berjalan",
  scheduled: "Terjadwal",
  ended: "Berakhir",
  off: "Nonaktif",
};
