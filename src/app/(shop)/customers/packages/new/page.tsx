import { z } from "zod";
import { SellPackage } from "@/features/customers/sell-package";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function NewPackageSalePage({
  searchParams,
}: PageProps<"/customers/packages/new">) {
  await requirePageEmployee("orders:create");
  const customerId = z.uuid().safeParse((await searchParams).customer).data ?? null;
  return (
    <Screen>
      <ScreenHeader
        title="Tambah pelanggan paket"
        back={customerId ? `/customers/${customerId}` : "/customers"}
      />
      <SellPackage customerId={customerId} />
    </Screen>
  );
}
