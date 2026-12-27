"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { PaymentMethod } from "@/modules/payments/contract";
import { useTRPC } from "@/shared/api/trpc";
import { type Draft, draftToQuote } from "./draft";

export function useSaveOrder() {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const create = useMutation(
    trpc.orders.create.mutationOptions({
      onSuccess: (order) => {
        queryClient.setQueryData(trpc.orders.detail.queryKey({ id: order.id }), order);
        queryClient.invalidateQueries({ queryKey: trpc.orders.board.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.customers.pathKey() });
        router.replace(`/orders/${order.id}/saved`);
      },
    }),
  );
  const save = (
    draft: Draft,
    expectedTotal: number,
    payment: { method: PaymentMethod; amount: number } | null,
  ) =>
    create.mutate({
      ...draftToQuote(draft),
      id: draft.id,
      dueOn: draft.dueOn,
      bagCount: draft.bagCount,
      notes: draft.notes,
      expectedTotal,
      payment: payment && { id: draft.paymentId, ...payment },
    });
  // Stays busy while the next screen loads, so there is no second tap.
  return { save, isBusy: create.isPending || create.isSuccess, error: create.error };
}
