"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { METHOD_LABEL } from "@/features/payments/labels";
import { PeriodLink } from "@/features/period/period-link";
import type { ExpenseCategory, Period } from "@/modules/expenses/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { cn } from "@/shared/lib/cn";
import type { Day } from "@/shared/lib/dates";
import { formatRupiah, formatShortDate } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { ShareList } from "@/shared/ui/bar-chart";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ReasonButton } from "@/shared/ui/reason-button";
import { ActionBar, Card } from "@/shared/ui/screen";
import { EXPENSE_CATEGORY_LABEL } from "./labels";

export function ExpenseList({ period, today }: { period: Period; today: Day }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const query = useQuery(trpc.expenses.list.queryOptions({ shop, ...period }));
  const [filter, setFilter] = useState<ExpenseCategory | "all">("all");
  const cancel = useMutation(
    trpc.expenses.void.mutationOptions({ onSettled: () => queryClient.invalidateQueries() }),
  );
  const picker = <PeriodLink screen="expenses" period={period} today={today} />;
  if (!query.data)
    return (
      <>
        {picker}
        <LoadState query={query} loading="Memuat pengeluaran..." />
      </>
    );
  const { total, byCategory, expenses } = query.data;
  // The category may be gone after a change of period.
  const active = byCategory.some((row) => row.category === filter) ? filter : "all";
  const shown = expenses.filter((row) => active === "all" || row.category === active);
  return (
    <>
      {picker}
      <StaleNotice query={query} />
      <Card className="flex flex-col gap-2.5">
        <div className="border-border border-b pb-2 last:border-0 last:pb-0">
          <h2 className="font-medium text-[13px] text-text-muted">Total pengeluaran</h2>
          <p className="font-bold text-[32px] tabular-nums leading-10">{formatRupiah(total)}</p>
        </div>
        {byCategory.length > 0 && (
          <ShareList
            total={total}
            rows={byCategory.map(({ category, amount }) => ({
              label: EXPENSE_CATEGORY_LABEL[category],
              amount,
            }))}
          />
        )}
      </Card>
      <FormError message={errorMessage(cancel.error)} />
      {expenses.length === 0 ? (
        <p className="text-[15px]">Belum ada pengeluaran dalam rentang ini.</p>
      ) : (
        <>
          <fieldset className="-mx-4 flex min-w-0 gap-2 overflow-x-auto px-4">
            <legend className="sr-only">Saring menurut jenis</legend>
            {(["all", ...byCategory.map((row) => row.category)] as const).map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={category === active}
                onClick={() => setFilter(category)}
                className={cn(
                  "min-h-12 shrink-0 cursor-pointer whitespace-nowrap rounded-md border px-3 font-semibold text-[15px]",
                  category === active
                    ? "border-primary bg-surface-blue text-primary-pressed"
                    : "border-border bg-surface",
                )}
              >
                {category === "all" ? "Semua" : EXPENSE_CATEGORY_LABEL[category]}
              </button>
            ))}
          </fieldset>
          <Card flush>
            {shown.map((row) => (
              <details key={row.id} className="border-border border-b last:border-b-0">
                <summary className="flex min-h-[58px] cursor-pointer list-none items-center justify-between gap-3 py-2 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0">
                    <span className="block break-words font-semibold text-[15px]">
                      {row.description}
                    </span>
                    <span className="block font-medium text-[13px] text-text-muted">
                      {formatShortDate(row.spentOn)}, {EXPENSE_CATEGORY_LABEL[row.category]},{" "}
                      {METHOD_LABEL[row.method].toLowerCase()}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-[15px] tabular-nums">
                    {formatRupiah(row.amount)}
                  </span>
                </summary>
                <div className="flex flex-col gap-2 pb-3">
                  <p className="font-medium text-[13px] text-text-muted">
                    Dicatat oleh {row.recordedBy}.
                    {row.category === "supplies" && " Bila dibatalkan, stoknya ikut dikurangi."}
                  </p>
                  <ReasonButton
                    danger
                    question="Pengeluaran ini tidak dihitung lagi di laporan."
                    confirm="Batalkan"
                    disabled={cancel.isPending}
                    onConfirm={(reason) => cancel.mutate({ shop, id: row.id, reason })}
                  >
                    Batalkan pengeluaran
                  </ReasonButton>
                </div>
              </details>
            ))}
          </Card>
        </>
      )}
      <ActionBar>
        <ButtonLink href={path("/expenses/new")}>Catat pengeluaran</ButtonLink>
      </ActionBar>
    </>
  );
}
