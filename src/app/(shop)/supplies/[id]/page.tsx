import { SupplyForm } from "@/features/supplies/supply-form";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page({ params }: PageProps<"/supplies/[id]">) {
  await requirePageEmployee("supplies:manage");
  const { id } = await params;
  return (
    <Screen>
      <ScreenHeader title="Ubah bahan" back="/supplies" />
      <Hydrate load={(client) => [client.prefetchQuery(trpc.supplies.list.queryOptions())]}>
        <SupplyForm id={id} />
      </Hydrate>
    </Screen>
  );
}
