"use client";
import { useMutation } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PASSWORD_MIN_LENGTH } from "@/modules/identity/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { FormError, PasswordField } from "@/shared/ui/field";
import { ActionBar } from "@/shared/ui/screen";

export function ChangePasswordForm() {
  const trpc = useTRPC();
  const router = useRouter();
  const [mismatch, setMismatch] = useState(false);
  const change = useMutation(
    trpc.auth.changePassword.mutationOptions({ onSuccess: () => router.replace("/orders") }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(event) => {
        // Not a form action: that would empty both fields after a mistake.
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const password = String(form.get("password"));
        const same = password === form.get("repeat");
        setMismatch(!same);
        if (same) change.mutate({ password });
      }}
    >
      <p>Kata sandi dari Pemilik hanya sementara. Buat kata sandi yang hanya Anda yang tahu.</p>
      <PasswordField
        label="Kata sandi baru"
        name="password"
        placeholder="Minimal 10 huruf atau angka"
        icon={Lock}
        autoComplete="new-password"
        minLength={PASSWORD_MIN_LENGTH}
        help={`Minimal ${PASSWORD_MIN_LENGTH} huruf atau angka.`}
        required
      />
      <PasswordField
        label="Ulangi kata sandi baru"
        name="repeat"
        placeholder="Ketik sekali lagi"
        icon={Lock}
        autoComplete="new-password"
        required
      />
      <FormError message={mismatch ? "Kedua kata sandi belum sama." : errorMessage(change.error)} />
      <ActionBar>
        <Button type="submit" disabled={change.isPending}>
          Simpan kata sandi
        </Button>
      </ActionBar>
    </form>
  );
}
