"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/shared/api/trpc";

/** The card moves at once. If the server refuses, the old board comes back. */
export function useChangeOrderStatus(shop: string) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const queryKey = trpc.orders.board.queryKey({ shop });
  return useMutation(
    trpc.orders.changeStatus.mutationOptions({
      onMutate: async (input) => {
        await queryClient.cancelQueries({ queryKey });
        const previous = queryClient.getQueryData(queryKey);
        queryClient.setQueryData(
          queryKey,
          (board) =>
            board && {
              ...board,
              orders: board.orders.map((order) =>
                order.id === input.id
                  ? { ...order, status: input.to, shelf: input.shelf ?? order.shelf }
                  : order,
              ),
            },
        );
        return { previous };
      },
      onError: (_error, _input, context) => {
        if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      },
      onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.orders.pathKey() }),
    }),
  );
}
