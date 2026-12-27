"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { clearDraft } from "@/features/new-order/draft";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/field";

export function LogoutButton() {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const logout = useMutation(
    trpc.auth.logout.mutationOptions({
      onSuccess: () => {
        queryClient.clear();
        // The draft holds a customer's name and number.
        clearDraft();
        router.replace("/login");
      },
    }),
  );
  return (
    <>
      <Button
        size="md"
        variant="outline"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        Keluar
      </Button>
      <FormError message={errorMessage(logout.error)} />
    </>
  );
}
