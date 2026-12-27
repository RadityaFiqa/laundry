"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, MapPin, Phone, Store } from "lucide-react";
import type { ShopSettings } from "@/modules/shop/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatPhone } from "@/shared/lib/phone";
import { Button } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { ActionBar } from "@/shared/ui/screen";
import { SavedNote } from "./saved-note";

function Form({ shop }: { shop: ShopSettings }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const save = useMutation(
    trpc.shop.updateProfile.mutationOptions({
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
          name: text("name"),
          whatsapp: text("whatsapp"),
          address: text("address"),
          openingHours: text("openingHours"),
          shelves: text("shelves")
            .split(",")
            .map((shelf) => shelf.trim())
            .filter(Boolean),
        });
      }}
    >
      <Field
        label="Nama toko"
        name="name"
        placeholder="Laundry Bersih"
        icon={Store}
        defaultValue={shop.name}
        maxLength={40}
        required
      />
      <Field
        label="WhatsApp toko"
        name="whatsapp"
        placeholder="0812-0000-0000"
        type="tel"
        icon={Phone}
        defaultValue={formatPhone(shop.whatsapp)}
        required
        help="Dipakai tombol Chat laundry di halaman lacak, dan dicetak di struk."
      />
      <Field
        label="Alamat"
        name="address"
        placeholder="Jl. Melati No. 5"
        icon={MapPin}
        defaultValue={shop.address ?? ""}
        maxLength={200}
      />
      <Field
        label="Jam buka"
        name="openingHours"
        icon={Clock}
        placeholder="Setiap hari, 08.00 - 20.00"
        defaultValue={shop.openingHours ?? ""}
        maxLength={80}
      />
      <Field
        label="Rak"
        name="shelves"
        placeholder="A1, A2, B1"
        defaultValue={shop.shelves.join(", ")}
        required
        help="Pisahkan dengan koma, misalnya A1, A2, B1."
      />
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

export function ShopProfile() {
  const trpc = useTRPC();
  const query = useQuery(trpc.shop.settings.queryOptions());
  return query.data ? <Form shop={query.data} /> : <LoadState query={query} />;
}
