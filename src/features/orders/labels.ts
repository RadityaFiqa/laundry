import type { OrderStatus } from "@/modules/orders/contract";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "Diterima",
  washing: "Dicuci",
  drying: "Dikeringkan",
  ironing: "Disetrika",
  packing: "Dikemas",
  ready: "Siap",
  completed: "Selesai",
};

/** The stages in the shop, in order. */
export const STAGES: readonly OrderStatus[] = [
  "received",
  "washing",
  "drying",
  "ironing",
  "packing",
  "ready",
];

export const nextStage = (status: OrderStatus) => STAGES[STAGES.indexOf(status) + 1];
/** Stages that can be jumped to. "Ready" needs a shelf, so it has its own screen. */
export const laterStages = (status: OrderStatus) =>
  STAGES.slice(STAGES.indexOf(status) + 2).filter((stage) => stage !== "ready");
