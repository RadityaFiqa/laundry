"use client";
import { TicketPercent } from "lucide-react";
import { useState } from "react";
import type { BenefitInput, BenefitOption } from "@/modules/promotions/contract";
import { cn } from "@/shared/lib/cn";
import { formatRupiah } from "@/shared/lib/format";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/screen";

/** One order uses one of these. Choosing another replaces the first. */
export function BenefitPicker({
  options,
  value,
  onChange,
}: {
  options: BenefitOption[];
  value: BenefitInput | null;
  onChange: (value: BenefitInput | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((option) => option.kind === value?.kind && option.id === value.id);

  if (value && !open)
    return (
      <Card className="flex items-center gap-3 border-primary bg-surface-blue">
        <TicketPercent aria-hidden size={20} className="shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[15px]">{chosen?.label ?? "Diskon dipakai"}</p>
          <p className="font-medium text-[13px] text-text-muted">{chosen?.detail}</p>
        </div>
        <button
          type="button"
          className="min-h-12 cursor-pointer px-2 font-semibold text-[15px] text-primary-pressed"
          onClick={() => onChange(null)}
        >
          Lepas
        </button>
      </Card>
    );
  if (!open)
    return (
      <Button size="md" variant="secondary" onClick={() => setOpen(true)}>
        <TicketPercent aria-hidden size={20} />
        Pakai diskon atau paket
      </Button>
    );
  return (
    <Card className="flex flex-col gap-1">
      <p className="font-medium text-[13px] text-text-muted">Satu nota memakai satu diskon.</p>
      {options.length === 0 && (
        <p className="py-2 text-[15px]">Tidak ada diskon atau paket untuk pelanggan ini.</p>
      )}
      <ul>
        {options.map((option) => (
          <li
            key={`${option.kind}-${option.id}`}
            className="border-border border-b last:border-b-0"
          >
            <button
              type="button"
              disabled={option.blocked !== null}
              className={cn(
                "flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left",
                option.blocked ? "text-text-muted" : "cursor-pointer",
              )}
              onClick={() => {
                onChange({ kind: option.kind, id: option.id });
                setOpen(false);
              }}
            >
              <span className="min-w-0">
                <span className="block font-semibold text-[15px]">{option.label}</span>
                <span className="block font-medium text-[13px] text-text-muted">
                  {option.blocked ?? option.detail}
                </span>
              </span>
              {option.blocked === null && (
                <span className="shrink-0 font-semibold text-[15px] tabular-nums">
                  -{formatRupiah(option.amount)}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <Button size="md" variant="outline" onClick={() => setOpen(false)}>
        Tutup
      </Button>
    </Card>
  );
}
