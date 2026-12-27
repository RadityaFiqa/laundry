"use client";
import { useMutation } from "@tanstack/react-query";
import { Lock } from "lucide-react";
import { useState } from "react";
import { PASSWORD_MIN_LENGTH } from "@/modules/identity/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/feedback";
import { FormError, PasswordField } from "@/shared/ui/field";
import { ActionBar } from "@/shared/ui/screen";

export function SecuritySettings() {
  const trpc = useTRPC();
  const [mismatch, setMismatch] = useState(false);
  const change = useMutation(trpc.auth.changeOwnPassword.mutationOptions());
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const element = event.currentTarget;
        const form = new FormData(element);
        const password = String(form.get("password"));
        const same = password === form.get("repeat");
        setMismatch(!same);
        if (same)
          change.mutate(
            { current: String(form.get("current")), password },
            { onSuccess: () => element.reset() },
          );
      }}
    >
      <Notice>
        Verifikasi 2 langkah aktif. HP hilang? Masuk dengan kode cadangan, atau minta Pemilik
        mengatur ulang verifikasi Anda.
      </Notice>
      <h2 className="font-semibold text-lg">Ganti kata sandi</h2>
      <PasswordField
        label="Kata sandi sekarang"
        name="current"
        placeholder="Yang Anda pakai sekarang"
        icon={Lock}
        autoComplete="current-password"
        required
      />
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
      <p role="status" className="text-[15px] empty:hidden">
        {change.isSuccess && "Kata sandi sudah diganti. HP lain yang memakai akun ini keluar."}
      </p>
      <ActionBar>
        <Button type="submit" disabled={change.isPending}>
          Simpan kata sandi
        </Button>
      </ActionBar>
    </form>
  );
}
