import { SupplyList } from "@/features/supplies/supply-list";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee("supplies:manage");
  return (
    <Screen>
      <ScreenHeader title="Stok bahan" back="/dashboard" />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.supplies.list.queryOptions())]}>
        <SupplyList />
      </Hydrate>
    </Screen>
  );
}
