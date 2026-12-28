"use client";
import { useMutation } from "@tanstack/react-query";
import { Mail, Phone, Store, User } from "lucide-react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button, ButtonLink } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ActionBar } from "@/shared/ui/screen";
import { SignInHint } from "./auth-footer";
import { NewPasswordField } from "./new-password-field";
import { News } from "./news";

export function RegisterBusinessForm() {
  const trpc = useTRPC();
  const register = useMutation(trpc.auth.register.mutationOptions());

  if (register.isSuccess)
    return (
      <div className="flex flex-1 flex-col gap-4">
        <News pose="celebrating" title="Terima kasih sudah mendaftar">
          Masuk dengan email dan kata sandi yang baru Anda buat. Kabarnya juga kami kirim ke{" "}
          {register.variables.email}.
        </News>
        <Notice>
          Tidak bisa masuk? Mungkin email ini sudah punya akun. Pakai Lupa kata sandi di halaman
          masuk.
        </Notice>
        <ActionBar>
          <ButtonLink href="/login">Masuk</ButtonLink>
        </ActionBar>
      </div>
    );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={onSubmit((data) => {
        const text = (key: string) => String(data.get(key));
        register.mutate({
          businessName: text("businessName"),
          whatsapp: text("whatsapp"),
          name: text("name"),
          email: text("email"),
          password: text("password"),
        });
      })}
    >
      <p className="font-medium text-[13px] text-text-muted">
        Anda menjadi Pemilik. Karyawan bergabung lewat tautan yang Anda bagikan.
      </p>
      <Field
        label="Nama laundry"
        name="businessName"
        placeholder="Contoh: Bersih Jaya"
        icon={Store}
        autoComplete="organization"
        maxLength={80}
        required
      />
      <Field
        label="WhatsApp laundry"
        name="whatsapp"
        placeholder="0812-0000-0000"
        icon={Phone}
        type="tel"
        required
      />
      <Field
        label="Nama Anda"
        name="name"
        placeholder="Contoh: Raka"
        icon={User}
        autoComplete="name"
        maxLength={80}
        required
      />
      <Field
        label="Email"
        name="email"
        type="email"
        placeholder="nama@contoh.id"
        icon={Mail}
        autoComplete="username"
        required
      />
      <NewPasswordField />
      <FormError message={errorMessage(register.error)} />
      <ActionBar>
        <Button type="submit" disabled={register.isPending}>
          Daftarkan laundry
        </Button>
        <SignInHint />
      </ActionBar>
    </form>
  );
}
