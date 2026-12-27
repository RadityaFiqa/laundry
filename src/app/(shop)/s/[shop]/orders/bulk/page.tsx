import { BulkStatus } from "@/features/orders/bulk-status";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function BulkPage({ params }: PageProps<"/s/[shop]/orders/bulk">) {
  const { shop } = await params;
  await requirePageShop(shop);
  return (
    <Screen>
      <ScreenHeader title="Pilih pesanan" back={`/s/${shop}/orders`} />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.orders.board.queryOptions({ shop })),
          client.prefetchQuery(trpc.orders.shelves.queryOptions({ shop })),
        ]}
      >
        <BulkStatus />
      </Hydrate>
    </Screen>
  );
}
