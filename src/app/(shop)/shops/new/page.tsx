import { NewShopForm } from "@/features/shops/new-shop-form";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function NewShopPage() {
  await requirePageEmployee("shops:manage");
  return (
    <Screen>
      <ScreenHeader title="Tambah cabang" back="/shops" />
      <NewShopForm />
    </Screen>
  );
}
