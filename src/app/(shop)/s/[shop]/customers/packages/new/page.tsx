import { z } from "zod";
import { SellPackage } from "@/features/customers/sell-package";
import { requirePageShop } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function NewPackageSalePage({
  params,
  searchParams,
}: PageProps<"/s/[shop]/customers/packages/new">) {
  const { shop } = await params;
  await requirePageShop(shop, "orders:create");
  const customerId = z.uuid().safeParse((await searchParams).customer).data ?? null;
  return (
    <Screen>
      <ScreenHeader
        title="Tambah pelanggan paket"
        back={customerId ? `/s/${shop}/customers/${customerId}` : `/s/${shop}/customers`}
      />
      <SellPackage customerId={customerId} />
    </Screen>
  );
}
