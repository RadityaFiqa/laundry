import { notFound } from "next/navigation";
import { z } from "zod";
import { PackageUsage } from "@/features/packages/package-usage";
import { requirePageShop } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

export default async function PackagePage({
  params,
}: PageProps<"/s/[shop]/customers/packages/[id]">) {
  const { shop, id: value } = await params;
  await requirePageShop(shop, "customers:manage");
  const id = z.uuid().safeParse(value).data;
  if (!id) notFound();
  return (
    <Screen>
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.packages.owned.queryOptions({ shop, id }))]}
      >
        <PackageUsage id={id} />
      </Hydrate>
    </Screen>
  );
}
