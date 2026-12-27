"use client";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button, ButtonLink } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ActionBar } from "@/shared/ui/screen";
import { NewPasswordField } from "./new-password-field";
import { News } from "./news";

export function SetPasswordForm() {
  const trpc = useTRPC();
  const save = useMutation(trpc.auth.setPassword.mutationOptions());

  if (save.isSuccess)
    return (
      <div className="flex flex-1 flex-col gap-4">
        <News pose="happy" title="Kata sandi tersimpan">
          Masuk lagi dengan kata sandi baru. HP lain sudah dikeluarkan dari akun ini.
        </News>
        <ActionBar>
          <ButtonLink href="/login">Masuk</ButtonLink>
        </ActionBar>
      </div>
    );
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={onSubmit((data) =>
        save.mutate({
          token: window.location.hash.slice(1),
          password: String(data.get("password")),
        }),
      )}
    >
      <h2 className="font-bold text-2xl">Buat kata sandi baru</h2>
      <NewPasswordField label="Kata sandi baru" />
      <Notice>Semua HP yang sedang masuk ke akun ini akan keluar.</Notice>
      <FormError message={errorMessage(save.error)} />
      <ActionBar>
        <Button type="submit" disabled={save.isPending}>
          Simpan kata sandi
        </Button>
      </ActionBar>
    </form>
  );
}
