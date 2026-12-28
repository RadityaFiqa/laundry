"use client";
import { useQuery } from "@tanstack/react-query";
import { PeriodLink } from "@/features/period/period-link";
import type { Period } from "@/modules/expenses/contract";
import type { AllShops as AllShopsData } from "@/modules/reports/contract";
import { useTRPC } from "@/shared/api/trpc";
import type { Day } from "@/shared/lib/dates";
import { formatNumber, formatRupiah } from "@/shared/lib/format";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { Link } from "@/shared/ui/link";
import { Card } from "@/shared/ui/screen";

function attentionText({ late, held, ready }: AllShopsData["shops"][number]["attention"]) {
  const parts = [
    late > 0 && `${late} terlambat`,
    held > 0 && `${held} ditahan`,
    ready > 0 && `${ready} siap`,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : "Tidak ada yang terlambat";
}

export function AllShops({ period, today }: { period: Period; today: Day }) {
  const trpc = useTRPC();
  const query = useQuery(trpc.reports.allShops.queryOptions(period, { refetchInterval: 60_000 }));
  const picker = <PeriodLink screen="business" period={period} today={today} />;
  if (!query.data)
    return (
      <>
        {picker}
        <LoadState query={query} loading="Menghitung ringkasan..." />
      </>
    );
  const { shops, ...total } = query.data;
  const highest = Math.max(1, ...shops.map((shop) => shop.income));
  return (
    <>
      {picker}
      <StaleNotice query={query} />
      <Card className="flex flex-col gap-2">
        <h2 className="font-medium text-[13px] text-text-muted">Uang masuk</h2>
        <p className="font-bold text-[32px] tabular-nums leading-10">
          {formatRupiah(total.income)}
        </p>
        <dl className="grid grid-cols-3 gap-2 border-border border-t pt-2">
          {[
            { label: "Nota baru", value: formatNumber(total.newOrders) },
            { label: "Piutang", value: formatRupiah(total.receivable) },
            { label: "Pengeluaran", value: formatRupiah(total.expense) },
          ].map(({ label, value }) => (
            <div key={label}>
              <dt className="font-medium text-[13px] text-text-muted">{label}</dt>
              <dd className="font-semibold text-[15px] tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <h2 className="font-semibold text-lg">Per cabang</h2>
      <Card flush>
        <ul>
          {shops.map((shop) => (
            <li key={shop.code} className="border-border border-b last:border-b-0">
              <Link href={`/s/${shop.code}/dashboard`} className="flex flex-col gap-1 py-3">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate font-semibold text-[15px]">{shop.name}</span>
                  <span className="shrink-0 font-semibold text-base tabular-nums">
                    {formatRupiah(shop.income)}
                  </span>
                </span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 100 6"
                  preserveAspectRatio="none"
                  className="h-2 w-full rounded-full bg-status-received"
                >
                  <rect
                    width={Math.round((shop.income / highest) * 100)}
                    height="6"
                    className="fill-primary"
                  />
                </svg>
                <span className="flex justify-between gap-3 font-medium text-[13px] text-text-muted">
                  <span>{formatNumber(shop.newOrders)} nota baru</span>
                  <span>{attentionText(shop.attention)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
