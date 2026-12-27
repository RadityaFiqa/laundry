import { ShopProfile } from "@/features/settings/shop-profile";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/settings/shop">) {
  const { shop } = await params;
  await requirePageShop(shop, "catalog:manage");
  return (
    <Screen>
      <ScreenHeader title="Data toko" back={`/s/${shop}/settings`} />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.shops.settings.queryOptions({ shop }))]}
      >
        <ShopProfile />
      </Hydrate>
    </Screen>
  );
}
