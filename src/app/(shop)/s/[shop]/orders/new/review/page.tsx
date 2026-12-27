import { ReviewOrder } from "@/features/new-order/review-order";
import { requirePageShop } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function ReviewPage({ params }: PageProps<"/s/[shop]/orders/new/review">) {
  const { shop } = await params;
  await requirePageShop(shop, "orders:create");
  return (
    <Screen>
      <ScreenHeader title="Periksa nota" back={`/s/${shop}/orders/new`} />
      <ReviewOrder />
    </Screen>
  );
}
