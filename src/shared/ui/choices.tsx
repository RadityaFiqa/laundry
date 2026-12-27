"use client";
import { type ReactNode, useId } from "react";
import { cn } from "@/shared/lib/cn";

/** Tiles to choose one from, when there are too many for a segmented control. */
export function ChoiceTiles<T extends string>({
  label,
  options,
  value,
  onChange,
  columns = 3,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  columns?: 2 | 3;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 font-semibold text-[15px]">{label}</legend>
      <div className={cn("grid gap-2", columns === 2 ? "grid-cols-2" : "grid-cols-3")}>
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "relative grid min-h-12 cursor-pointer place-items-center rounded-md border px-1 text-center font-semibold text-[15px] has-focus-visible:outline-3 has-focus-visible:outline-primary",
              option.value === value
                ? "border-primary bg-surface-blue text-primary-pressed"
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
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ToggleCard({
  title,
  detail,
  checked,
  onChange,
}: {
  title: string;
  detail: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5">
      <span>
        <span className="block font-semibold text-[15px]">{title}</span>
        <span className="block font-medium text-[13px] text-text-muted">{detail}</span>
      </span>
      <input
        type="checkbox"
        className="size-7 shrink-0 accent-primary"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold text-[15px]">
        {label}
      </label>
      <select
        id={id}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-12 w-full rounded-md border border-border-control bg-surface px-3 font-normal text-base"
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
