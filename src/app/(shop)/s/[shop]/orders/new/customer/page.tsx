import { SelectCustomer } from "@/features/new-order/select-customer";
import { requirePageShop } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function SelectCustomerPage({
  params,
  searchParams,
}: PageProps<"/s/[shop]/orders/new/customer">) {
  const { shop } = await params;
  await requirePageShop(shop, "orders:create");
  const { next } = await searchParams;
  return (
    <Screen>
      <ScreenHeader title="Pilih pelanggan" back={`/s/${shop}/orders/new`} />
      <SelectCustomer next={`/s/${shop}/orders/new${next === "review" ? "/review" : ""}`} />
    </Screen>
  );
}
