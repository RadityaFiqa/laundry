import { ServiceForm } from "@/features/settings/service-form";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/settings/services/[id]">) {
  const { shop } = await params;
  await requirePageShop(shop, "catalog:manage");
  const { id } = await params;
  return (
    <Screen>
      <ScreenHeader title="Ubah layanan" back={`/s/${shop}/settings/services`} />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.catalog.services.queryOptions({ shop }))]}
      >
        <ServiceForm id={id} />
      </Hydrate>
    </Screen>
  );
}
