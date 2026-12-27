import { PromotionList } from "@/features/promotions/promotion-list";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee("promotions:manage");
  return (
    <Screen>
      <ScreenHeader title="Diskon dan paket" back="/dashboard" />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.promotions.overview.queryOptions()),
          client.prefetchQuery(trpc.shop.settings.queryOptions()),
        ]}
      >
        <PromotionList />
      </Hydrate>
    </Screen>
  );
}
