"use client";
import { useMutation } from "@tanstack/react-query";
import { clearAllDrafts } from "@/features/new-order/draft";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/field";

export function LogoutButton() {
  const trpc = useTRPC();
  const logout = useMutation(
    trpc.auth.logout.mutationOptions({
      onSuccess: () => {
        clearAllDrafts();
        // A full load, so no screen or data of this person stays in memory for the next one.
        window.location.replace("/login");
      },
    }),
  );
  return (
    <>
      <Button
        size="md"
        variant="outline"
        disabled={logout.isPending || logout.isSuccess}
        onClick={() => logout.mutate()}
      >
        Keluar
      </Button>
      <FormError message={errorMessage(logout.error)} />
    </>
  );
}
