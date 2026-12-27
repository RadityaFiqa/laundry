import { SelectCustomer } from "@/features/new-order/select-customer";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function SelectCustomerPage({
  searchParams,
}: PageProps<"/orders/new/customer">) {
  await requirePageEmployee("orders:create");
  const { next } = await searchParams;
  return (
    <Screen>
      <ScreenHeader title="Pilih pelanggan" back="/orders/new" />
      <SelectCustomer next={next === "review" ? "/orders/new/review" : "/orders/new"} />
    </Screen>
  );
}
