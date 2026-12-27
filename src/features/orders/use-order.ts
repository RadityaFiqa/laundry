"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { OrderBoard, OrderDetail, OrderStatus } from "@/modules/orders/contract";
import { useTRPC } from "@/shared/api/trpc";
import { useShop } from "@/shared/lib/use-shop";

export function useOrder(id: string) {
  const { shop } = useShop();
  const trpc = useTRPC();
  return useQuery(trpc.orders.detail.queryOptions({ shop, id }, { refetchInterval: 20_000 }));
}

/** Every change to an order reloads all order screens, whether it worked or not. */
export function useRefreshOrders() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => {
    // Cancelling also changes package quotas.
    queryClient.invalidateQueries({ queryKey: trpc.customers.pathKey() });
    return queryClient.invalidateQueries({ queryKey: trpc.orders.pathKey() });
  };
}

/** The order moves at once. If the server refuses, the old status comes back. */
export function useChangeStatus(id: string) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const refresh = useRefreshOrders();
  const detailKey = trpc.orders.detail.queryKey({ shop, id });
  const boardKey = trpc.orders.board.queryKey({ shop });
  return useMutation(
    trpc.orders.changeStatus.mutationOptions({
      onMutate: async (input) => {
        await queryClient.cancelQueries({ queryKey: trpc.orders.pathKey() });
        const detail = queryClient.getQueryData(detailKey);
        const board = queryClient.getQueryData(boardKey);
        const move = <T extends { status: OrderStatus; shelf: string | null }>(order: T): T => ({
          ...order,
          status: input.to,
          shelf: input.shelf ?? order.shelf,
        });
        queryClient.setQueryData(detailKey, (old: OrderDetail | undefined) => old && move(old));
        queryClient.setQueryData(
          boardKey,
          (old: OrderBoard | undefined) =>
            old && { ...old, orders: old.orders.map((o) => (o.id === id ? move(o) : o)) },
        );
        return { detail, board };
      },
      onError: (_error, _input, context) => {
        if (context?.detail) queryClient.setQueryData(detailKey, context.detail);
        if (context?.board) queryClient.setQueryData(boardKey, context.board);
      },
      onSettled: refresh,
    }),
  );
}
