import { SendReminders } from "@/features/reminders/send-reminders";
import { requirePageShop } from "@/server/http/session";
import { Screen } from "@/shared/ui/screen";

export default async function RemindPage({ params }: PageProps<"/s/[shop]/customers/remind">) {
  await requirePageShop((await params).shop, "customers:manage");
  return (
    <Screen>
      <SendReminders />
    </Screen>
  );
}
