import "server-only";
import { createTRPCOptionsProxy } from "@trpc/tanstack-react-query";
import { cache } from "react";
import { makeQueryClient } from "@/shared/api/query-client";
import { appRouter } from "./root";

/** One client per request, so one employee's data never reaches another. */
export const getServerQueryClient = cache(makeQueryClient);

/** Same keys as the browser, but calls the router directly instead of over HTTP. */
export const trpc = createTRPCOptionsProxy({
  ctx: {},
  router: appRouter,
  queryClient: getServerQueryClient,
});
