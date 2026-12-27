import { NewCustomer } from "@/features/customers/customer-form";
import { requirePageShop } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function NewCustomerPage({ params }: PageProps<"/s/[shop]/customers/new">) {
  const { shop } = await params;
  await requirePageShop(shop, "customers:manage");
  return (
    <Screen>
      <ScreenHeader title="Tambah pelanggan" back={`/s/${shop}/customers`} />
      <NewCustomer />
    </Screen>
  );
}
