import { PayOrder } from "@/features/new-order/pay-order";
import { requirePageEmployee } from "@/server/http/session";
import { Screen } from "@/shared/ui/screen";

export default async function PaymentPage() {
  await requirePageEmployee("orders:create");
  return (
    <Screen>
      <PayOrder />
    </Screen>
  );
}
