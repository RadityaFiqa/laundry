import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const SIZES = {
  normal: "font-semibold text-[15px]",
  strong: "font-bold text-lg",
  large: "font-bold text-[34px] leading-10",
};

/** A label with an amount in a column that lines up. */
export function AmountRow({
  label,
  detail,
  children,
  size = "normal",
  muted = false,
}: {
  label: ReactNode;
  detail?: ReactNode;
  children: ReactNode;
  size?: keyof typeof SIZES;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className={cn("text-[15px]", muted ? "text-text-muted" : "font-semibold")}>{label}</p>
        {detail && <p className="font-medium text-[13px] text-text-muted">{detail}</p>}
      </div>
      <p className={cn("shrink-0 tabular-nums", SIZES[size])}>{children}</p>
    </div>
  );
}
