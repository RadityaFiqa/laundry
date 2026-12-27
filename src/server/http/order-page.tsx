import "server-only";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { z } from "zod";
import { Hydrate } from "@/server/trpc/hydrate";
import { trpc } from "@/server/trpc/server";
import { Screen } from "@/shared/ui/screen";

/** The frame shared by every screen about one order. */
export async function OrderPage({
  shop,
  params,
  children,
}: {
  shop: string;
  params: Promise<{ id: string }>;
  children: (id: string) => ReactNode;
}) {
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  return (
    <Screen>
      <Hydrate
        load={(client) => [client.prefetchQuery(trpc.orders.detail.queryOptions({ shop, id }))]}
      >
        {children(id)}
      </Hydrate>
    </Screen>
  );
}
