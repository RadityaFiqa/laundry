import { OrderSaved } from "@/features/orders/order-saved";
import { OrderPage } from "@/server/http/order-page";
import { requirePageShop } from "@/server/http/session";

export default async function Page({ params }: PageProps<"/s/[shop]/orders/[id]/saved">) {
  const { shop } = await params;
  await requirePageShop(shop, "orders:create");
  return (
    <OrderPage shop={shop} params={params}>
      {(id) => <OrderSaved id={id} />}
    </OrderPage>
  );
}
