import { Check } from "lucide-react";
import { cn } from "@/shared/lib/cn";

export type Step = { label: string; state: "done" | "current" | "todo"; detail: string | null };

const STATE_TEXT = { done: "sudah", current: "sekarang", todo: "belum" };

export function Timeline({ steps }: { steps: Step[] }) {
  return (
    <ol>
      {steps.map((step, index) => (
        <li
          key={step.label}
          aria-current={step.state === "current" ? "step" : undefined}
          className="relative flex min-h-[46px] gap-3 last:min-h-6"
        >
          {index < steps.length - 1 && (
            <span
              aria-hidden
              className={cn(
                "absolute top-6 bottom-0 left-[11px] w-0.5",
                step.state === "done" ? "bg-primary" : "bg-border",
              )}
            />
          )}
          <span
            aria-hidden
            className={cn(
              "grid size-6 shrink-0 place-items-center rounded-full",
              step.state === "done" && "bg-primary text-on-primary",
              step.state === "current" && "border-2 border-primary bg-surface",
              step.state === "todo" && "border-2 border-border-control bg-surface",
            )}
          >
            {step.state === "done" && <Check size={14} />}
            {step.state === "current" && <span className="size-2 rounded-full bg-primary" />}
          </span>
          <span
            className={cn(
              "flex-1 font-semibold text-[15px] leading-6",
              step.state === "todo" && "text-text-muted",
            )}
          >
            {step.label}
            <span className="sr-only">, {STATE_TEXT[step.state]}</span>
          </span>
          {step.detail && (
            <span className="text-right font-medium text-[13px] text-text-muted leading-6">
              {step.detail}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}
