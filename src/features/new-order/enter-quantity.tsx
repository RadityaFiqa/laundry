"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTRPC } from "@/shared/api/trpc";
import {
  formatNumber,
  formatQuantity,
  formatRupiah,
  lineTotal,
  type Unit,
} from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { Keypad } from "@/shared/ui/keypad";
import { ActionBar, Card, ScreenHeader } from "@/shared/ui/screen";
import { type DraftItem, setItem, useDraft } from "./draft";

type Product = { id: string; name: string; unit: Unit; price: number };

function QuantityForm({
  product,
  kind,
  current,
}: {
  product: Product;
  kind: DraftItem["kind"];
  current: number;
}) {
  const { shop, path } = useShop();
  const router = useRouter();
  const [text, setText] = useState(current > 0 ? String(current).replace(".", ",") : "");
  const quantity = Number(text.replace(",", ".")) || 0;
  const isWeight = product.unit === "kg";
  const save = (value: number) => {
    setItem(shop, { kind, id: product.id, quantity: value });
    router.push(path("/orders/new"));
  };
  return (
    <>
      <Card className="flex flex-col gap-2">
        <div aria-live="polite">
          <p className="font-medium text-[13px] text-text-muted">{isWeight ? "Berat" : "Jumlah"}</p>
          <p className="font-bold text-[34px] tabular-nums leading-10">
            {text || "0"} {formatQuantity(1, product.unit).slice(2)}
          </p>
        </div>
        <div className="flex justify-between border-border border-t pt-2 text-[15px]">
          <span className="font-medium text-[13px] text-text-muted">
            {isWeight ? formatQuantity(quantity, "kg") : formatNumber(quantity)} x{" "}
            {formatRupiah(product.price)}
          </span>
          <span className="font-semibold tabular-nums">
            {formatRupiah(lineTotal(product.price, quantity))}
          </span>
        </div>
      </Card>
      <Keypad value={text} onChange={setText} extra={isWeight ? "," : null} maxLength={5} />
      {current > 0 && (
        <Button size="md" variant="danger" onClick={() => save(0)}>
          Hapus dari nota
        </Button>
      )}
      <ActionBar>
        <Button disabled={quantity <= 0} onClick={() => save(quantity)}>
          {isWeight ? "Simpan berat" : "Simpan jumlah"}
        </Button>
      </ActionBar>
    </>
  );
}

export function EnterQuantity({ kind, id }: { kind: DraftItem["kind"]; id: string }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const services = useQuery(trpc.catalog.services.queryOptions({ shop }));
  const packages = useQuery(trpc.promotions.packagesForSale.queryOptions({ shop }));
  const draft = useDraft();
  const product: Product | undefined =
    kind === "service"
      ? services.data?.find((item) => item.id === id && item.isActive)
      : packages.data
          ?.map((item) => ({ ...item, unit: "package" as const }))
          .find((p) => p.id === id);
  const query = kind === "service" ? services : packages;
  return (
    <>
      <ScreenHeader title={product?.name ?? "Isi jumlah"} back={path("/orders/new")} />
      {!query.data || draft === undefined ? (
        <LoadState query={query} />
      ) : product ? (
        <QuantityForm
          product={product}
          kind={kind}
          current={draft?.items.find((item) => item.id === id)?.quantity ?? 0}
        />
      ) : (
        <p>Layanan ini tidak dijual lagi. Kembali dan pilih yang lain.</p>
      )}
    </>
  );
}
