import { MessageSettings } from "@/features/settings/message-settings";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee("catalog:manage");
  return (
    <Screen>
      <ScreenHeader title="Teks WhatsApp" back="/settings" />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.shop.settings.queryOptions())]}>
        <MessageSettings />
      </Hydrate>
    </Screen>
  );
}
