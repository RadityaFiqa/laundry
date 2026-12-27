"use client";
import { useMutation } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ActionBar } from "@/shared/ui/screen";
import { BackToLogin } from "./auth-footer";
import { News } from "./news";

export function ForgotPasswordForm() {
  const trpc = useTRPC();
  const request = useMutation(trpc.auth.requestReset.mutationOptions());

  if (request.isSuccess)
    return (
      <div className="flex flex-1 flex-col gap-4">
        <News pose="waving" title="Periksa email Anda">
          Bila {request.variables.email} terdaftar, tautannya sudah kami kirim. Tautan berlaku 30
          menit dan hanya bisa dipakai sekali.
        </News>
        <Notice>Belum masuk? Lihat folder spam, atau coba lagi setelah beberapa menit.</Notice>
        <ActionBar>
          <BackToLogin />
        </ActionBar>
      </div>
    );
  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={onSubmit((data) => request.mutate({ email: String(data.get("email")) }))}
    >
      <News pose="confused" title="Lupa kata sandi?">
        Isi email akun Anda. Kami kirim tautan untuk membuat kata sandi baru.
      </News>
      <Field
        label="Email"
        name="email"
        type="email"
        placeholder="nama@contoh.id"
        icon={Mail}
        autoComplete="username"
        required
      />
      <Notice>Tidak bisa membuka email? Minta Pemilik membuatkan tautan.</Notice>
      <FormError message={errorMessage(request.error)} />
      <ActionBar>
        <Button type="submit" disabled={request.isPending}>
          Kirim tautan
        </Button>
      </ActionBar>
    </form>
  );
}
