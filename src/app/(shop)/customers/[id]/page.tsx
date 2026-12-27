import { notFound } from "next/navigation";
import { z } from "zod";
import { CustomerDetail } from "@/features/customers/customer-detail";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  await requirePageEmployee("customers:manage");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  return (
    <Screen>
      <ScreenHeader title="Pelanggan" back="/customers" />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.customers.detail.queryOptions({ id }))]}
      >
        <CustomerDetail id={id} />
      </Hydrate>
    </Screen>
  );
}
