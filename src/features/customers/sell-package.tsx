"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { z } from "zod";
import { METHOD_OPTIONS } from "@/features/payments/labels";
import type { PaymentMethod } from "@/modules/payments/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatQuantity, formatRupiah } from "@/shared/lib/format";
import { formatPhone } from "@/shared/lib/phone";
import { createStoredValue } from "@/shared/lib/stored-value";
import { useShop } from "@/shared/lib/use-shop";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { RadioCards } from "@/shared/ui/radio-cards";
import { ActionBar, Card } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { CustomerPicker } from "./customer-picker";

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

function SaleForm({ customerId }: { customerId: string }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const customer = useQuery(trpc.customers.detail.queryOptions({ shop, id: customerId }));
  const packages = useQuery(trpc.promotions.packagesForSale.queryOptions({ shop }));
  const [packageId, setPackageId] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const sell = useMutation(
    trpc.orders.create.mutationOptions({
      onSuccess: (order) => {
        pendingSale.write(null);
        queryClient.setQueryData(trpc.orders.detail.queryKey({ shop, id: order.id }), order);
        // The money counts as income from this moment.
        for (const queryKey of [
          trpc.customers.pathKey(),
          trpc.promotions.pathKey(),
          trpc.reports.pathKey(),
        ])
          queryClient.invalidateQueries({ queryKey });
        router.replace(path(`/orders/${order.id}/saved`));
      },
      // The price may have changed in the meantime.
      onError: () => queryClient.invalidateQueries({ queryKey: trpc.promotions.pathKey() }),
    }),
  );
  if (!customer.data || !packages.data)
    return <LoadState query={customer.data ? packages : customer} />;
  if (packages.data.length === 0)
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
  const chosen =
    packages.data.find((item) => item.id === packageId) ??
    (packages.data.length === 1 ? packages.data[0] : undefined);
  return (
    <>
      <Card className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-[15px]">{customer.data.name}</p>
          <p className="font-medium text-[13px] text-text-muted">
            {formatPhone(customer.data.whatsapp)}
          </p>
        </div>
        <ButtonLink size="md" variant="secondary" href={path("/customers/packages/new")}>
          Ganti
        </ButtonLink>
      </Card>
      <RadioCards
        label="Paket"
        value={chosen?.id ?? null}
        onChange={setPackageId}
        options={packages.data.map((item) => ({
          value: item.id,
          title: item.name,
          detail: `Kuota ${formatQuantity(item.quantity, "kg")} ${item.serviceName.toLowerCase()}, berlaku ${item.validDays} hari`,
          trailing: formatRupiah(item.price),
        }))}
      />
      <Segmented
        showLabel
        label="Dibayar dengan"
        value={method}
        options={METHOD_OPTIONS}
        onChange={setMethod}
      />
      <Notice>
        Paket dibayar lunas. Uangnya langsung tercatat sebagai uang masuk hari ini, dan kuotanya
        bisa dipakai mulai nota berikutnya.
      </Notice>
      <FormError message={errorMessage(sell.error)} />
      <ActionBar>
        <Button
          disabled={!chosen || sell.isPending || sell.isSuccess}
          onClick={() => {
            if (!chosen) return;
            const { id, paymentId } = idsFor(customerId, chosen.id);
            sell.mutate({
              shop,
              id,
              customerId,
              items: [{ kind: "package", id: chosen.id, quantity: 1 }],
              benefit: null,
              dueOn: null,
              bagCount: 1,
              notes: null,
              expectedTotal: chosen.price,
              payment: { id: paymentId, method, amount: chosen.price },
            });
          }}
        >
          {chosen ? `Terima ${formatRupiah(chosen.price)}` : "Pilih paket dulu"}
        </Button>
      </ActionBar>
    </>
  );
}

export function SellPackage({ customerId }: { customerId: string | null }) {
  const { path } = useShop();
  const router = useRouter();
  if (customerId) return <SaleForm key={customerId} customerId={customerId} />;
  return (
    <CustomerPicker
      onChoose={({ id }) => router.push(path(`/customers/packages/new?customer=${id}`))}
    />
  );
}
