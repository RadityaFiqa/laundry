import { FeedbackSettings } from "@/features/settings/feedback-settings";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee("catalog:manage");
  return (
    <Screen>
      <ScreenHeader title="Feedback dan promo" back="/settings" />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.shop.settings.queryOptions())]}>
        <FeedbackSettings />
      </Hydrate>
    </Screen>
  );
}
