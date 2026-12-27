import { FeedbackInbox } from "@/features/feedback/feedback-inbox";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee("feedback:manage");
  return (
    <Screen>
      <ScreenHeader title="Feedback pelanggan" back="/dashboard" />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.feedback.inbox.queryOptions())]}>
        <FeedbackInbox renderedAt={Date.now()} />
      </Hydrate>
    </Screen>
  );
}
