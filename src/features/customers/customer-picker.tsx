"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Phone, Search, User } from "lucide-react";
import { useDeferredValue, useState } from "react";
import type { Customer } from "@/modules/customers/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatPhone } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { ActionBar, Card } from "@/shared/ui/screen";

/** Finds a customer, or registers a new one. */
export function CustomerPicker({ onChoose }: { onChoose: (customer: Customer) => void }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const [text, setText] = useState("");
  const query = useDeferredValue(text.trim());
  const matches = useQuery(
    trpc.customers.search.queryOptions(
      { shop, query },
      { placeholderData: (previous) => previous },
    ),
  );
  const create = useMutation(trpc.customers.create.mutationOptions({ onSuccess: onChoose }));

  return (
    <>
      <Field
        label="Cari pelanggan"
        type="search"
        icon={Search}
        placeholder="Nama atau nomor"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {!matches.data ? (
        <LoadState query={matches} loading="Mencari..." />
      ) : matches.data.length === 0 ? (
        <p className="text-[15px] text-text-muted">
          {query ? "Tidak ada yang cocok. Tambahkan di bawah." : "Belum ada pelanggan."}
        </p>
      ) : (
        <Card flush>
          <ul aria-label="Hasil pencarian">
            {matches.data.map((customer) => (
              <li key={customer.id} className="border-border border-b last:border-b-0">
                <button
                  type="button"
                  className="flex min-h-[62px] w-full cursor-pointer items-center justify-between gap-3 text-left"
                  onClick={() => onChoose(customer)}
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-[15px]">{customer.name}</span>
                    <span className="block font-medium text-[13px] text-text-muted">
                      {formatPhone(customer.whatsapp)}
                    </span>
                  </span>
                  <span className="shrink-0 font-medium text-[13px] text-text-muted">
                    {customer.orderCount} nota
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <form
        className="flex flex-1 flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          create.mutate({
            shop,
            name: String(form.get("name")),
            whatsapp: String(form.get("whatsapp")),
          });
        }}
      >
        <h2 className="font-semibold text-lg">Pelanggan baru</h2>
        <Field
          label="Nama"
          name="name"
          icon={User}
          placeholder="Nama panggilan sudah cukup"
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
          autoComplete="off"
          help="Dipakai untuk mengirim nota dan kabar cucian siap."
          required
        />
        <FormError message={errorMessage(create.error)} />
        <ActionBar>
          <Button type="submit" disabled={create.isPending}>
            Simpan pelanggan
          </Button>
        </ActionBar>
      </form>
    </>
  );
}
