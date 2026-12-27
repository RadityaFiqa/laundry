import { PayOrder } from "@/features/new-order/pay-order";
import { requirePageShop } from "@/server/http/session";
import { Screen } from "@/shared/ui/screen";

export default async function PaymentPage({ params }: PageProps<"/s/[shop]/orders/new/payment">) {
  const { shop } = await params;
  await requirePageShop(shop, "orders:create");
  return (
    <Screen>
      <PayOrder />
    </Screen>
  );
}
