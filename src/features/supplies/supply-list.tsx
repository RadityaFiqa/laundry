"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import type { Supply } from "@/modules/supplies/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatNumber } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { LinkRow } from "@/shared/ui/link-row";
import { NumberField } from "@/shared/ui/number-field";
import { ActionBar, Card } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";

const amountOf = (value: number, unit: string) => `${formatNumber(value)} ${unit}`;

function CountForm({ supplies, onDone }: { supplies: Supply[]; onDone: () => void }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [counts, setCounts] = useState<Record<string, number | null>>({});
  const save = useMutation(
    trpc.supplies.count.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.supplies.pathKey() });
        onDone();
      },
    }),
  );
  const filled = Object.entries(counts).flatMap(([id, onHand]) =>
    onHand === null || onHand === undefined ? [] : [{ id, onHand }],
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({ shop, counts: filled });
      }}
    >
      <p className="text-[15px]">Isi yang sudah Anda hitung. Yang kosong tidak berubah.</p>
      {supplies.map((item) => (
        <NumberField
          key={item.id}
          label={item.name}
          suffix={item.unit}
          decimals={2}
          placeholder={`Tercatat ${formatNumber(item.onHand)}`}
          value={counts[item.id] ?? null}
          onChange={(value) => setCounts({ ...counts, [item.id]: value })}
        />
      ))}
      <FormError message={errorMessage(save.error)} />
      <ActionBar>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onDone}>
            Batal
          </Button>
          <Button type="submit" disabled={filled.length === 0 || save.isPending}>
            Simpan sisa
          </Button>
        </div>
      </ActionBar>
    </form>
  );
}

export function SupplyList() {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const query = useQuery(trpc.supplies.list.queryOptions({ shop }));
  const [counting, setCounting] = useState(false);
  if (!query.data) return <LoadState query={query} loading="Memuat stok..." />;
  const active = query.data.filter((item) => item.isActive);
  const unused = query.data.filter((item) => !item.isActive);
  if (counting) return <CountForm supplies={active} onDone={() => setCounting(false)} />;
  const low = active.filter((item) => item.isLow);
  return (
    <>
      <StaleNotice query={query} />
      {low.map((item) => (
        <Notice key={item.id}>
          <p className="font-semibold text-[15px]">
            {item.name} {item.onHand > 0 ? "hampir habis" : "habis"}
          </p>
          Tinggal {amountOf(item.onHand, item.unit)}, batasnya{" "}
          {amountOf(item.lowStockThreshold, item.unit)}.
        </Notice>
      ))}
      {active.length === 0 ? (
        <p className="text-[15px]">
          Belum ada bahan. Tambahkan deterjen, pewangi, atau plastik supaya sisanya tercatat.
        </p>
      ) : (
        <Card flush>
          <ul>
            {active.map((item) => (
              <LinkRow
                key={item.id}
                href={path(`/supplies/${item.id}`)}
                title={
                  <>
                    <span className="mr-3">{item.name}</span>
                    {item.isLow && <StatusChip tone="alert">Hampir habis</StatusChip>}
                  </>
                }
                detail={`Batas ${amountOf(item.lowStockThreshold, item.unit)}`}
              >
                <span className="shrink-0 font-semibold text-lg tabular-nums">
                  {amountOf(item.onHand, item.unit)}
                </span>
              </LinkRow>
            ))}
          </ul>
        </Card>
      )}
      <ButtonLink size="md" variant="outline" href={path("/supplies/new")}>
        <Plus aria-hidden size={20} />
        Tambah jenis bahan
      </ButtonLink>
      <p className="font-medium text-[13px] text-text-muted">
        Hitung sisa bahan seminggu sekali, lalu perbarui di sini.
      </p>
      {unused.length > 0 && (
        <Card flush>
          <ul>
            {unused.map((item) => (
              <LinkRow
                key={item.id}
                href={path(`/supplies/${item.id}`)}
                title={item.name}
                detail="Tidak dipakai lagi"
              />
            ))}
          </ul>
        </Card>
      )}
      {active.length > 0 && (
        <ActionBar>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setCounting(true)}>
              Perbarui sisa
            </Button>
            <ButtonLink href={path("/expenses/new?back=supplies")}>Beli bahan</ButtonLink>
          </div>
        </ActionBar>
      )}
    </>
  );
}
