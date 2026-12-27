import { ServiceForm } from "@/features/settings/service-form";
import { requirePageShop } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/s/[shop]/settings/services/new">) {
  const { shop } = await params;
  await requirePageShop(shop, "catalog:manage");
  return (
    <Screen>
      <ScreenHeader title="Tambah layanan" back={`/s/${shop}/settings/services`} />
      <ServiceForm id={null} />
    </Screen>
  );
}
