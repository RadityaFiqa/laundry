"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { Field, FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";

export function ShopList({ canManage }: { canManage: boolean }) {
  const trpc = useTRPC();
  const shops = useQuery(trpc.shops.list.queryOptions());
  if (!shops.data)
    return shops.isError ? (
      <p role="alert">{errorMessage(shops.error)}</p>
    ) : (
      <p className="text-text-muted">Memuat cabang...</p>
    );
  return (
    <>
      {shops.data.length === 0 && (
        <p>Anda belum ditempatkan di cabang mana pun. Hubungi Pemilik.</p>
      )}
      <ul className="flex flex-col gap-2.5">
        {shops.data.map((shop) => (
          <li key={shop.code}>
            <Link
              href={`/s/${shop.code}/orders`}
              className="flex h-14 items-center justify-between rounded-lg border border-border bg-surface px-3.5 font-semibold"
            >
              {shop.name}
              <ChevronRight size={20} aria-hidden />
            </Link>
            {canManage && (
              <Link
                href={`/s/${shop.code}/settings/hours`}
                className="flex h-11 items-center px-3.5 font-semibold text-[15px] text-primary"
              >
                Atur jam buka
              </Link>
            )}
          </li>
        ))}
      </ul>
      {canManage && <AddShop />}
    </>
  );
}

function AddShop() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const create = useMutation(
    trpc.shops.create.mutationOptions({
      onSuccess: () => queryClient.invalidateQueries({ queryKey: trpc.shops.pathKey() }),
    }),
  );
  return (
    <form
      className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4"
      onSubmit={onSubmit((data) =>
        create.mutate({ name: String(data.get("name")), whatsapp: String(data.get("whatsapp")) }),
      )}
    >
      <h2 className="font-bold text-lg">Tambah cabang</h2>
      <Field label="Nama cabang" name="name" placeholder="Cabang Melati" required />
      <Field
        label="WhatsApp cabang"
        name="whatsapp"
        placeholder="0812-0000-0000"
        type="tel"
        inputMode="tel"
        required
      />
      <p className="text-[13px] text-text-muted">
        Layanan dan harga disalin dari cabang pertama, lalu bisa diubah.
      </p>
      <FormError message={errorMessage(create.error)} />
      <Button type="submit" disabled={create.isPending}>
        Tambah cabang
      </Button>
    </form>
  );
}
