"use client";
import { type ReactNode, useId } from "react";
import { cn } from "@/shared/lib/cn";

/** Full-width cards to choose one from, when each needs a line of explanation. */
export function RadioCards({
  label,
  options,
  value,
  onChange,
  hideLabel = false,
}: {
  label: string;
  options: { value: string; title: string; detail: string; trailing?: ReactNode }[];
  value: string | null;
  onChange: (value: string) => void;
  hideLabel?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? "sr-only" : "mb-1.5 font-semibold text-[15px]"}>
        {label}
      </legend>
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "relative flex min-h-16 cursor-pointer items-center justify-between gap-3 rounded-lg border px-3.5 py-2 has-focus-visible:outline-3 has-focus-visible:outline-primary",
              option.value === value
                ? "border-primary bg-surface-blue"
                : "border-border bg-surface",
            )}
          >
            <input
              type="radio"
              name={name}
              className="absolute inset-0 cursor-pointer opacity-0"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span
              aria-hidden
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border",
                option.value === value ? "border-2 border-primary" : "border-border-control",
              )}
            >
              {option.value === value && <span className="size-3 rounded-full bg-primary" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-[15px]">{option.title}</span>
              <span className="block font-medium text-[13px] text-text-muted">{option.detail}</span>
            </span>
            {option.trailing && (
              <span className="shrink-0 font-semibold text-[15px] tabular-nums">
                {option.trailing}
              </span>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
