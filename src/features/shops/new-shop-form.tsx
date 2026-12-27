"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MapPin, Phone, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Notice } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ActionBar } from "@/shared/ui/screen";

export function NewShopForm() {
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const create = useMutation(
    trpc.shops.create.mutationOptions({
      onSuccess: ({ code }) => {
        queryClient.invalidateQueries({ queryKey: trpc.shops.pathKey() });
        queryClient.invalidateQueries({ queryKey: trpc.orders.shops.queryKey() });
        router.replace(`/s/${code}/settings/hours`);
      },
    }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={onSubmit((data) => {
        const text = (key: string) => String(data.get(key));
        create.mutate({ name: text("name"), whatsapp: text("whatsapp"), address: text("address") });
      })}
    >
      <Field
        label="Nama cabang"
        name="name"
        placeholder="Contoh: Cabang Melati"
        icon={Store}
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
        label="Alamat"
        name="address"
        placeholder="Tampil di struk dan halaman lacak"
        icon={MapPin}
        maxLength={200}
      />
      <Notice>
        Layanan dan harga disalin dari cabang pertama. Harganya bisa diubah setelah ini. Berikutnya,
        isi jam bukanya.
      </Notice>
      <FormError message={errorMessage(create.error)} />
      <ActionBar>
        <Button type="submit" disabled={create.isPending || create.isSuccess}>
          Simpan cabang
        </Button>
      </ActionBar>
    </form>
  );
}
