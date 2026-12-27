import { ReceivePayment } from "@/features/orders/receive-payment";
import { OrderPage } from "@/server/http/order-page";
import { requirePageEmployee } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/orders/[id]/payment">) {
  await requirePageEmployee("payments:receive");
  return <OrderPage params={params}>{(id) => <ReceivePayment id={id} />}</OrderPage>;
}
