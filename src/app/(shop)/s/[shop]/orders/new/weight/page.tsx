import { notFound } from "next/navigation";
import { EnterQuantity } from "@/features/new-order/enter-quantity";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function WeightPage({
  params,
  searchParams,
}: PageProps<"/s/[shop]/orders/new/weight">) {
  const { shop } = await params;
  await requirePageShop(shop, "orders:create");
  const query = await searchParams;
  const kind = query.package ? "package" : "service";
  const id = query[kind];
  if (typeof id !== "string") notFound();
  return (
    <Screen>
      <Hydrate
        load={(client) => [
          client.prefetchQuery(trpc.catalog.services.queryOptions({ shop })),
          client.prefetchQuery(trpc.promotions.packagesForSale.queryOptions({ shop })),
        ]}
      >
        <EnterQuantity kind={kind} id={id} />
      </Hydrate>
    </Screen>
  );
}
