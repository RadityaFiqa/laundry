import { ServiceList } from "@/features/settings/service-list";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/settings/services">) {
  const { shop } = await params;
  await requirePageShop(shop, "catalog:manage");
  return (
    <Screen>
      <ScreenHeader title="Layanan dan harga" back={`/s/${shop}/settings`} />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.catalog.services.queryOptions({ shop }))]}
      >
        <ServiceList />
      </Hydrate>
    </Screen>
  );
}
