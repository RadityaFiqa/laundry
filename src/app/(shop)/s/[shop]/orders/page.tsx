import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { ChevronsUpDown } from "lucide-react";
import Link from "next/link";
import { LogoutButton } from "@/features/auth/logout-button";
import { OrderBoard } from "@/features/orders/order-board";
import { requirePageShop } from "@/server/http/session";
import { getServerQueryClient, trpc } from "@/server/trpc/server";

export default async function OrdersPage({ params }: { params: Promise<{ shop: string }> }) {
  const { shop } = await params;
  const actor = await requirePageShop(shop);
  const queryClient = getServerQueryClient();
  await queryClient.prefetchQuery(trpc.orders.board.queryOptions({ shop }));
  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-bold text-2xl">Pesanan</h1>
          <Link
            href="/shops"
            className="flex h-11 items-center gap-1 font-semibold text-[15px] text-primary"
          >
            {actor.shopName}
            <ChevronsUpDown size={16} aria-label="Ganti cabang" />
          </Link>
        </div>
        <LogoutButton />
      </header>
      <HydrationBoundary state={dehydrate(queryClient)}>
        <OrderBoard shop={shop} renderedAt={Date.now()} />
      </HydrationBoundary>
    </main>
  );
}
