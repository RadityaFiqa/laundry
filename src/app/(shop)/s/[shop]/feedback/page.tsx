import { FeedbackInbox } from "@/features/feedback/feedback-inbox";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/feedback">) {
  const { shop } = await params;
  await requirePageShop(shop, "feedback:manage");
  return (
    <Screen>
      <ScreenHeader title="Feedback pelanggan" back={`/s/${shop}/dashboard`} />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.feedback.inbox.queryOptions({ shop }))]}
      >
        <FeedbackInbox renderedAt={Date.now()} />
      </Hydrate>
    </Screen>
  );
}
