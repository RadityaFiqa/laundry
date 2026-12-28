"use client";
import { useQuery } from "@tanstack/react-query";
import type { PackageHolder } from "@/modules/packages/contract";
import { useTRPC } from "@/shared/api/trpc";
import { formatQuantity, formatShortDate } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { Link } from "@/shared/ui/link";
import { Card } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { warningsOf } from "./labels";
import { QuotaBar } from "./quota";

function Row({ item }: { item: PackageHolder }) {
  const { path } = useShop();
  const warnings = warningsOf(item);
  return (
    <li className="border-border border-b last:border-b-0">
      <Link href={path(`/customers/packages/${item.id}`)} className="flex flex-col gap-1.5 py-2.5">
        <span className="flex justify-between gap-3">
          <span className="min-w-0">
            <span className="block font-semibold text-[15px]">{item.customerName}</span>
            <span className="block font-medium text-[13px] text-text-muted">
              {item.name}, sampai {formatShortDate(item.expiresOn)}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <span className="block font-bold text-lg leading-6 tabular-nums">
              {formatQuantity(item.remaining, "kg")}
            </span>
            <span className="block font-medium text-[13px] text-text-muted">
              dari {formatQuantity(item.quantity, "kg")}
            </span>
          </span>
        </span>
        <QuotaBar remaining={item.remaining} quantity={item.quantity} low={item.isLow} />
        {warnings.length > 0 && (
          <span className="flex flex-wrap gap-2">
            {warnings.map((text) => (
              <StatusChip key={text} tone="alert">
                {text}
              </StatusChip>
            ))}
          </span>
        )}
      </Link>
    </li>
  );
}

export function PackageHolders() {
  const { shop } = useShop();
  const trpc = useTRPC();
  const query = useQuery(trpc.packages.holders.queryOptions({ shop }));
  if (!query.data) return <LoadState query={query} loading="Memuat paket..." />;
  const { activeCount, remaining, items } = query.data;
  return (
    <>
      <StaleNotice query={query} />
      <Card>
        <dl className="grid grid-cols-3 gap-2">
          <div>
            <dt className="font-medium text-[13px] text-text-muted">Paket aktif</dt>
            <dd className="font-bold text-lg tabular-nums">{activeCount}</dd>
          </div>
          <div className="col-span-2">
            <dt className="font-medium text-[13px] text-text-muted">Kuota belum dipakai</dt>
            <dd className="font-bold text-lg tabular-nums">{formatQuantity(remaining, "kg")}</dd>
          </div>
        </dl>
      </Card>
      {items.length === 0 ? (
        <p className="text-[15px]">Belum ada pelanggan yang punya paket aktif.</p>
      ) : (
        <Card flush>
          <ul aria-label="Pemegang paket">
            {items.map((item) => (
              <Row key={item.id} item={item} />
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
