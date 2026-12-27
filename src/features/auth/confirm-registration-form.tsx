"use client";
import { useMutation } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { FormError, PasswordField } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ActionBar } from "@/shared/ui/screen";
import { News } from "./news";

export function ConfirmRegistrationForm() {
  const trpc = useTRPC();
  const router = useRouter();
  const confirm = useMutation(
    trpc.auth.confirmRegistration.mutationOptions({ onSuccess: () => router.replace("/") }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={onSubmit((data) =>
        confirm.mutate({
          token: window.location.hash.slice(1),
          password: String(data.get("password")),
        }),
      )}
    >
      <News pose="celebrating" title="Satu langkah lagi">
        Masukkan kata sandi yang tadi Anda buat saat mendaftar.
      </News>
      <PasswordField
        label="Kata sandi"
        name="password"
        placeholder="Kata sandi Anda"
        icon={Lock}
        autoComplete="current-password"
        required
      />
      <FormError message={errorMessage(confirm.error)} />
      <ActionBar>
        <Button type="submit" disabled={confirm.isPending || confirm.isSuccess}>
          Buka laundry saya
        </Button>
      </ActionBar>
    </form>
  );
}
