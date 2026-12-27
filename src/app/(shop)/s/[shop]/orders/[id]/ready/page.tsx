import { MarkReady } from "@/features/orders/mark-ready";
import { OrderPage } from "@/server/http/order-page";
import { requirePageShop } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/s/[shop]/orders/[id]/ready">) {
  const { shop } = await params;
  const { role } = await requirePageShop(shop);
  return (
    <OrderPage shop={shop} params={params}>
      {(id) => <MarkReady id={id} canMessage={role !== "operator"} />}
    </OrderPage>
  );
}
