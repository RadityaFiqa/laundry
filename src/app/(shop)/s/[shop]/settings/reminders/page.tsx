import { ReminderSettings } from "@/features/reminders/reminder-settings";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/settings/reminders">) {
  const { shop } = await params;
  await requirePageShop(shop, "reminders:manage");
  return (
    <Screen>
      <ScreenHeader title="Atur pengingat" back={`/s/${shop}/settings`} />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.shops.settings.queryOptions({ shop }))]}
      >
        <ReminderSettings />
      </Hydrate>
    </Screen>
  );
}
