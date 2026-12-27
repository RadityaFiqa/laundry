"use client";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Field, FormError } from "@/shared/ui/field";
import { Notice } from "@/shared/ui/notice";
import { onSubmit } from "@/shared/ui/on-submit";

export function ForgotPasswordForm() {
  const trpc = useTRPC();
  const request = useMutation(trpc.auth.requestReset.mutationOptions());

  if (request.isSuccess)
    return (
      <Notice title="Periksa email Anda">
        <p>
          Bila {request.variables.email} terdaftar, tautannya sudah kami kirim. Tautan berlaku 30
          menit dan hanya bisa dipakai sekali.
        </p>
      </Notice>
    );
  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4"
      onSubmit={onSubmit((data) => request.mutate({ email: String(data.get("email")) }))}
    >
      <Field
        label="Email"
        name="email"
        type="email"
        placeholder="nama@contoh.com"
        autoComplete="username"
        required
      />
      <FormError message={errorMessage(request.error)} />
      <Button type="submit" disabled={request.isPending}>
        Kirim tautan
      </Button>
    </form>
  );
}
