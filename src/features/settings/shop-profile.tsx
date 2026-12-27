"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Phone, Store } from "lucide-react";
import { useState } from "react";
import { TIME_ZONE_LABEL } from "@/features/shops/labels";
import { type ShopSettings, timeZoneSchema } from "@/modules/shops/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatPhone } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { SelectField } from "@/shared/ui/choices";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { ActionBar } from "@/shared/ui/screen";
import { SavedNote } from "./saved-note";

function Form({ code, shop }: { code: string; shop: ShopSettings }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [timeZone, setTimeZone] = useState(
    timeZoneSchema.catch("Asia/Jakarta").parse(shop.timeZone),
  );
  const save = useMutation(
    trpc.shops.updateProfile.mutationOptions({
      onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.shops.pathKey() }),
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
          shop: code,
          profile: {
            name: text("name"),
            whatsapp: text("whatsapp"),
            address: text("address"),
            timeZone,
            shelves: text("shelves")
              .split(",")
              .map((shelf) => shelf.trim())
              .filter(Boolean),
          },
        });
      }}
    >
      <Field
        label="Nama cabang"
        name="name"
        placeholder="Contoh: Cabang Melati"
        icon={Store}
        defaultValue={shop.name}
        maxLength={80}
        required
      />
      <Field
        label="WhatsApp cabang"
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
      <SelectField
        label="Zona waktu"
        value={timeZone}
        onChange={(value) => setTimeZone(timeZoneSchema.parse(value))}
        options={timeZoneSchema.options.map((value) => ({ value, label: TIME_ZONE_LABEL[value] }))}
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
  const { shop } = useShop();
  const trpc = useTRPC();
  const query = useQuery(trpc.shops.settings.queryOptions({ shop }));
  return query.data ? <Form code={shop} shop={query.data} /> : <LoadState query={query} />;
}
