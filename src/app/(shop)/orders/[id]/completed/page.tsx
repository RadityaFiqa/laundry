import { OrderCompleted } from "@/features/orders/order-completed";
import { OrderPage } from "@/server/http/order-page";
import { requirePageEmployee } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/orders/[id]/completed">) {
  await requirePageEmployee("payments:receive");
  return <OrderPage params={params}>{(id) => <OrderCompleted id={id} />}</OrderPage>;
}
