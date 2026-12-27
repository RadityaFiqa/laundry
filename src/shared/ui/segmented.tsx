"use client";
import { useId } from "react";
import { cn } from "@/shared/lib/cn";

/** A few choices side by side. Radio inputs underneath, so arrow keys and screen readers work. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  showLabel = false,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  showLabel?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="flex min-w-0 flex-col">
      <legend className={showLabel ? "mb-1.5 font-semibold text-[15px]" : "sr-only"}>
        {label}
      </legend>
      <div className="flex gap-1 overflow-x-auto rounded-md bg-status-received p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "relative flex min-h-12 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-sm px-2.5 text-center font-semibold text-[15px] has-focus-visible:outline-3 has-focus-visible:outline-primary",
              option.value === value ? "bg-surface text-primary-pressed" : "text-text-muted",
            )}
          >
            <input
              type="radio"
              name={name}
              className="absolute inset-0 cursor-pointer opacity-0"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
