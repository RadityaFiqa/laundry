import type { ReactNode } from "react";
import { Screen } from "@/shared/ui/screen";

export function TrackingFrame({
  shopName,
  number,
  children,
}: {
  shopName: string;
  number: string;
  children: ReactNode;
}) {
  return (
    <Screen>
      <header className="flex items-center justify-between gap-3">
        <p className="font-semibold text-[15px]">{shopName}</p>
        <p className="font-medium text-[13px] text-text-muted">Nota {number}</p>
      </header>
      {children}
    </Screen>
  );
}
