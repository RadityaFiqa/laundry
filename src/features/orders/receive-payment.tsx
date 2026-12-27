"use client";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PaymentPad } from "@/features/payments/payment-pad";
import { useTRPC } from "@/shared/api/trpc";
import { useShop } from "@/shared/lib/use-shop";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { useOrder, useRefreshOrders } from "./use-order";

export function ReceivePayment({ id }: { id: string }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const order = useOrder(id);
  const refresh = useRefreshOrders();
  const [paymentId] = useState(() => crypto.randomUUID());
  const back = path(`/orders/${id}`);
  const receive = useMutation(
    trpc.payments.receive.mutationOptions({
      onSettled: refresh,
      onSuccess: () => router.replace(back),
    }),
  );
  if (!order.data) return <LoadState query={order} />;
  const isBusy = receive.isPending || receive.isSuccess;
  if ((order.data.balanceDue <= 0 || order.data.cancelled) && !isBusy)
    return (
      <div className="flex flex-col gap-3">
        <p>Tidak ada sisa yang perlu dibayar.</p>
        <ButtonLink href={back}>Buka nota</ButtonLink>
      </div>
    );
  return (
    <PaymentPad
      back={back}
      total={order.data.balanceDue}
      totalLabel="Sisa"
      allowDeposit
      isBusy={isBusy}
      error={receive.error}
      onPay={(payment) =>
        receive.mutate({ shop, orderId: id, payment: { id: paymentId, ...payment } })
      }
    />
  );
}
