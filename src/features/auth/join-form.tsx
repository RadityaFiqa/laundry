"use client";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Field, FormError } from "@/shared/ui/field";
import { Notice } from "@/shared/ui/notice";
import { onSubmit } from "@/shared/ui/on-submit";

export function JoinForm({ joinCode }: { joinCode: string }) {
  const trpc = useTRPC();
  const join = useMutation(trpc.auth.join.mutationOptions());

  if (join.isSuccess)
    return (
      <Notice title="Pendaftaran terkirim">
        <p>
          Beri tahu Pemilik untuk menyetujui akun Anda. Setelah itu, masuk dengan email dan kata
          sandi tadi.
        </p>
      </Notice>
    );
  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4"
      onSubmit={onSubmit((data) =>
        join.mutate({
          joinCode,
          name: String(data.get("name")),
          email: String(data.get("email")),
          password: String(data.get("password")),
        }),
      )}
    >
      <Field label="Nama" name="name" placeholder="Wati" autoComplete="name" required />
      <Field
        label="Email"
        name="email"
        type="email"
        placeholder="nama@contoh.com"
        autoComplete="username"
        required
      />
      <Field
        label="Kata sandi, minimal 10 karakter"
        name="password"
        placeholder="Minimal 10 huruf atau angka"
        type="password"
        autoComplete="new-password"
        minLength={10}
        required
      />
      <FormError message={errorMessage(join.error)} />
      <Button type="submit" disabled={join.isPending}>
        Daftar
      </Button>
    </form>
  );
}
