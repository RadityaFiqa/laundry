import { ServiceForm } from "@/features/settings/service-form";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/settings/services/[id]">) {
  await requirePageEmployee("catalog:manage");
  const { id } = await params;
  return (
    <Screen>
      <ScreenHeader title="Ubah layanan" back="/settings/services" />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.catalog.services.queryOptions())]}>
        <ServiceForm id={id} />
      </Hydrate>
    </Screen>
  );
}
