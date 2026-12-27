"use client";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { METHOD_IN_TEXT, METHOD_OPTIONS } from "@/features/payments/labels";
import type { PaymentMethod } from "@/modules/payments/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { dayOf } from "@/shared/lib/dates";
import { formatDateTime, formatQuantity, formatRupiah, formatShortDate } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { AmountRow } from "@/shared/ui/amount-row";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { ActionBar, Card, ScreenHeader } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { ItemRows } from "./item-rows";
import { useOrder, useRefreshOrders } from "./use-order";

export function HandOver({ id }: { id: string }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const query = useOrder(id);
  const refresh = useRefreshOrders();
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [cashText, setCashText] = useState("");
  // Made once per visit, so pressing twice settles once.
  const [paymentId] = useState(() => crypto.randomUUID());
  const handOver = useMutation(
    trpc.orders.handOver.mutationOptions({
      onSettled: refresh,
      onSuccess: () => router.replace(path(`/orders/${id}/completed`)),
    }),
  );
  const back = path(`/orders/${id}`);
  const order = query.data;
  if (!order)
    return (
      <>
        <ScreenHeader title="Serah terima" back={back} />
        <LoadState query={query} />
      </>
    );
  const balance = order.balanceDue;
  const cash = Number(cashText.replace(/\D/g, ""));
  const busy = handOver.isPending || handOver.isSuccess;
  const payments = order.payments.filter((payment) => payment.voidReason === null);
  return (
    <>
      <ScreenHeader title={`Nota ${order.number}`} back={back} />
      <section className="flex justify-between gap-3 rounded-lg bg-highlight px-3.5 py-3">
        <div>
          <p className="font-semibold text-lg">{order.customer.name}</p>
          <p className="font-medium text-[13px]">
            {order.bagCount} kantong
            {order.readySince && `, siap sejak ${formatDateTime(order.readySince, order.timeZone)}`}
          </p>
        </div>
        <p className="shrink-0 font-bold text-2xl">{order.shelf && `Rak ${order.shelf}`}</p>
      </section>
      <Card flush>
        <ItemRows items={order.items} />
      </Card>
      <Card className="flex flex-col gap-1.5">
        {order.packageUse && (
          <AmountRow muted label={`Dibayar paket, ${formatQuantity(order.packageUse.kilos, "kg")}`}>
            -{formatRupiah(order.packageUse.amount)}
          </AmountRow>
        )}
        {order.benefit && (
          <AmountRow muted label={order.benefit.label}>
            -{formatRupiah(order.benefit.amount)}
          </AmountRow>
        )}
        <AmountRow muted label="Total">
          {formatRupiah(order.total)}
        </AmountRow>
        {payments.map((payment) => (
          <AmountRow
            key={payment.id}
            muted
            label={`${payment.amount < order.total ? "DP" : "Bayar"} ${METHOD_IN_TEXT[payment.method]}, ${formatShortDate(dayOf(new Date(payment.paidAt), order.timeZone))}`}
          >
            -{formatRupiah(payment.amount)}
          </AmountRow>
        ))}
        <div className="border-border border-t pt-1.5">
          <AmountRow label={balance > 0 ? "Sisa" : "Lunas"} size="large">
            {formatRupiah(balance)}
          </AmountRow>
        </div>
      </Card>
      {balance > 0 && (
        <>
          <Segmented
            label="Cara bayar sisa"
            showLabel
            value={method}
            options={METHOD_OPTIONS}
            onChange={setMethod}
          />
          {method === "cash" && (
            <Field
              label="Uang diterima"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Kosongkan bila uang pas"
              value={cashText && cash.toLocaleString("id-ID")}
              onChange={(event) => setCashText(event.target.value)}
              help={
                cash > balance
                  ? `Kembalian ${formatRupiah(cash - balance)}`
                  : cash > 0 && cash < balance
                    ? `Masih kurang ${formatRupiah(balance - cash)}`
                    : undefined
              }
            />
          )}
        </>
      )}
      <ActionBar>
        <FormError message={errorMessage(handOver.error)} />
        {order.status !== "ready" && !busy ? (
          <ButtonLink href={back}>
            {order.status === "completed" ? "Sudah diserahkan. Buka nota" : "Belum siap. Buka nota"}
          </ButtonLink>
        ) : (
          <Button
            disabled={busy || (method === "cash" && cash > 0 && cash < balance)}
            onClick={() =>
              handOver.mutate({
                shop,
                id,
                payment: balance > 0 ? { id: paymentId, method, amount: balance } : null,
              })
            }
          >
            {balance > 0 ? `Terima ${formatRupiah(balance)} dan serahkan` : "Serahkan cucian"}
          </Button>
        )}
      </ActionBar>
    </>
  );
}
