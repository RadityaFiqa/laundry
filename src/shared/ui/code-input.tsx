"use client";
import { useState } from "react";
import { cn } from "@/shared/lib/cn";

const LENGTH = 6;

/** One real input under six boxes, so pasting, autofill, and screen readers work as usual. */
export function CodeInput({
  name = "code",
  label = "Enam angka",
}: {
  name?: string;
  label?: string;
}) {
  const [value, setValue] = useState("");
  return (
    <div className="group relative">
      <input
        name={name}
        aria-label={label}
        value={value}
        onChange={(event) => setValue(event.target.value.replace(/\D/g, "").slice(0, LENGTH))}
        inputMode="numeric"
        autoComplete="one-time-code"
        required
        className="absolute inset-0 z-10 w-full cursor-text opacity-0"
      />
      <div aria-hidden className="grid grid-cols-6 gap-2">
        {Array.from({ length: LENGTH }, (_, index) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: the boxes are fixed positions
            key={index}
            className={cn(
              "grid h-14 place-items-center rounded-md border border-border-control bg-surface font-semibold text-2xl",
              index === Math.min(value.length, LENGTH - 1) &&
                "group-focus-within:border-primary group-focus-within:ring-1 group-focus-within:ring-primary",
            )}
          >
            {value[index]}
          </span>
        ))}
      </div>
    </div>
  );
}
