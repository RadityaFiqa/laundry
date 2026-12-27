import { PrinterSettings } from "@/features/settings/printer-settings";
import { requirePageShop } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/settings/printer">) {
  const { shop } = await params;
  await requirePageShop(shop);
  return (
    <Screen>
      <ScreenHeader title="Printer" back={`/s/${shop}/settings`} />
      <PrinterSettings />
    </Screen>
  );
}
