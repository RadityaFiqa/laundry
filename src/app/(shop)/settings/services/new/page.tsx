import { ServiceForm } from "@/features/settings/service-form";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee("catalog:manage");
  return (
    <Screen>
      <ScreenHeader title="Tambah layanan" back="/settings/services" />
      <ServiceForm id={null} />
    </Screen>
  );
}
