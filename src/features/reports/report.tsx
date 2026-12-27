"use client";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { PeriodLink } from "@/features/period/period-link";
import type { Period } from "@/modules/expenses/contract";
import { useTRPC } from "@/shared/api/trpc";
import type { Day } from "@/shared/lib/dates";
import { formatRupiah } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { BarChart, chartUnit, ShareList } from "@/shared/ui/bar-chart";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { ActionBar, Card } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { barsOf, EXPENSE_CATEGORY_LABEL, incomeGroupLabel, STEP_LABEL } from "./labels";

export function Report({ period, today }: { period: Period; today: Day }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const query = useQuery(trpc.reports.report.queryOptions({ shop, ...period }));
  const [side, setSide] = useState<"income" | "expense">("income");
  const picker = <PeriodLink screen="reports" period={period} today={today} />;
  if (!query.data)
    return (
      <>
        {picker}
        <LoadState query={query} loading="Menghitung laporan..." />
      </>
    );
  const data = query.data;
  const income = side === "income";
  const series = income ? data.incomeSeries : data.expenseSeries;
  const name = income ? "Uang masuk" : "Pengeluaran";
  const rows = income
    ? data.byService.map((group) => ({ label: incomeGroupLabel(group), amount: group.amount }))
    : data.byCategory.map(({ category, amount }) => ({
        label: EXPENSE_CATEGORY_LABEL[category],
        amount,
      }));
  return (
    <>
      {picker}
      <StaleNotice query={query} />
      <Card>
        <h2 className="font-medium text-[13px] text-text-muted">Selisih</h2>
        <p className="font-bold text-[32px] tabular-nums leading-10">
          {formatRupiah(data.difference)}
        </p>
        <dl className="mt-2 grid grid-cols-2 gap-2 border-border border-t pt-2">
          <div>
            <dt className="font-medium text-[13px] text-text-muted">Uang masuk</dt>
            <dd className="font-semibold text-lg tabular-nums">{formatRupiah(data.income)}</dd>
          </div>
          <div>
            <dt className="font-medium text-[13px] text-text-muted">Pengeluaran</dt>
            <dd className="font-semibold text-lg tabular-nums">{formatRupiah(data.expense)}</dd>
          </div>
        </dl>
      </Card>
      <Segmented
        label="Rincian"
        value={side}
        options={[
          { value: "income", label: "Uang masuk" },
          { value: "expense", label: "Pengeluaran" },
        ]}
        onChange={setSide}
      />
      {rows.length === 0 ? (
        <p className="text-[15px]">
          {income ? "Belum ada uang masuk" : "Belum ada pengeluaran"} dalam rentang ini.
        </p>
      ) : (
        <>
          <Card className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold text-[15px]">
                {name} {STEP_LABEL[series.step]}
              </h2>
              <p className="font-medium text-[13px] text-text-muted">
                {chartUnit(series.buckets.map((bucket) => bucket.amount))}
              </p>
            </div>
            <BarChart title={`${name} ${STEP_LABEL[series.step]}`} bars={barsOf(series)} />
          </Card>
          <Card className="flex flex-col gap-2.5">
            <h2 className="font-semibold text-[15px]">{income ? "Per layanan" : "Per jenis"}</h2>
            <ShareList rows={rows} total={income ? data.income : data.expense} />
          </Card>
        </>
      )}
      <p className="font-medium text-[13px] text-text-muted">
        Dihitung dari tanggal uang diterima dan dikeluarkan. Selisih ini bukan laba.
      </p>
      <ActionBar>
        <a
          href={path(`/reports/export?from=${period.from}&to=${period.to}`)}
          download
          className="flex min-h-14 items-center justify-center gap-2 rounded-md bg-primary font-semibold text-base text-on-primary"
        >
          <Download aria-hidden size={20} />
          Unduh Excel
        </a>
      </ActionBar>
    </>
  );
}
