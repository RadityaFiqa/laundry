"use client";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { useTRPC } from "@/shared/api/trpc";
import type { Day } from "@/shared/lib/dates";
import { formatDay, formatLongDate, formatQuantity, formatRupiah } from "@/shared/lib/format";
import { whatsappUrl } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { Link } from "@/shared/ui/link";
import { ActionBar, Card, ScreenHeader } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { PACKAGE_STATE_LABEL } from "./labels";
import { Quota } from "./quota";

function Entry(props: { href: string; day: Day; detail: string; change: string }) {
  return (
    <li className="border-border border-b last:border-b-0">
      <Link href={props.href} className="flex min-h-14 items-center justify-between gap-3 py-2">
        <span className="min-w-0">
          <span className="block font-semibold text-[15px]">{formatDay(props.day)}</span>
          <span className="block font-medium text-[13px] text-text-muted">{props.detail}</span>
        </span>
        <span className="shrink-0 font-semibold text-[15px] tabular-nums">{props.change}</span>
      </Link>
    </li>
  );
}

export function PackageUsage({ id }: { id: string }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const query = useQuery(trpc.packages.owned.queryOptions({ shop, id }));
  const back = path("/customers?show=package");
  if (!query.data)
    return (
      <>
        <ScreenHeader title="Paket" back={back} />
        <LoadState query={query} loading="Memuat paket..." />
      </>
    );
  const { customer, sale, usages, message, ...owned } = query.data;
  return (
    <>
      <ScreenHeader title={owned.name} back={back} />
      <StaleNotice query={query} />
      <Card className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={path(`/customers/${customer.id}`)}
            className="-my-2 flex min-h-12 items-center font-semibold text-[15px]"
          >
            {customer.name}
          </Link>
          <StatusChip tone={owned.state === "active" ? "processing" : "received"}>
            {PACKAGE_STATE_LABEL[owned.state]}
          </StatusChip>
        </div>
        <Quota remaining={owned.remaining} quantity={owned.quantity} />
        <dl className="grid grid-cols-2 gap-2 border-border border-t pt-2">
          <div>
            <dt className="font-medium text-[13px] text-text-muted">Berlaku sampai</dt>
            <dd className="font-semibold text-[15px]">{formatLongDate(owned.expiresOn)}</dd>
          </div>
          <div>
            <dt className="font-medium text-[13px] text-text-muted">Layanan</dt>
            <dd className="font-semibold text-[15px]">{owned.serviceName}</dd>
          </div>
        </dl>
      </Card>
      <h2 className="font-semibold text-lg">Pemakaian</h2>
      <Card flush>
        <ul>
          {usages.map((usage) => (
            <Entry
              key={usage.orderId}
              href={path(`/orders/${usage.orderId}`)}
              day={usage.day}
              detail={`Nota ${usage.orderNumber}`}
              change={`-${formatQuantity(usage.quantity, "kg")}`}
            />
          ))}
          <Entry
            href={path(`/orders/${sale.orderId}`)}
            day={sale.day}
            detail={`Dibeli, nota ${sale.orderNumber}, ${formatRupiah(sale.price)}`}
            change={`+${formatQuantity(owned.quantity, "kg")}`}
          />
        </ul>
      </Card>
      <Notice>Bila nota dibatalkan, kilonya kembali ke paket.</Notice>
      {customer.whatsapp && (
        <ButtonLink
          size="md"
          variant="secondary"
          href={whatsappUrl(customer.whatsapp, message)}
          target="_blank"
        >
          <MessageCircle aria-hidden size={20} />
          Kirim sisa kuota lewat WhatsApp
        </ButtonLink>
      )}
      <ActionBar>
        <ButtonLink href={path(`/customers/packages/new?customer=${customer.id}`)}>
          Jual paket lagi
        </ButtonLink>
      </ActionBar>
    </>
  );
}
