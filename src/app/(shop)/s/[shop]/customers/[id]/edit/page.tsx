import { notFound } from "next/navigation";
import { z } from "zod";
import { EditCustomer } from "@/features/customers/customer-form";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function EditCustomerPage({
  params,
}: PageProps<"/s/[shop]/customers/[id]/edit">) {
  const { shop, id: value } = await params;
  const actor = await requirePageShop(shop, "customers:manage");
  const id = z.uuid().safeParse(value).data;
  if (!id) notFound();
  return (
    <Screen>
      <ScreenHeader title="Ubah pelanggan" back={`/s/${shop}/customers/${id}`} />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.customers.detail.queryOptions({ shop, id }))]}
      >
        <EditCustomer id={id} isOwner={actor.role === "owner"} />
      </Hydrate>
    </Screen>
  );
}
