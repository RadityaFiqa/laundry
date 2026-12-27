import { SupplyForm } from "@/features/supplies/supply-form";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageEmployee("supplies:manage");
  return (
    <Screen>
      <ScreenHeader title="Tambah bahan" back="/supplies" />
      <SupplyForm id={null} />
    </Screen>
  );
}
