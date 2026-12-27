"use client";
import type { OrderCard as Order, OrderStatus } from "@/modules/orders/contract";
import { errorMessage } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { formatDateTime, formatRupiah } from "@/shared/lib/format";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { StatusChip } from "@/shared/ui/status-chip";
import { STATUS_LABEL } from "./labels";
import { useChangeOrderStatus } from "./mutations";

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  received: "washing",
  washing: "drying",
  drying: "ironing",
  ironing: "packing",
  packing: "ready",
};

export function OrderCard({
  shop,
  order,
  timeZone,
  now,
}: {
  shop: string;
  order: Order;
  timeZone: string;
  now: number;
}) {
  const change = useChangeOrderStatus(shop);
  const next = order.holdReason ? undefined : NEXT[order.status];
  const ready = order.status === "ready";
  const late = !ready && new Date(order.dueAt).getTime() < now;
  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-3.5",
        ready ? "border-highlight bg-highlight" : "border-border bg-surface",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-base">{order.number}</h2>
          <p>{order.customerName}</p>
        </div>
        <p className={cn("text-[13px]", ready ? "font-bold text-base" : "text-text-muted")}>
          {ready ? `Rak ${order.shelf}` : formatDateTime(order.dueAt, timeZone)}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {late && <StatusChip tone="alert">Terlambat</StatusChip>}
        {order.holdReason && <StatusChip tone="alert">Ditahan: {order.holdReason}</StatusChip>}
        {!ready && (
          <StatusChip tone={order.status === "received" ? "received" : "processing"}>
            {STATUS_LABEL[order.status]}
          </StatusChip>
        )}
        <StatusChip tone={order.balanceDue > 0 ? "received" : "completed"}>
          {order.balanceDue > 0 ? `Sisa ${formatRupiah(order.balanceDue)}` : "Lunas"}
        </StatusChip>
      </div>
      <FormError message={errorMessage(change.error)} />
      {next && (
        <form
          className="flex gap-2"
          onSubmit={onSubmit((form) =>
            change.mutate({
              shop,
              id: order.id,
              from: order.status,
              to: next,
              shelf: next === "ready" ? String(form.get("shelf")) : undefined,
            }),
          )}
        >
          {next === "ready" && (
            <input
              name="shelf"
              aria-label="Rak"
              placeholder="Rak"
              required
              maxLength={10}
              className="h-12 w-24 rounded-md border border-border-control px-3.5"
            />
          )}
          <Button
            type="submit"
            size="md"
            variant="secondary"
            className="flex-1"
            disabled={change.isPending}
          >
            {next === "ready" ? "Tandai siap" : `Lanjut ke ${STATUS_LABEL[next]}`}
          </Button>
        </form>
      )}
    </li>
  );
}
