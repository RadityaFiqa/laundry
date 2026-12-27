import { HandOver } from "@/features/orders/hand-over";
import { OrderPage } from "@/server/http/order-page";
import { requirePageEmployee } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/orders/[id]/handover">) {
  await requirePageEmployee("payments:receive");
  return <OrderPage params={params}>{(id) => <HandOver id={id} />}</OrderPage>;
}
