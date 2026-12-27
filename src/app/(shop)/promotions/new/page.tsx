import { PromotionEditor } from "@/features/promotions/promotion-editor";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function PromotionPage({ searchParams }: PageProps<"/promotions/new">) {
  await requirePageEmployee("promotions:manage");
  const query = await searchParams;
  const promotionId = typeof query.promotion === "string" ? query.promotion : null;
  const packageId = typeof query.package === "string" ? query.package : null;
  const title = promotionId ? "Ubah diskon" : packageId ? "Ubah paket" : "Buat diskon atau paket";
  return (
    <Screen>
      <ScreenHeader title={title} back="/promotions" />
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.promotions.overview.queryOptions()),
          client.prefetchQuery(trpc.catalog.services.queryOptions()),
        ]}
      >
        <PromotionEditor promotionId={promotionId} packageId={packageId} />
      </Hydrate>
    </Screen>
  );
}
