import { BulkStatus } from "@/features/orders/bulk-status";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function BulkPage() {
  await requirePageEmployee();
  return (
    <Screen>
      <ScreenHeader title="Pilih pesanan" back="/orders" />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.orders.board.queryOptions()),
          client.prefetchQuery(trpc.orders.shelves.queryOptions()),
        ]}
      >
        <BulkStatus />
      </Hydrate>
    </Screen>
  );
}
