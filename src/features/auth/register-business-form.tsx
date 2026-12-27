"use client";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Field, FormError } from "@/shared/ui/field";
import { Notice } from "@/shared/ui/notice";
import { onSubmit } from "@/shared/ui/on-submit";

export function RegisterBusinessForm() {
  const trpc = useTRPC();
  const register = useMutation(trpc.auth.registerBusiness.mutationOptions());

  if (register.isSuccess)
    return (
      <Notice title="Periksa email Anda">
        <p>
          Kami mengirim tautan ke {register.variables.email}. Buka tautan itu untuk membuat kata
          sandi dan mulai memakai LaundryKu.
        </p>
      </Notice>
    );
  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4"
      onSubmit={onSubmit((data) => {
        const text = (key: string) => String(data.get(key));
        register.mutate({
          businessName: text("businessName"),
          shop: { name: text("shopName"), whatsapp: text("whatsapp") },
          name: text("name"),
          email: text("email"),
        });
      })}
    >
      <Field label="Nama laundry" name="businessName" autoComplete="organization" required />
      <Field label="Nama cabang pertama" name="shopName" defaultValue="Pusat" required />
      <Field label="WhatsApp cabang" name="whatsapp" type="tel" inputMode="tel" required />
      <Field label="Nama Anda" name="name" autoComplete="name" required />
      <Field label="Email" name="email" type="email" autoComplete="username" required />
      <FormError message={errorMessage(register.error)} />
      <Button type="submit" disabled={register.isPending}>
        Daftarkan laundry
      </Button>
    </form>
  );
}
