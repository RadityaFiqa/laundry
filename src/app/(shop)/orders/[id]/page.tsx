import { OrderDetail } from "@/features/orders/order-detail";
import { OrderPage } from "@/server/http/order-page";
import { requirePageEmployee } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/orders/[id]">) {
  const { role } = await requirePageEmployee();
  return (
    <OrderPage params={params}>
      {(id) => <OrderDetail id={id} role={role} renderedAt={Date.now()} />}
    </OrderPage>
  );
}
