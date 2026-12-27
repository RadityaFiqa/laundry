"use client";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/shared/api/trpc";
import { useShop } from "@/shared/lib/use-shop";
import { type Draft, draftToQuote } from "./draft";

/** The server's own calculation for this draft. */
export function useQuote(draft: Draft | null | undefined) {
  const { shop } = useShop();
  const trpc = useTRPC();
  return useQuery(
    trpc.orders.quote.queryOptions(
      {
        shop,
        ...(draft
          ? draftToQuote(draft)
          : { customerId: "", items: [], benefit: null, usePackages: true }),
      },
      {
        enabled: Boolean(draft?.customer && draft.items.length > 0),
        placeholderData: (previous) => previous,
      },
    ),
  );
}
