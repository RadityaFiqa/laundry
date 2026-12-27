import { SupplyForm } from "@/features/supplies/supply-form";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/supplies/[id]">) {
  const { shop } = await params;
  await requirePageShop(shop, "supplies:manage");
  const { id } = await params;
  return (
    <Screen>
      <ScreenHeader title="Ubah bahan" back={`/s/${shop}/supplies`} />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.supplies.list.queryOptions({ shop }))]}>
        <SupplyForm id={id} />
      </Hydrate>
    </Screen>
  );
}
