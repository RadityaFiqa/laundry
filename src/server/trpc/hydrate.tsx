import "server-only";
import { dehydrate, HydrationBoundary, type QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { getServerQueryClient } from "./server";

/** Loads a screen's first data on the server, so it opens with content instead of a spinner. */
export async function Hydrate({
  load,
  children,
}: {
  load: (client: QueryClient) => Promise<unknown>[];
  children: ReactNode;
}) {
  const client = getServerQueryClient();
  await Promise.all(load(client));
  return <HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>;
}
