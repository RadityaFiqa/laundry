import { NewOrder } from "@/features/new-order/new-order";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function NewOrderPage() {
  await requirePageEmployee("orders:create");
  return (
    <Screen>
      <ScreenHeader title="Nota baru" back="/orders" />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.catalog.services.queryOptions()),
          client.prefetchQuery(trpc.promotions.packagesForSale.queryOptions()),
        ]}
      >
        <NewOrder />
      </Hydrate>
    </Screen>
  );
}
