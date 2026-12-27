"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Supply } from "@/modules/supplies/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { ToggleCard } from "@/shared/ui/choices";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { NumberField } from "@/shared/ui/number-field";
import { ActionBar } from "@/shared/ui/screen";

function Form({ current }: { current?: Supply }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [threshold, setThreshold] = useState(current?.lowStockThreshold ?? null);
  const [isActive, setIsActive] = useState(current?.isActive ?? true);
  const save = useMutation(
    trpc.supplies.save.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.supplies.pathKey() });
        router.replace(path("/supplies"));
      },
    }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        save.mutate({
          shop,
          id: current?.id ?? null,
          name: String(form.get("name")),
          unit: String(form.get("unit")),
          lowStockThreshold: threshold ?? 0,
          isActive,
        });
      }}
    >
      <Field
        label="Nama bahan"
        name="name"
        icon={Package}
        placeholder="Deterjen cair"
        defaultValue={current?.name}
        maxLength={40}
        autoComplete="off"
        required
      />
      <Field
        label="Satuan"
        name="unit"
        placeholder="liter, lembar, atau buah"
        defaultValue={current?.unit}
        maxLength={15}
        autoComplete="off"
        required
      />
      <NumberField
        label="Beri tahu bila sisa"
        placeholder="5"
        icon={TriangleAlert}
        decimals={2}
        required
        value={threshold}
        onChange={setThreshold}
        help="Saat sisanya sampai di angka ini, bahan ditandai hampir habis."
      />
      {current && (
        <ToggleCard
          title="Masih dipakai"
          detail="Matikan bila bahan ini tidak dibeli lagi"
          checked={isActive}
          onChange={setIsActive}
        />
      )}
      <FormError message={errorMessage(save.error)} />
      <ActionBar>
        <Button type="submit" disabled={save.isPending || save.isSuccess}>
          Simpan bahan
        </Button>
      </ActionBar>
    </form>
  );
}

export function SupplyForm({ id }: { id: string | null }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const query = useQuery({
    ...trpc.supplies.list.queryOptions({ shop }),
    enabled: id !== null,
  });
  if (id === null) return <Form />;
  if (!query.data) return <LoadState query={query} />;
  const current = query.data.find((item) => item.id === id);
  return current ? <Form current={current} /> : <p>Bahan tidak ditemukan.</p>;
}
