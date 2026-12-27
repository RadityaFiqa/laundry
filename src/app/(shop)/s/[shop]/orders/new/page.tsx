import { NewOrder } from "@/features/new-order/new-order";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function NewOrderPage({ params }: PageProps<"/s/[shop]/orders/new">) {
  const { shop } = await params;
  await requirePageShop(shop, "orders:create");
  return (
    <Screen>
      <ScreenHeader title="Nota baru" back={`/s/${shop}/orders`} />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.catalog.services.queryOptions({ shop })),
          client.prefetchQuery(trpc.promotions.packagesForSale.queryOptions({ shop })),
        ]}
      >
        <NewOrder />
      </Hydrate>
    </Screen>
  );
}
