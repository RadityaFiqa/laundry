"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { CustomerPicker } from "@/features/customers/customer-picker";
import { PaymentPad } from "@/features/payments/payment-pad";
import { useTRPC } from "@/shared/api/trpc";
import { formatLongDate, formatQuantity, formatRupiah, formatShortDate } from "@/shared/lib/format";
import { formatPhone } from "@/shared/lib/phone";
import { createStoredValue } from "@/shared/lib/stored-value";
import { useShop } from "@/shared/lib/use-shop";
import { AmountRow } from "@/shared/ui/amount-row";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { RadioCards } from "@/shared/ui/radio-cards";
import { ActionBar, Card, ScreenHeader } from "@/shared/ui/screen";

/**
 * The ids of a sale that was sent but not confirmed. Trying again after a dropped connection or a
 * reload sends the same ids, so the package is sold once.
 */
const pendingSale = createStoredValue(
  "laundryku.package-sale",
  (value) =>
    z
      .object({ id: z.uuid(), paymentId: z.uuid(), customerId: z.uuid(), packageId: z.uuid() })
      .safeParse(value).data ?? null,
);
function idsFor(customerId: string, packageId: string) {
  const pending = pendingSale.read();
  if (pending?.customerId === customerId && pending.packageId === packageId) return pending;
  const sale = { id: crypto.randomUUID(), paymentId: crypto.randomUUID(), customerId, packageId };
  pendingSale.write(sale);
  return sale;
}

/** What is needed to sell a package to one customer. */
function useSale(customerId: string) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const customer = useQuery(trpc.customers.detail.queryOptions({ shop, id: customerId }));
  const packages = useQuery(trpc.packages.forSale.queryOptions({ shop }));
  return { customer, packages, pending: customer.data ? packages : customer };
}

function ChoosePackage({ customerId }: { customerId: string }) {
  const { path } = useShop();
  const { customer, packages, pending } = useSale(customerId);
  const [packageId, setPackageId] = useState<string | null>(null);
  if (!customer.data || !packages.data) return <LoadState query={pending} />;
  const chosen = packages.data.find((item) => item.id === packageId) ?? packages.data[0];
  if (!chosen)
    return (
      <>
        <p className="text-[15px]">
          Belum ada paket yang dijual. Pemilik bisa membuatnya di Diskon dan paket.
        </p>
        <ButtonLink variant="secondary" href={path(`/customers/${customerId}`)}>
          Kembali ke pelanggan
        </ButtonLink>
      </>
    );
  const active = customer.data.packages.filter((item) => item.state === "active");
  const left = Math.round(active.reduce((sum, item) => sum + item.remaining * 10, 0)) / 10;
  return (
    <>
      <Card className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-[15px]">{customer.data.name}</p>
          <p className="font-medium text-[13px] text-text-muted">
            {active[0]
              ? `Masih punya ${formatQuantity(left, "kg")}, sampai ${formatShortDate(active[0].expiresOn)}`
              : formatPhone(customer.data.whatsapp)}
          </p>
        </div>
        <ButtonLink size="md" variant="secondary" href={path("/customers/packages/new")}>
          Ganti
        </ButtonLink>
      </Card>
      <RadioCards
        label="Pilih paket"
        value={chosen.id}
        onChange={setPackageId}
        options={packages.data.map((item) => ({
          value: item.id,
          title: item.name,
          detail: `${item.serviceName}, berlaku ${item.validDays} hari`,
          trailing: formatRupiah(item.price),
        }))}
      />
      <Card className="flex flex-col gap-1.5">
        {chosen.saving > 0 && (
          <>
            <AmountRow muted label={`Harga biasa ${formatQuantity(chosen.quantity, "kg")}`}>
              {formatRupiah(chosen.price + chosen.saving)}
            </AmountRow>
            <AmountRow muted label="Pelanggan hemat">
              <span className="text-status-completed-text">{formatRupiah(chosen.saving)}</span>
            </AmountRow>
          </>
        )}
        <AmountRow muted label="Berlaku sampai">
          {formatLongDate(chosen.validUntil)}
        </AmountRow>
      </Card>
      <Notice>Paket yang lebih dulu berakhir selalu dipakai lebih dulu.</Notice>
      <ActionBar>
        <AmountRow label="Total" size="large">
          {formatRupiah(chosen.price)}
        </AmountRow>
        <ButtonLink
          href={path(`/customers/packages/new/payment?customer=${customerId}&package=${chosen.id}`)}
        >
          Lanjut bayar
        </ButtonLink>
      </ActionBar>
    </>
  );
}

/** Paid in full. The money counts as income of today. */
export function PayPackage({ customerId, packageId }: { customerId: string; packageId: string }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { packages } = useSale(customerId);
  const sell = useMutation(
    trpc.orders.create.mutationOptions({
      onSuccess: (order) => {
        pendingSale.write(null);
        queryClient.setQueryData(trpc.orders.detail.queryKey({ shop, id: order.id }), order);
        for (const queryKey of [
          trpc.customers.pathKey(),
          trpc.packages.pathKey(),
          trpc.promotions.pathKey(),
          trpc.reports.pathKey(),
        ])
          queryClient.invalidateQueries({ queryKey });
        router.replace(path(`/orders/${order.id}/saved`));
      },
      // The price may have changed in the meantime.
      onError: () => queryClient.invalidateQueries({ queryKey: trpc.packages.pathKey() }),
    }),
  );
  const back = path(`/customers/packages/new?customer=${customerId}`);
  const chosen = packages.data?.find((item) => item.id === packageId);
  if (!chosen)
    return (
      <>
        <ScreenHeader title="Bayar" back={back} />
        {packages.data ? <p>Paket ini tidak dijual lagi.</p> : <LoadState query={packages} />}
      </>
    );
  return (
    <PaymentPad
      back={back}
      total={chosen.price}
      allowDeposit={false}
      isBusy={sell.isPending || sell.isSuccess}
      error={sell.error}
      onPay={(payment) => {
        const { id, paymentId } = idsFor(customerId, packageId);
        sell.mutate({
          shop,
          id,
          customerId,
          items: [{ kind: "package", id: packageId, quantity: 1 }],
          benefit: null,
          usePackages: false,
          dueOn: null,
          bagCount: 1,
          notes: null,
          expectedTotal: chosen.price,
          expectedQuota: 0,
          payment: { id: paymentId, ...payment },
        });
      }}
    />
  );
}

export function SellPackage({ customerId }: { customerId: string | null }) {
  const { path } = useShop();
  const router = useRouter();
  if (customerId) return <ChoosePackage key={customerId} customerId={customerId} />;
  return (
    <CustomerPicker
      onChoose={({ id }) => router.push(path(`/customers/packages/new?customer=${id}`))}
    />
  );
}
