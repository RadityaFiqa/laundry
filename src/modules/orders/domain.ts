import { AppError } from "@/shared/lib/app-error";
import { addDays, type Day, dayOf, instantAt } from "@/shared/lib/dates";
import { formatQuantity, type Unit } from "@/shared/lib/format";
import { type ChangeStatusInput, type OrderStatus, READY_TIME } from "./contract";

/** Pure rules: no database, no framework. */
const FLOW: readonly OrderStatus[] = [
  "received",
  "washing",
  "drying",
  "ironing",
  "packing",
  "ready",
  "completed",
];

type Movable = { status: OrderStatus; holdReason: string | null; cancelledAt: Date | null };

export function assertNotCancelled(order: Pick<Movable, "cancelledAt">) {
  if (order.cancelledAt) throw new AppError("RULE_VIOLATION", "Nota ini sudah dibatalkan.");
}

export function assertCanMove(order: Movable, input: ChangeStatusInput) {
  assertNotCancelled(order);
  if (order.status !== input.from)
    throw new AppError("CONFLICT", "Status sudah diubah orang lain. Data terbaru dimuat.");
  if (order.holdReason) throw new AppError("RULE_VIOLATION", "Pesanan ini sedang ditahan.");
  if (input.to === "completed")
    throw new AppError("RULE_VIOLATION", "Selesaikan pesanan lewat serah terima.");
  // Steps may be skipped (wash and dry only), but never reversed.
  if (FLOW.indexOf(input.to) <= FLOW.indexOf(order.status))
    throw new AppError("RULE_VIOLATION", "Status tidak bisa mundur.");
  if (input.to === "ready" && !input.shelf) throw new AppError("RULE_VIOLATION", "Isi rak dulu.");
}

export function assertCanHandOver(order: Movable) {
  assertNotCancelled(order);
  if (order.holdReason) throw new AppError("RULE_VIOLATION", "Pesanan ini sedang ditahan.");
  if (order.status === "completed")
    throw new AppError("CONFLICT", "Cucian ini sudah diserahkan sebelumnya.");
  if (order.status !== "ready")
    throw new AppError("RULE_VIOLATION", "Cucian ini belum ditandai siap.");
}

/** Follows the slowest service, and never promises a time that has already passed. */
export function suggestDueOn(now: Date, longestDays: number, timeZone: string): Day {
  const day = addDays(dayOf(now, timeZone), longestDays);
  return instantAt(day, READY_TIME, timeZone) > now ? day : addDays(day, 1);
}

export function dueInstant(day: Day, now: Date, timeZone: string) {
  const due = instantAt(day, READY_TIME, timeZone);
  if (due <= now) throw new AppError("RULE_VIOLATION", "Tanggal siap sudah lewat. Pilih lagi.");
  return due;
}

/** "3 kg, 2 potong" */
export function summarizeQuantity(items: { unit: Unit; quantity: number }[]) {
  const units: Unit[] = ["kg", "piece", "pair", "package"];
  return units
    .map((unit) => ({
      unit,
      quantity:
        Math.round(
          items.filter((item) => item.unit === unit).reduce((sum, i) => sum + i.quantity, 0) * 10,
        ) / 10,
    }))
    .filter((sum) => sum.quantity > 0)
    .map((sum) => formatQuantity(sum.quantity, sum.unit))
    .join(", ");
}

export type TrackingStage = "received" | "processing" | "ready" | "completed";

/** Customers see four stages, the shop works with seven. */
export function toTrackingStage(status: OrderStatus): TrackingStage {
  if (status === "received" || status === "ready" || status === "completed") return status;
  return "processing";
}
