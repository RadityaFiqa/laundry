import type { OrderCard } from "@/modules/orders/contract";
import { StatusChip } from "@/shared/ui/status-chip";
import { STATUS_LABEL } from "./labels";

export const isLate = (order: Pick<OrderCard, "status" | "dueAt" | "cancelled">, now: number) =>
  !order.cancelled &&
  order.status !== "ready" &&
  order.status !== "completed" &&
  new Date(order.dueAt).getTime() < now;

function lateText(dueAt: string, now: number) {
  const minutes = Math.floor((now - new Date(dueAt).getTime()) / 60_000);
  if (minutes < 60) return `Terlambat ${Math.max(1, minutes)} menit`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `Terlambat ${hours} jam` : `Terlambat ${Math.floor(hours / 24)} hari`;
}

export function LateChip({ order, now }: { order: OrderCard; now: number }) {
  return isLate(order, now) ? (
    <StatusChip tone="alert">{lateText(order.dueAt, now)}</StatusChip>
  ) : null;
}

export function StageChip({ order }: { order: OrderCard }) {
  if (order.cancelled) return <StatusChip tone="received">Dibatalkan</StatusChip>;
  const { status } = order;
  const tone =
    status === "received" || status === "ready" || status === "completed" ? status : "processing";
  return <StatusChip tone={tone}>{STATUS_LABEL[status]}</StatusChip>;
}

export function PaymentChip({ order }: { order: Pick<OrderCard, "balanceDue" | "paid"> }) {
  if (order.balanceDue <= 0) return <StatusChip tone="completed">Lunas</StatusChip>;
  return <StatusChip tone="received">{order.paid > 0 ? "DP" : "Belum bayar"}</StatusChip>;
}
