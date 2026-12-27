import { PromotionList } from "@/features/promotions/promotion-list";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/promotions">) {
  const { shop } = await params;
  await requirePageShop(shop, "promotions:manage");
  return (
    <Screen>
      <ScreenHeader title="Diskon dan paket" back={`/s/${shop}/dashboard`} />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.promotions.overview.queryOptions({ shop })),
          client.prefetchQuery(trpc.shops.settings.queryOptions({ shop })),
        ]}
      >
        <PromotionList />
      </Hydrate>
    </Screen>
  );
}
