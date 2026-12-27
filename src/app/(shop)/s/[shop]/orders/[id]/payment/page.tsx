import { ReceivePayment } from "@/features/orders/receive-payment";
import { OrderPage } from "@/server/http/order-page";
import { requirePageShop } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/s/[shop]/orders/[id]/payment">) {
  const { shop } = await params;
  await requirePageShop(shop, "payments:receive");
  return (
    <OrderPage shop={shop} params={params}>
      {(id) => <ReceivePayment id={id} />}
    </OrderPage>
  );
}
