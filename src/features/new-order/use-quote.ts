"use client";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/shared/api/trpc";
import { type Draft, draftToQuote } from "./draft";

/** The server's own calculation for this draft. */
export function useQuote(draft: Draft | null | undefined) {
  const trpc = useTRPC();
  return useQuery(
    trpc.orders.quote.queryOptions(
      draft ? draftToQuote(draft) : { customerId: "", items: [], benefit: null },
      {
        enabled: Boolean(draft?.customer && draft.items.length > 0),
        placeholderData: (previous) => previous,
      },
    ),
  );
}
