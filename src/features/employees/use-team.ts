"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/shared/api/trpc";

export function useTeam() {
  return useQuery(useTRPC().employees.team.queryOptions());
}

/** Reloads the list, also after a refusal: another owner may have acted first. */
export function useTeamRefresh() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: trpc.employees.pathKey() });
}
