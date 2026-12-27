import { MarkReady } from "@/features/orders/mark-ready";
import { OrderPage } from "@/server/http/order-page";
import { requirePageEmployee } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/orders/[id]/ready">) {
  const { role } = await requirePageEmployee();
  return (
    <OrderPage params={params}>
      {(id) => <MarkReady id={id} canMessage={role !== "operator"} />}
    </OrderPage>
  );
}
