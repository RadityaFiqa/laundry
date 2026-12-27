import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { isRefusal, isSignedOut } from "./errors";

function onError(error: Error) {
  if (typeof window !== "undefined" && isSignedOut(error)) window.location.assign("/login");
}

export function makeQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      // By default React Query waits silently while offline. A cashier has to see what is wrong.
      queries: {
        networkMode: "always",
        staleTime: 10_000,
        retry: (count, error) => count < 2 && !isRefusal(error),
      },
      // A write is repeated only by the cashier, who can see what happened.
      mutations: { retry: false, networkMode: "always" },
    },
  });
}
