import type { OrderStatus } from "@/modules/orders/contract";

/** What the customer reads. Every status has its own sentence and its own panda. */
export const HEADLINE: Record<OrderStatus, string> = {
  received: "Cucian Anda sudah kami terima",
  washing: "Cucian Anda sedang dicuci",
  drying: "Cucian Anda sedang dikeringkan",
  ironing: "Cucian Anda sedang disetrika",
  packing: "Cucian Anda sedang dikemas",
  ready: "Cucian Anda siap diambil",
  completed: "Cucian Anda sudah selesai",
};
export const POSE = {
  received: "waving",
  washing: "washing",
  drying: "carrying",
  ironing: "ironing",
  packing: "proud",
  ready: "excited",
  completed: "happy",
} as const satisfies Record<OrderStatus, string>;
export const NOW: Partial<Record<OrderStatus, string>> = {
  washing: "Sedang dicuci",
  drying: "Sedang dikeringkan",
  ironing: "Sedang disetrika",
  packing: "Sedang dikemas",
};
