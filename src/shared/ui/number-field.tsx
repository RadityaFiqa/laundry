"use client";
import type { LucideIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import { formatNumber } from "@/shared/lib/format";
import { Field } from "./field";

const show = (value: number | null) => (value === null ? "" : formatNumber(value));

/** Typed the Indonesian way: dots between thousands, a comma for decimals. */
export function NumberField({
  value,
  onChange,
  suffix,
  prefix,
  decimals = 0,
  ...props
}: {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  icon?: LucideIcon;
  help?: string;
  placeholder?: string;
  required?: boolean;
  prefix?: string;
  suffix?: ReactNode;
  decimals?: number;
}) {
  // Keeps "3," on screen while the decimal is still being typed.
  const [text, setText] = useState(show(value));
  const [last, setLast] = useState(value);
  if (last !== value) {
    setLast(value);
    setText(show(value));
  }
  return (
    <Field
      {...props}
      inputMode={decimals > 0 ? "decimal" : "numeric"}
      autoComplete="off"
      value={text && prefix ? `${prefix}${text}` : text}
      trailing={
        suffix && <span className="shrink-0 font-medium text-[15px] text-text-muted">{suffix}</span>
      }
      onChange={(event) => {
        const clean = event.target.value.replace(/[^\d,]/g, "");
        const [whole = "", fraction] = clean.split(",");
        const digits = whole.replace(/^0+(?=\d)/, "").slice(0, 9);
        const hasComma = decimals > 0 && fraction !== undefined;
        const tail = hasComma ? `,${fraction.slice(0, decimals)}` : "";
        const next =
          digits === "" && !hasComma ? null : Number(`${digits || 0}${tail.replace(",", ".")}`);
        setText(digits === "" ? tail && `0${tail}` : formatNumber(Number(digits)) + tail);
        setLast(next);
        onChange(next);
      }}
    />
  );
}
