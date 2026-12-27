"use client";
import { Delete } from "lucide-react";

const KEY =
  "grid min-h-14 cursor-pointer place-items-center rounded-md border border-border bg-surface font-semibold text-xl active:bg-surface-blue";

/** Large number keys for wet hands. `extra` is the bottom left key: a comma, or three zeros. */
export function Keypad({
  value,
  onChange,
  extra,
  maxLength = 9,
}: {
  value: string;
  onChange: (value: string) => void;
  extra: "," | "000" | null;
  maxLength?: number;
}) {
  const press = (key: string) => {
    if (key === "," && (value.includes(",") || value === "")) return;
    // One digit after the comma is all the scale shows.
    if (/,\d$/.test(value)) return;
    const next = (value + key).replace(/^0+(?=\d)/, "");
    if (next.length <= maxLength) onChange(next);
  };
  return (
    <div className="grid grid-cols-3 gap-2">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((key) => (
        <button key={key} type="button" className={KEY} onClick={() => press(key)}>
          {key}
        </button>
      ))}
      {extra ? (
        <button
          type="button"
          className={KEY}
          aria-label={extra === "," ? "Koma" : "Tiga nol"}
          onClick={() => press(extra)}
        >
          {extra}
        </button>
      ) : (
        <span />
      )}
      <button type="button" className={KEY} onClick={() => press("0")}>
        0
      </button>
      <button
        type="button"
        className={KEY}
        aria-label="Hapus angka"
        onClick={() => onChange(value.slice(0, -1))}
      >
        <Delete aria-hidden size={24} />
      </button>
    </div>
  );
}
