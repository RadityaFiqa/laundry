"use client";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Field, FormError } from "@/shared/ui/field";
import { Notice } from "@/shared/ui/notice";
import { onSubmit } from "@/shared/ui/on-submit";

export function SetPasswordForm() {
  const trpc = useTRPC();
  const save = useMutation(trpc.auth.setPassword.mutationOptions());

  if (save.isSuccess)
    return (
      <Notice title="Kata sandi tersimpan">
        <Link href="/login" className="font-semibold text-primary">
          Masuk dengan kata sandi baru
        </Link>
      </Notice>
    );
  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4"
      onSubmit={onSubmit((data) =>
        save.mutate({
          token: window.location.hash.slice(1),
          password: String(data.get("password")),
        }),
      )}
    >
      <Field
        label="Kata sandi, minimal 10 karakter"
        name="password"
        placeholder="Minimal 10 huruf atau angka"
        type="password"
        autoComplete="new-password"
        minLength={10}
        required
      />
      <p className="text-[13px] text-text-muted">
        Semua HP yang sedang masuk ke akun ini akan keluar.
      </p>
      <FormError message={errorMessage(save.error)} />
      <Button type="submit" disabled={save.isPending}>
        Simpan kata sandi
      </Button>
    </form>
  );
}
