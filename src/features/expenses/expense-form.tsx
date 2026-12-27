"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Pencil, Scale } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { METHOD_LABEL } from "@/features/payments/labels";
import type { ExpenseCategory } from "@/modules/expenses/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import type { Day } from "@/shared/lib/dates";
import { formatNumber } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { ChoiceTiles, SelectField } from "@/shared/ui/choices";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { NumberField } from "@/shared/ui/number-field";
import { ActionBar } from "@/shared/ui/screen";
import { EXPENSE_CATEGORY_LABEL } from "./labels";

/** Bought supplies that nobody counts, such as a stapler. */
const NOT_COUNTED = "none";

export function ExpenseForm({ today, back }: { today: Day; back: string }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const queryClient = useQueryClient();
  const supplies = useQuery(trpc.supplies.list.queryOptions({ shop }));
  const [id] = useState(() => crypto.randomUUID());
  const [category, setCategory] = useState<ExpenseCategory>("supplies");
  const [amount, setAmount] = useState<number | null>(null);
  const [supplyId, setSupplyId] = useState("");
  const [quantity, setQuantity] = useState<number | null>(null);
  const [method, setMethod] = useState<"cash" | "transfer">("cash");
  const record = useMutation(
    trpc.expenses.record.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries();
        router.replace(back);
      },
    }),
  );
  if (!supplies.data) return <LoadState query={supplies} />;
  const active = supplies.data.filter((item) => item.isActive);
  const buying = category === "supplies";
  const supply = buying ? active.find((item) => item.id === supplyId) : undefined;
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        record.mutate({
          shop,
          id,
          category,
          amount: amount ?? 0,
          spentOn: String(form.get("spentOn")),
          method,
          notes: String(form.get("notes")),
          purchase: supply ? { id: supply.id, quantity: quantity ?? 0 } : null,
        });
      }}
    >
      <ChoiceTiles
        label="Jenis"
        value={category}
        options={(Object.keys(EXPENSE_CATEGORY_LABEL) as ExpenseCategory[]).map((value) => ({
          value,
          label: EXPENSE_CATEGORY_LABEL[value],
        }))}
        onChange={setCategory}
      />
      <NumberField
        label="Jumlah uang"
        placeholder="Rp360.000"
        icon={Banknote}
        prefix="Rp"
        required
        value={amount}
        onChange={setAmount}
      />
      {buying && (
        <fieldset className="min-w-0 rounded-lg bg-surface-blue px-3.5 py-3">
          <legend className="sr-only">Bahan yang dibeli</legend>
          <p aria-hidden className="mb-2 font-semibold text-[15px]">
            Bahan yang dibeli
          </p>
          <div className="grid grid-cols-2 gap-2">
            <SelectField
              label="Bahan"
              value={supplyId}
              placeholder="Pilih bahan"
              options={[
                ...active.map((item) => ({ value: item.id, label: item.name })),
                { value: NOT_COUNTED, label: "Bahan lain" },
              ]}
              onChange={setSupplyId}
            />
            {supply && (
              <NumberField
                label="Banyaknya"
                placeholder="20"
                icon={Scale}
                suffix={supply.unit}
                decimals={2}
                required
                value={quantity}
                onChange={setQuantity}
              />
            )}
          </div>
          <p className="mt-2 font-medium text-[13px]">
            {supply
              ? quantity
                ? `Stok ${supply.name.toLowerCase()} otomatis bertambah ${formatNumber(quantity)} ${supply.unit}.`
                : `Isi berapa ${supply.unit} yang dibeli.`
              : supplyId === NOT_COUNTED
                ? "Tidak menambah stok. Tulis nama bahannya di catatan."
                : "Pilih bahan, supaya stoknya ikut bertambah."}
          </p>
        </fieldset>
      )}
      <Field label="Tanggal" name="spentOn" type="date" required max={today} defaultValue={today} />
      <ChoiceTiles
        label="Dibayar dengan"
        columns={2}
        value={method}
        options={(["cash", "transfer"] as const).map((value) => ({
          value,
          label: METHOD_LABEL[value],
        }))}
        onChange={setMethod}
      />
      <Field
        label={supply ? "Catatan (opsional)" : "Catatan"}
        name="notes"
        icon={Pencil}
        placeholder={supply ? "Nama toko, nomor kuitansi" : "Untuk apa, misalnya listrik Desember"}
        maxLength={120}
        autoComplete="off"
        required={!supply}
      />
      <FormError message={errorMessage(record.error)} />
      <ActionBar>
        <Button type="submit" disabled={record.isPending || record.isSuccess}>
          Simpan pengeluaran
        </Button>
      </ActionBar>
    </form>
  );
}
