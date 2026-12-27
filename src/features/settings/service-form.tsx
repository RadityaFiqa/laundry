"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Clock, Shirt } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Service } from "@/modules/catalog/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { ChoiceTiles, ToggleCard } from "@/shared/ui/choices";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { NumberField } from "@/shared/ui/number-field";
import { ActionBar } from "@/shared/ui/screen";

function Form({ current }: { current?: Service }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [unit, setUnit] = useState<Service["unit"]>(current?.unit ?? "kg");
  const [price, setPrice] = useState(current?.price ?? null);
  const [days, setDays] = useState(current?.turnaroundDays ?? null);
  const [isActive, setIsActive] = useState(current?.isActive ?? true);
  const onSuccess = () => {
    queryClient.invalidateQueries({ queryKey: trpc.catalog.pathKey() });
    router.replace(path("/settings/services"));
  };
  const create = useMutation(trpc.catalog.create.mutationOptions({ onSuccess }));
  const update = useMutation(trpc.catalog.update.mutationOptions({ onSuccess }));
  const active = current ? update : create;
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const name = String(new FormData(event.currentTarget).get("name"));
        const service = { name, unit, price: price ?? 0, turnaroundDays: days ?? 0, isActive };
        if (current) update.mutate({ shop, id: current.id, ...service });
        else create.mutate({ shop, ...service });
      }}
    >
      <Field
        label="Nama layanan"
        name="name"
        icon={Shirt}
        placeholder="Cuci setrika"
        defaultValue={current?.name}
        maxLength={40}
        autoComplete="off"
        required
      />
      <ChoiceTiles
        label="Dihitung per"
        value={unit}
        options={[
          { value: "kg", label: "Kilo" },
          { value: "piece", label: "Potong" },
          { value: "pair", label: "Pasang" },
        ]}
        onChange={setUnit}
      />
      <NumberField
        label="Harga"
        placeholder="Rp8.000"
        icon={Banknote}
        prefix="Rp"
        required
        value={price}
        onChange={setPrice}
        help="Hanya berlaku untuk nota berikutnya. Nota lama tidak berubah."
      />
      <NumberField
        label="Lama pengerjaan"
        placeholder="2"
        icon={Clock}
        suffix="hari"
        required
        value={days}
        onChange={setDays}
      />
      {current && (
        <ToggleCard
          title="Dijual"
          detail="Matikan supaya tidak muncul di nota baru"
          checked={isActive}
          onChange={setIsActive}
        />
      )}
      <FormError message={errorMessage(active.error)} />
      <ActionBar>
        <Button type="submit" disabled={active.isPending || active.isSuccess}>
          Simpan layanan
        </Button>
      </ActionBar>
    </form>
  );
}

export function ServiceForm({ id }: { id: string | null }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const query = useQuery({
    ...trpc.catalog.services.queryOptions({ shop }),
    enabled: id !== null,
  });
  if (id === null) return <Form />;
  if (!query.data) return <LoadState query={query} />;
  const current = query.data.find((service) => service.id === id);
  return current ? <Form current={current} /> : <p>Layanan tidak ditemukan.</p>;
}
