"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ShopSettings } from "@/modules/shop/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ActionBar } from "@/shared/ui/screen";
import { SavedNote } from "./saved-note";

const MESSAGES = [
  { name: "messageSaved", label: "Nota tersimpan" },
  { name: "messageReady", label: "Siap diambil" },
  { name: "messageCompleted", label: "Selesai, dengan tautan feedback" },
] as const;

function Form({ shop }: { shop: ShopSettings }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const save = useMutation(
    trpc.shop.updateMessages.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.shop.pathKey() }),
    }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const text = (name: string) => String(form.get(name));
        save.mutate({
          messageSaved: text("messageSaved"),
          messageReady: text("messageReady"),
          messageCompleted: text("messageCompleted"),
        });
      }}
    >
      <Notice>
        Kata dalam kurung diganti otomatis: {"{nama}"} nama pelanggan, {"{toko}"} nama toko,{" "}
        {"{nota}"} nomor nota, {"{total}"} total, {"{bayar}"} sisa atau lunas, {"{siap}"} perkiraan
        siap, {"{tautan}"} halaman lacak atau feedback, {"{promo}"} diskon feedback.
      </Notice>
      {MESSAGES.map(({ name, label }) => (
        <label key={name} className="flex flex-col gap-1.5 font-semibold text-[15px]">
          {label}
          <textarea
            name={name}
            rows={5}
            maxLength={700}
            defaultValue={shop[name]}
            className="rounded-md border border-border-control bg-surface p-3.5 font-normal text-base"
          />
        </label>
      ))}
      <p className="font-medium text-[13px] text-text-muted">
        Kosongkan sebuah pesan untuk kembali ke teks bawaan.
      </p>
      <FormError message={errorMessage(save.error)} />
      <SavedNote show={save.isSuccess} />
      <ActionBar>
        <Button type="submit" disabled={save.isPending}>
          Simpan
        </Button>
      </ActionBar>
    </form>
  );
}

export function MessageSettings() {
  const trpc = useTRPC();
  const query = useQuery(trpc.shop.settings.queryOptions());
  return query.data ? <Form shop={query.data} /> : <LoadState query={query} />;
}
