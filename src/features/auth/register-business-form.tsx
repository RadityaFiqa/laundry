"use client";
import { useMutation } from "@tanstack/react-query";
import { Mail, MapPin, Phone, Store, User } from "lucide-react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ActionBar } from "@/shared/ui/screen";
import { BackToLogin, SignInHint } from "./auth-footer";
import { NewPasswordField } from "./new-password-field";
import { News } from "./news";

export function RegisterBusinessForm() {
  const trpc = useTRPC();
  const register = useMutation(trpc.auth.register.mutationOptions());

  if (register.isSuccess)
    return (
      <div className="flex flex-1 flex-col gap-4">
        <News pose="waving" title="Periksa email Anda">
          Kami mengirim tautan ke {register.variables.email}. Buka tautan itu untuk mulai memakai
          LaundryKu. Tautan berlaku 30 menit.
        </News>
        <Notice>
          Belum masuk? Lihat folder spam, atau daftar sekali lagi setelah beberapa menit.
        </Notice>
        <ActionBar>
          <BackToLogin />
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
          shop: { name: text("shopName"), whatsapp: text("whatsapp") },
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
        label="Nama cabang pertama"
        name="shopName"
        placeholder="Contoh: Pusat"
        icon={MapPin}
        defaultValue="Pusat"
        maxLength={80}
        required
      />
      <Field
        label="WhatsApp cabang"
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
      <Notice>Kami kirim tautan ke email Anda untuk membuka laundry ini.</Notice>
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
