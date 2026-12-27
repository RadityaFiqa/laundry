import { OrderSaved } from "@/features/orders/order-saved";
import { OrderPage } from "@/server/http/order-page";
import { requirePageEmployee } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/orders/[id]/saved">) {
  await requirePageEmployee("orders:create");
  return <OrderPage params={params}>{(id) => <OrderSaved id={id} />}</OrderPage>;
}
