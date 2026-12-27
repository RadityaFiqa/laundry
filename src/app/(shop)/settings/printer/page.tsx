import { PrinterSettings } from "@/features/settings/printer-settings";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee();
  return (
    <Screen>
      <ScreenHeader title="Printer" back="/settings" />
      <PrinterSettings />
    </Screen>
  );
}
