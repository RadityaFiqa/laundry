import { PromotionEditor } from "@/features/promotions/promotion-editor";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function PromotionPage({
  params,
  searchParams,
}: PageProps<"/s/[shop]/promotions/new">) {
  const { shop } = await params;
  await requirePageShop(shop, "promotions:manage");
  const query = await searchParams;
  const promotionId = typeof query.promotion === "string" ? query.promotion : null;
  const packageId = typeof query.package === "string" ? query.package : null;
  const title = promotionId ? "Ubah diskon" : packageId ? "Ubah paket" : "Buat diskon atau paket";
  return (
    <Screen>
      <ScreenHeader title={title} back={`/s/${shop}/promotions`} />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.promotions.overview.queryOptions({ shop })),
          client.prefetchQuery(trpc.catalog.services.queryOptions({ shop })),
        ]}
      >
        <PromotionEditor promotionId={promotionId} packageId={packageId} />
      </Hydrate>
    </Screen>
  );
}
