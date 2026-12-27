"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { Quote } from "@/modules/orders/contract";
import type { PaymentMethod } from "@/modules/payments/contract";
import { useTRPC } from "@/shared/api/trpc";
import { useShop } from "@/shared/lib/use-shop";
import { type Draft, draftToQuote } from "./draft";

export function useSaveOrder() {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const create = useMutation(
    trpc.orders.create.mutationOptions({
      onSuccess: (order) => {
        queryClient.setQueryData(trpc.orders.detail.queryKey({ shop, id: order.id }), order);
        queryClient.invalidateQueries({ queryKey: trpc.orders.board.queryKey({ shop }) });
        queryClient.invalidateQueries({ queryKey: trpc.customers.pathKey() });
        queryClient.invalidateQueries({ queryKey: trpc.packages.pathKey() });
        router.replace(path(`/orders/${order.id}/saved`));
      },
      // Prices or kilos may have changed, so the screen shows the latest ones.
      onError: () => queryClient.invalidateQueries({ queryKey: trpc.orders.quote.queryKey() }),
    }),
  );
  const save = (
    draft: Draft,
    quote: Pick<Quote, "total" | "quota">,
    payment: { method: PaymentMethod; amount: number } | null,
  ) =>
    create.mutate({
      shop,
      ...draftToQuote(draft),
      id: draft.id,
      dueOn: draft.dueOn,
      bagCount: draft.bagCount,
      notes: draft.notes,
      expectedTotal: quote.total,
      expectedQuota: quote.quota,
      payment: payment && { id: draft.paymentId, ...payment },
    });
  // Stays busy while the next screen loads, so there is no second tap.
  return { save, isBusy: create.isPending || create.isSuccess, error: create.error };
}
