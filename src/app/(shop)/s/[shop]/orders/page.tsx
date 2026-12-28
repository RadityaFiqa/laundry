import { OrderBoard } from "@/features/orders/order-board";
import { BottomNav } from "@/features/shell/bottom-nav";
import { ShopSwitcher } from "@/features/shell/shop-switcher";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Link } from "@/shared/ui/link";
import { Screen } from "@/shared/ui/screen";

export default async function OrdersPage({ params }: PageProps<"/s/[shop]/orders">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop);
  return (
    <Screen nav>
      <ShopSwitcher
        shop={shop}
        name={actor.shopName}
        section="orders"
        isOwner={actor.role === "owner"}
      />
      <header className="flex items-center justify-between">
        <h1 className="font-bold text-2xl">Pesanan</h1>
        <Link
          href={`/s/${shop}/orders/bulk`}
          className="-my-2 flex min-h-12 items-center font-semibold text-[15px] text-primary-pressed"
        >
          Pilih beberapa
        </Link>
      </header>
      <Hydrate load={(client) => [client.prefetchQuery(trpc.orders.board.queryOptions({ shop }))]}>
        <OrderBoard renderedAt={Date.now()} canCreate={actor.role !== "operator"} />
      </Hydrate>
      <BottomNav shop={shop} current="/orders" viewer={actor.role} />
    </Screen>
  );
}
