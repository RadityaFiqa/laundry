import { OpeningHoursForm } from "@/features/shops/opening-hours-form";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function HoursPage({ params }: PageProps<"/s/[shop]/settings/hours">) {
  const { shop } = await params;
  const actor = await requirePageShop(shop, "shops:manage");
  return (
    <Screen>
      <Hydrate load={(client) => [client.prefetchQuery(trpc.shops.hours.queryOptions({ shop }))]}>
        <OpeningHoursForm name={actor.shopName} />
      </Hydrate>
    </Screen>
  );
}
