import { SupplyForm } from "@/features/supplies/supply-form";
import { requirePageShop } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/supplies/new">) {
  const { shop } = await params;
  await requirePageShop(shop, "supplies:manage");
  return (
    <Screen>
      <ScreenHeader title="Tambah bahan" back={`/s/${shop}/supplies`} />
      <SupplyForm id={null} />
    </Screen>
  );
}
