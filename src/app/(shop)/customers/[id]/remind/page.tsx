import { notFound } from "next/navigation";
import { z } from "zod";
import { RemindCustomer } from "@/features/customers/remind-customer";
import { requirePageEmployee } from "@/server/http/session";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function RemindPage({ params }: PageProps<"/customers/[id]/remind">) {
  await requirePageEmployee("customers:manage");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  return (
    <Screen>
      <ScreenHeader title="Ingatkan pelanggan" back="/customers?show=lapsed" />
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.customers.reminder.queryOptions({ id }))]}
      >
        <RemindCustomer id={id} />
      </Hydrate>
    </Screen>
  );
}
