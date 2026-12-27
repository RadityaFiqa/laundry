import { FeedbackSettings } from "@/features/settings/feedback-settings";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/settings/feedback">) {
  const { shop } = await params;
  await requirePageShop(shop, "catalog:manage");
  return (
    <Screen>
      <ScreenHeader title="Feedback dan promo" back={`/s/${shop}/settings`} />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.shops.settings.queryOptions({ shop }))]}
      >
        <FeedbackSettings />
      </Hydrate>
    </Screen>
  );
}
