import { OrderCompleted } from "@/features/orders/order-completed";
import { OrderPage } from "@/server/http/order-page";
import { requirePageShop } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/s/[shop]/orders/[id]/completed">) {
  const { shop } = await params;
  await requirePageShop(shop, "payments:receive");
  return (
    <OrderPage shop={shop} params={params}>
      {(id) => <OrderCompleted id={id} />}
    </OrderPage>
  );
}
