import { ReviewOrder } from "@/features/new-order/review-order";
import { requirePageEmployee } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function ReviewPage() {
  await requirePageEmployee("orders:create");
  return (
    <Screen>
      <ScreenHeader title="Periksa nota" back="/orders/new" />
      <ReviewOrder />
    </Screen>
  );
}
