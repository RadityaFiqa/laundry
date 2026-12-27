"use client";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { chooseCustomer } from "@/features/new-order/draft";
import { STATUS_LABEL } from "@/features/orders/labels";
import type { PackagePurchase } from "@/modules/promotions/contract";
import { useTRPC } from "@/shared/api/trpc";
import { dayOf } from "@/shared/lib/dates";
import { formatLongDate, formatRupiah, formatShortDate } from "@/shared/lib/format";
import { formatPhone } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { HeaderLink } from "@/shared/ui/header-link";
import { LinkRow } from "@/shared/ui/link-row";
import { ActionBar, Card, ScreenHeader } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { contentsText } from "./labels";
import { Quota } from "./quota-bar";

function ActivePackage({ purchase, timeZone }: { purchase: PackagePurchase; timeZone: string }) {
  const until = formatLongDate(dayOf(new Date(purchase.expiresAt), timeZone));
  return (
    <Card className="flex flex-col gap-2">
      <h2 className="font-semibold text-[15px]">{purchase.name}</h2>
      <Quota remaining={purchase.remaining} quantity={purchase.quantity} />
      <p className="font-medium text-[13px] text-text-muted">
        {purchase.serviceName}, berlaku sampai {until}
      </p>
    </Card>
  );
}

function Figure({ label, children }: { label: string; children: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-medium text-[13px] text-text-muted">{label}</dt>
      <dd className="truncate font-semibold text-[15px] tabular-nums">{children}</dd>
    </div>
  );
}

export function CustomerDetail({ id }: { id: string }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const query = useQuery(trpc.customers.detail.queryOptions({ shop, id }));
  const back = path("/customers");
  if (!query.data)
    return (
      <>
        <ScreenHeader title="Pelanggan" back={back} />
        <LoadState query={query} loading="Memuat pelanggan..." />
      </>
    );
  const customer = query.data;
  const active = customer.packages.filter((purchase) => purchase.state === "active");
  return (
    <>
      <ScreenHeader title={customer.name} back={back}>
        <HeaderLink href={path(`/customers/${id}/edit`)} icon={Pencil}>
          Ubah
        </HeaderLink>
      </ScreenHeader>
      <StaleNotice query={query} />
      <Card className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-[15px]">{formatPhone(customer.whatsapp)}</p>
            <p className="font-medium text-[13px] text-text-muted">
              Pelanggan sejak {formatLongDate(customer.since)}
            </p>
          </div>
          <StatusChip tone={customer.acceptsReminders ? "completed" : "received"}>
            {customer.acceptsReminders ? "Boleh diingatkan" : "Tanpa pengingat"}
          </StatusChip>
        </div>
        <dl className="grid grid-cols-3 gap-2 border-border border-t pt-2.5">
          <Figure label="Nota">{String(customer.orderCount)}</Figure>
          <Figure label="Total belanja">{formatRupiah(customer.totalPaid)}</Figure>
          <Figure label="Terakhir">
            {customer.lastVisitOn ? formatShortDate(customer.lastVisitOn) : "Belum ada"}
          </Figure>
        </dl>
      </Card>
      {active.map((purchase) => (
        <ActivePackage key={purchase.id} purchase={purchase} timeZone={customer.timeZone} />
      ))}
      {customer.notes && (
        <Card>
          <p className="font-medium text-[13px] text-text-muted">Catatan</p>
          <p className="font-semibold text-[15px]">{customer.notes}</p>
        </Card>
      )}
      <ButtonLink size="md" variant="outline" href={path(`/customers/packages/new?customer=${id}`)}>
        {active.length > 0 ? "Jual paket lagi" : "Jual paket"}
      </ButtonLink>
      <h2 className="font-semibold text-lg">Nota terakhir</h2>
      {customer.recentOrders.length === 0 ? (
        <p className="text-[15px] text-text-muted">Belum ada nota.</p>
      ) : (
        <Card flush>
          <ul>
            {customer.recentOrders.map((order) => (
              <LinkRow
                key={order.id}
                href={path(`/orders/${order.id}`)}
                title={order.number}
                detail={`${STATUS_LABEL[order.status]}, ${contentsText(order)}`}
              >
                <span className="shrink-0 font-semibold text-[15px] tabular-nums">
                  {formatRupiah(order.total)}
                </span>
              </LinkRow>
            ))}
          </ul>
        </Card>
      )}
      <ActionBar>
        <div className="flex gap-2">
          <ButtonLink
            variant="secondary"
            className="shrink-0"
            href={`https://wa.me/${customer.whatsapp}`}
            target="_blank"
          >
            <MessageCircle aria-hidden size={20} />
            Chat
          </ButtonLink>
          <Button
            className="flex-1"
            onClick={() => {
              const { name, whatsapp } = customer;
              chooseCustomer(shop, { id, name, whatsapp });
              router.push(path("/orders/new"));
            }}
          >
            Nota baru
          </Button>
        </div>
      </ActionBar>
    </>
  );
}
