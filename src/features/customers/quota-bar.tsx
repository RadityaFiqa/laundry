import { cn } from "@/shared/lib/cn";
import { formatQuantity } from "@/shared/lib/format";

/** How much of a package is left. The numbers beside it say the same. */
export function QuotaBar({
  remaining,
  quantity,
  low = false,
}: {
  remaining: number;
  quantity: number;
  low?: boolean;
}) {
  return (
    <div aria-hidden className="h-2 overflow-hidden rounded-sm bg-status-received">
      <div
        className={cn("h-full rounded-sm", low ? "bg-status-alert" : "bg-primary")}
        style={{ width: `${Math.max(0, Math.min(100, (remaining / quantity) * 100))}%` }}
      />
    </div>
  );
}

export function Quota({ remaining, quantity }: { remaining: number; quantity: number }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between gap-3 font-medium text-[13px] text-text-muted">
        <span>Sisa kuota</span>
        <span>dari {formatQuantity(quantity, "kg")}</span>
      </div>
      <p className="font-bold text-[34px] tabular-nums leading-10">
        {formatQuantity(remaining, "kg")}
      </p>
      <QuotaBar remaining={remaining} quantity={quantity} />
    </div>
  );
}
