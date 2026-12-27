import { SupplyList } from "@/features/supplies/supply-list";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/supplies">) {
  const { shop } = await params;
  await requirePageShop(shop, "supplies:manage");
  return (
    <Screen>
      <ScreenHeader title="Stok bahan" back={`/s/${shop}/dashboard`} />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.supplies.list.queryOptions({ shop }))]}>
        <SupplyList />
      </Hydrate>
    </Screen>
  );
}
