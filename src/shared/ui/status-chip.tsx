import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const TONES = {
  received: "bg-status-received text-status-received-text",
  processing: "bg-status-processing text-status-processing-text",
  ready: "bg-highlight text-status-ready-text",
  completed: "bg-status-completed text-status-completed-text",
  alert: "bg-status-alert text-status-alert-text",
};

export function StatusChip({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <span
      className={cn(
        "shrink-0 whitespace-nowrap rounded-sm px-2 py-0.5 font-semibold text-[13px] leading-[18px]",
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}
