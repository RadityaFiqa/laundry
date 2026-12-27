import { ServiceList } from "@/features/settings/service-list";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee("catalog:manage");
  return (
    <Screen>
      <ScreenHeader title="Layanan dan harga" back="/settings" />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.catalog.services.queryOptions())]}>
        <ServiceList />
      </Hydrate>
    </Screen>
  );
}
