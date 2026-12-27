"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { type OpeningHours, openingHoursSchema } from "@/modules/shops/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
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

const TIME =
  "h-12 w-[104px] min-w-0 rounded-md border border-border-control bg-surface px-1.5 text-center font-semibold text-[15px]";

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
                  <input
                    type="time"
                    required
                    aria-label={`${day}, buka`}
                    value={row.opensAt}
                    onChange={(event) => change(row.weekday, { opensAt: event.target.value })}
                    className={TIME}
                  />
                  <span aria-hidden className="text-text-muted">
                    -
                  </span>
                  <input
                    type="time"
                    required
                    aria-label={`${day}, tutup`}
                    value={row.closesAt}
                    onChange={(event) => change(row.weekday, { closesAt: event.target.value })}
                    className={TIME}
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
