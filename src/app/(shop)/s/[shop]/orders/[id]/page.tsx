import { OrderDetail } from "@/features/orders/order-detail";
import { OrderPage } from "@/server/http/order-page";
import { requirePageShop } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/s/[shop]/orders/[id]">) {
  const { shop } = await params;
  const { role } = await requirePageShop(shop);
  return (
    <OrderPage shop={shop} params={params}>
      {(id) => <OrderDetail id={id} role={role} renderedAt={Date.now()} />}
    </OrderPage>
  );
}
