"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { type OpeningHours, openingHoursSchema } from "@/modules/shops/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatClock, parseClock } from "@/shared/lib/clock";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ActionBar, ScreenHeader } from "@/shared/ui/screen";
import { DAYS } from "./labels";

type Row = { weekday: number; open: boolean; opensAt: string; closesAt: string };

const toRows = (hours: OpeningHours): Row[] =>
  DAYS.map((_, index) => {
    const weekday = index + 1;
    const day = hours.find((row) => row.weekday === weekday);
    return {
      weekday,
      open: day !== undefined,
      opensAt: day?.opensAt ?? "08:00",
      closesAt: day?.closesAt ?? "20:00",
    };
  });

/** Typed as "8", "8.30", or "0830", and shown as "08.30" once finished. */
function ClockInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (time: string) => void;
}) {
  const [typing, setTyping] = useState<string>();
  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      required
      maxLength={5}
      placeholder="08.00"
      aria-label={label}
      value={typing ?? formatClock(value)}
      onChange={(event) => {
        setTyping(event.target.value);
        // Something unfinished is kept as typed, so saving explains it instead of changing it.
        onChange(parseClock(event.target.value) ?? event.target.value);
      }}
      onBlur={() => setTyping(undefined)}
      className="h-12 w-[68px] min-w-0 rounded-md border border-border-control bg-surface text-center font-semibold text-[15px] tabular-nums placeholder:text-text-muted"
    />
  );
}

function Form({ hours, name }: { hours: OpeningHours; name: string }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [rows, setRows] = useState(() => toRows(hours));
  const [problem, setProblem] = useState<string>();
  const save = useMutation(
    trpc.shops.setHours.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.shops.pathKey() }),
    }),
  );
  const change = (weekday: number, values: Partial<Row>) => {
    save.reset();
    setRows(rows.map((row) => (row.weekday === weekday ? { ...row, ...values } : row)));
  };
  const first = rows.find((row) => row.open);
  return (
    <form
      className="flex flex-1 flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const parsed = openingHoursSchema.safeParse(
          rows
            .filter((row) => row.open)
            .map(({ weekday, opensAt, closesAt }) => ({ weekday, opensAt, closesAt })),
        );
        setProblem(parsed.error?.issues[0]?.message);
        if (parsed.data) save.mutate({ shop, hours: parsed.data });
      }}
    >
      <ScreenHeader title="Jam buka" back={path("/settings")}>
        <button
          type="button"
          disabled={!first}
          className="min-h-12 cursor-pointer font-semibold text-[15px] text-primary-pressed disabled:text-text-muted"
          onClick={() => {
            save.reset();
            if (first)
              setRows(
                rows.map((row) =>
                  row.open ? { ...row, opensAt: first.opensAt, closesAt: first.closesAt } : row,
                ),
              );
          }}
        >
          Samakan semua
        </button>
      </ScreenHeader>
      <p className="font-medium text-[13px] text-text-muted">{name}</p>
      <ul className="rounded-lg border border-border bg-surface px-3">
        {rows.map((row) => {
          const day = DAYS[row.weekday - 1];
          return (
            <li
              key={row.weekday}
              className="flex min-h-16 items-center justify-between gap-1.5 border-border border-b py-1.5 last:border-b-0"
            >
              <label className="flex min-h-12 cursor-pointer items-center gap-2.5 font-semibold text-[15px]">
                <input
                  type="checkbox"
                  checked={row.open}
                  onChange={(event) => change(row.weekday, { open: event.target.checked })}
                  className="size-6 accent-primary"
                />
                {day}
              </label>
              {row.open ? (
                <span className="flex items-center gap-1">
                  <ClockInput
                    label={`${day}, buka`}
                    value={row.opensAt}
                    onChange={(opensAt) => change(row.weekday, { opensAt })}
                  />
                  <span aria-hidden className="px-1 font-medium text-[13px] text-text-muted">
                    sampai
                  </span>
                  <ClockInput
                    label={`${day}, tutup`}
                    value={row.closesAt}
                    onChange={(closesAt) => change(row.weekday, { closesAt })}
                  />
                </span>
              ) : (
                <span className="font-medium text-[13px] text-text-muted">Tutup</span>
              )}
            </li>
          );
        })}
      </ul>
      <Notice>
        Tanggal siap di nota baru melompati hari tutup. Nota yang sudah dibuat tidak berubah.
      </Notice>
      <FormError message={problem ?? errorMessage(save.error)} />
      <ActionBar>
        <p role="status" className="text-center text-[15px] empty:hidden">
          {save.isSuccess && "Jam buka tersimpan."}
        </p>
        <Button type="submit" disabled={save.isPending}>
          Simpan jam buka
        </Button>
      </ActionBar>
    </form>
  );
}

export function OpeningHoursForm({ name }: { name: string }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const hours = useQuery(trpc.shops.hours.queryOptions({ shop }));
  if (hours.data) return <Form hours={hours.data} name={name} />;
  return (
    <>
      <ScreenHeader title="Jam buka" back={path("/settings")} />
      <LoadState query={hours} loading="Memuat jam buka..." />
    </>
  );
}
