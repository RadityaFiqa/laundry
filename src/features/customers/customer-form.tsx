"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Phone, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { z } from "zod";
import type { customerDetailSchema } from "@/modules/customers/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatPhone } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { ToggleCard } from "@/shared/ui/choices";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ActionBar } from "@/shared/ui/screen";

type Values = { name: string; whatsapp: string; notes: string | null };

function Fields({ customer }: { customer?: Values }) {
  return (
    <>
      <Field
        label="Nama"
        name="name"
        icon={User}
        placeholder="Nama panggilan sudah cukup"
        defaultValue={customer?.name}
        autoComplete="off"
        maxLength={80}
        required
      />
      <Field
        label="Nomor WhatsApp"
        name="whatsapp"
        type="tel"
        icon={Phone}
        placeholder="0812-0000-0000"
        defaultValue={customer && formatPhone(customer.whatsapp)}
        autoComplete="off"
        required
      />
      <Field
        label="Catatan"
        name="notes"
        icon={Pencil}
        placeholder="Contoh: pewangi lembut"
        defaultValue={customer?.notes ?? ""}
        autoComplete="off"
        maxLength={200}
      />
    </>
  );
}
const read = (data: FormData) => ({
  name: String(data.get("name")),
  whatsapp: String(data.get("whatsapp")),
  notes: String(data.get("notes")),
});

/** Changed names and numbers also show on orders. */
function useRefreshCustomers() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: trpc.customers.pathKey() });
    queryClient.invalidateQueries({ queryKey: trpc.orders.pathKey() });
  };
}

export function NewCustomer() {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const refresh = useRefreshCustomers();
  const create = useMutation(
    trpc.customers.create.mutationOptions({
      onSuccess: ({ id }) => {
        refresh();
        router.replace(path(`/customers/${id}`));
      },
    }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={onSubmit((data) => create.mutate({ shop, ...read(data) }))}
    >
      <Fields />
      <FormError message={errorMessage(create.error)} />
      <ActionBar>
        <Button type="submit" disabled={create.isPending || create.isSuccess}>
          Simpan pelanggan
        </Button>
      </ActionBar>
    </form>
  );
}

function EditForm({
  customer,
  isOwner,
}: {
  customer: z.infer<typeof customerDetailSchema>;
  isOwner: boolean;
}) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const refresh = useRefreshCustomers();
  const [accepts, setAccepts] = useState(customer.acceptsReminders);
  const { id } = customer;
  const save = useMutation(
    trpc.customers.update.mutationOptions({
      onSuccess: () => {
        refresh();
        router.replace(path(`/customers/${id}`));
      },
    }),
  );
  const erase = useMutation(
    trpc.customers.erase.mutationOptions({
      onSuccess: () => {
        refresh();
        router.replace(path("/customers"));
      },
    }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={onSubmit((data) =>
        save.mutate({ shop, id, ...read(data), acceptsReminders: accepts }),
      )}
    >
      <Fields customer={customer} />
      <ToggleCard
        title="Boleh dikirimi pengingat"
        detail="Matikan bila pelanggan keberatan atau membalas STOP"
        checked={accepts}
        onChange={setAccepts}
      />
      <p className="font-medium text-[13px] text-text-muted">
        Pesan nota, siap diambil, dan selesai tetap dikirim.
      </p>
      <FormError message={errorMessage(save.error)} />
      {isOwner && (
        <div className="mt-auto flex flex-col gap-2 pb-3">
          <FormError message={errorMessage(erase.error)} />
          <ConfirmButton
            danger
            question={`Hapus data ${customer.name}? Nama, nomor, dan catatannya hilang dan tidak bisa dikembalikan. Notanya tetap ada untuk laporan.`}
            confirm="Hapus data"
            disabled={erase.isPending || erase.isSuccess}
            onConfirm={() => erase.mutate({ shop, id })}
          >
            Hapus data pelanggan
          </ConfirmButton>
          <p className="font-medium text-[13px] text-text-muted">
            Khusus Pemilik. Nama, nomor, dan catatan dihapus; nota tetap ada untuk laporan.
          </p>
        </div>
      )}
      <ActionBar>
        <Button type="submit" disabled={save.isPending || save.isSuccess || erase.isPending}>
          Simpan perubahan
        </Button>
      </ActionBar>
    </form>
  );
}

export function EditCustomer({ id, isOwner }: { id: string; isOwner: boolean }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const query = useQuery(trpc.customers.detail.queryOptions({ shop, id }));
  return query.data ? (
    <EditForm customer={query.data} isOwner={isOwner} />
  ) : (
    <LoadState query={query} loading="Memuat pelanggan..." />
  );
}
