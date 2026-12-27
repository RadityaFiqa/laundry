import { notFound } from "next/navigation";
import { EnterQuantity } from "@/features/new-order/enter-quantity";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function WeightPage({ searchParams }: PageProps<"/orders/new/weight">) {
  await requirePageEmployee("orders:create");
  const query = await searchParams;
  const kind = query.package ? "package" : "service";
  const id = query[kind];
  if (typeof id !== "string") notFound();
  return (
    <Screen>
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.catalog.services.queryOptions()),
          client.prefetchQuery(trpc.promotions.packagesForSale.queryOptions()),
        ]}
      >
        <EnterQuantity kind={kind} id={id} />
      </Hydrate>
    </Screen>
  );
}
