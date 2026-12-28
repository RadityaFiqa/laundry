"use client";
import { useQuery } from "@tanstack/react-query";
import { FileText, Package, TicketPercent, Wallet } from "lucide-react";
import { METHOD_LABEL } from "@/features/payments/labels";
import { PeriodLink } from "@/features/period/period-link";
import { barsOf } from "@/features/reports/labels";
import type { Period } from "@/modules/expenses/contract";
import { useTRPC } from "@/shared/api/trpc";
import { cn } from "@/shared/lib/cn";
import { type Day, daysBetween } from "@/shared/lib/dates";
import { formatNumber, formatRupiah } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { BarChart } from "@/shared/ui/bar-chart";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { Link } from "@/shared/ui/link";
import { Card } from "@/shared/ui/screen";

function Comparison({
  income,
  previous,
  period,
  today,
}: {
  income: number;
  previous: number;
  period: Period;
  today: Day;
}) {
  if (previous === 0) return null;
  const days = daysBetween(period.from, period.to) + 1;
  const change = Math.round(((income - previous) / previous) * 1000) / 10;
  const than =
    days > 1
      ? `dari ${days} hari sebelumnya`
      : period.to === today
        ? "dari kemarin"
        : "dari hari sebelumnya";
  return (
    <p className="text-right font-medium text-[13px] text-text-muted">
      <span
        className={cn(
          "block font-semibold text-[15px]",
          change >= 0 ? "text-status-completed-text" : "text-status-alert",
        )}
      >
        {change > 0 && "+"}
        {formatNumber(change)}%
      </span>
      {than}
    </p>
  );
}

export function Dashboard({ period, today }: { period: Period; today: Day }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const query = useQuery(
    trpc.reports.dashboard.queryOptions({ shop, ...period }, { refetchInterval: 60_000 }),
  );
  const picker = <PeriodLink screen="dashboard" period={period} today={today} />;
  if (!query.data)
    return (
      <>
        {picker}
        <LoadState query={query} loading="Menghitung ringkasan..." />
      </>
    );
  const data = query.data;
  const single = period.from === period.to;
  return (
    <>
      {picker}
      <StaleNotice query={query} />
      <Card className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-medium text-[13px] text-text-muted">Uang masuk</h2>
            <p className="font-bold text-[32px] tabular-nums leading-10">
              {formatRupiah(data.income)}
            </p>
          </div>
          <Comparison
            income={data.income}
            previous={data.previousIncome}
            period={period}
            today={today}
          />
        </div>
        <BarChart
          title={single ? "Uang masuk tujuh hari terakhir" : "Uang masuk dalam rentang ini"}
          bars={barsOf(data.series)}
          highlight={single ? data.series.buckets.length - 1 : undefined}
        />
        <dl className="grid grid-cols-3 gap-2 border-border border-t pt-2">
          {(["cash", "qris", "transfer"] as const).map((method) => (
            <div key={method}>
              <dt className="font-medium text-[13px] text-text-muted">{METHOD_LABEL[method]}</dt>
              <dd className="font-semibold text-[15px] tabular-nums">
                {formatRupiah(data.byMethod[method])}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
      <dl className="grid grid-cols-2 gap-2">
        {[
          { label: "Nota baru", value: formatNumber(data.newOrders) },
          { label: "Piutang", value: formatRupiah(data.receivable) },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-border bg-surface px-3.5 py-3">
            <dt className="font-medium text-[13px] text-text-muted">{item.label}</dt>
            <dd className="mt-1 font-semibold text-lg tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
      <section>
        <h2 className="mb-2 font-semibold text-[15px]">Perlu ditangani</h2>
        <ul className="grid grid-cols-4 gap-2">
          {[
            { label: "Terlambat", count: data.attention.late, href: path("/orders"), urgent: true },
            { label: "Ditahan", count: data.attention.held, href: path("/orders"), urgent: true },
            { label: "Siap", count: data.attention.ready, href: path("/orders"), urgent: false },
            {
              label: "Feedback",
              count: data.attention.feedback,
              href: path("/feedback"),
              urgent: true,
            },
          ].map(({ label, count, href, urgent }) => (
            <li key={label}>
              <Link
                href={href}
                className="flex min-h-[74px] flex-col items-center justify-center rounded-md border border-border bg-surface"
              >
                <span
                  className={cn(
                    "font-semibold text-xl tabular-nums",
                    urgent && count > 0 && "text-status-alert",
                  )}
                >
                  {count}
                </span>
                <span className="font-medium text-[13px]">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <nav aria-label="Kelola toko">
        <h2 className="mb-2 font-semibold text-[15px]">Kelola toko</h2>
        <div className="grid grid-cols-2 gap-2">
          {[
            { href: path("/reports"), label: "Laporan", icon: FileText },
            { href: path("/expenses"), label: "Pengeluaran", icon: Wallet },
            { href: path("/supplies"), label: "Stok bahan", icon: Package },
            { href: path("/promotions"), label: "Diskon, paket", icon: TicketPercent },
          ].map(({ href, label, icon: Icon }) => (
            <ButtonLink key={href} size="md" variant="secondary" href={href}>
              <Icon aria-hidden size={20} />
              {label}
            </ButtonLink>
          ))}
        </div>
      </nav>
    </>
  );
}
