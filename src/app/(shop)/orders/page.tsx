import Link from "next/link";
import { OrderBoard } from "@/features/orders/order-board";
import { BottomNav } from "@/features/shell/bottom-nav";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function OrdersPage() {
  const { role } = await requirePageEmployee();
  return (
    <Screen nav>
      <header className="flex items-center justify-between">
        <h1 className="font-bold text-2xl">Pesanan</h1>
        <Link
          href="/orders/bulk"
          className="-my-2 flex min-h-12 items-center font-semibold text-[15px] text-primary-pressed"
        >
          Pilih beberapa
        </Link>
      </header>
      <Hydrate load={(client) => [client.prefetchQuery(trpc.orders.board.queryOptions())]}>
        <OrderBoard renderedAt={Date.now()} canCreate={role !== "operator"} />
      </Hydrate>
      <BottomNav current="/orders" viewer={role} />
    </Screen>
  );
}
