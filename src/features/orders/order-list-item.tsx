import type { OrderCard } from "@/modules/orders/contract";
import { cn } from "@/shared/lib/cn";
import { dayOf } from "@/shared/lib/dates";
import { formatRelative, formatTime } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Link } from "@/shared/ui/link";
import { StatusChip } from "@/shared/ui/status-chip";
import { LateChip, PaymentChip, StageChip } from "./order-chips";

function readyText(since: string, timeZone: string, now: number) {
  const today = dayOf(new Date(since), timeZone) === dayOf(new Date(now), timeZone);
  return today
    ? `Siap sejak ${formatTime(since, timeZone)}`
    : `Siap sejak ${formatRelative(since, timeZone, now)}`;
}

export function OrderListItem({
  order,
  timeZone,
  now,
}: {
  order: OrderCard;
  timeZone: string;
  now: number;
}) {
  const { path } = useShop();
  const ready = order.status === "ready" && !order.cancelled;
  return (
    <li>
      <Link
        href={path(`/orders/${order.id}`)}
        className={cn(
          "flex flex-col gap-1 rounded-lg border px-3.5 py-3",
          ready ? "border-highlight bg-highlight" : "border-border bg-surface",
        )}
      >
        <span className="flex items-center justify-between gap-3">
          <span className="font-semibold text-base tabular-nums">{order.number}</span>
          <span
            className={
              ready ? "font-semibold text-[15px]" : "font-medium text-[13px] text-text-muted"
            }
          >
            {ready ? `Rak ${order.shelf}` : formatRelative(order.dueAt, timeZone, now)}
          </span>
        </span>
        <span className="font-semibold text-[15px]">
          {order.customerName}
          <span className={cn("font-medium text-[13px]", !ready && "text-text-muted")}>
            , {order.quantityText}
          </span>
        </span>
        <span className="mt-0.5 flex flex-wrap gap-2">
          {ready ? (
            <span className="rounded-sm bg-surface px-2 py-0.5 font-semibold text-[13px] leading-[18px]">
              {order.readySince ? readyText(order.readySince, timeZone, now) : "Siap"}
            </span>
          ) : (
            <>
              <LateChip order={order} now={now} />
              {!order.holdReason && <StageChip order={order} />}
            </>
          )}
          {order.holdReason && <StatusChip tone="alert">Ditahan</StatusChip>}
          {!order.cancelled && <PaymentChip order={order} />}
        </span>
      </Link>
    </li>
  );
}
