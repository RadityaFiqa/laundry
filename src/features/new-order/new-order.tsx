"use client";
import { useQuery } from "@tanstack/react-query";
import { Package, User } from "lucide-react";
import { useTRPC } from "@/shared/api/trpc";
import { cn } from "@/shared/lib/cn";
import {
  formatNumber,
  formatQuantity,
  formatRupiah,
  formatShortDate,
  lineTotal,
  unitLabel,
} from "@/shared/lib/format";
import { formatPhone } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { Button, ButtonLink } from "@/shared/ui/button";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { LoadState } from "@/shared/ui/feedback";
import { Link } from "@/shared/ui/link";
import { ActionBar, Card } from "@/shared/ui/screen";
import { clearDraft, useDraft } from "./draft";
import { useQuote } from "./use-quote";

type Tile = {
  id: string;
  kind: "service" | "package";
  name: string;
  priceText: string;
  quantity: number;
  quantityText: string;
};

function Tiles({ title, tiles }: { title: string; tiles: Tile[] }) {
  const { path } = useShop();
  if (tiles.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-lg">{title}</h2>
      <ul className="grid grid-cols-2 gap-2">
        {tiles.map((tile) => (
          <li key={tile.id}>
            <Link
              href={path(`/orders/new/weight?${tile.kind}=${tile.id}`)}
              className={cn(
                "flex h-full min-h-[84px] flex-col justify-between gap-2 rounded-lg px-3 py-2.5",
                tile.quantity > 0
                  ? "border-2 border-primary bg-surface-blue"
                  : "border border-border bg-surface",
              )}
            >
              <span className="flex justify-between gap-2">
                <span className="font-semibold text-[15px]">{tile.name}</span>
                {tile.quantity > 0 && (
                  <span className="shrink-0 font-bold text-[13px] text-primary-pressed">
                    {tile.quantityText}
                  </span>
                )}
              </span>
              <span className="font-medium text-[13px] text-text-muted">{tile.priceText}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function NewOrder() {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const services = useQuery(trpc.catalog.services.queryOptions({ shop }));
  const packages = useQuery(trpc.packages.forSale.queryOptions({ shop }));
  const draft = useDraft();
  const quote = useQuote(draft);
  const customerId = draft?.customer?.id ?? "";
  const owned = useQuery(
    trpc.customers.usablePackages.queryOptions(
      { shop, id: customerId },
      { enabled: customerId !== "" },
    ),
  );
  if (!services.data) return <LoadState query={services} loading="Memuat layanan..." />;
  if (!packages.data) return <LoadState query={packages} loading="Memuat layanan..." />;

  const quantityOf = (id: string) => draft?.items.find((item) => item.id === id)?.quantity ?? 0;
  const active = services.data.filter((service) => service.isActive);
  const toTile = (service: (typeof active)[number]): Tile => {
    const quantity = quantityOf(service.id);
    return {
      id: service.id,
      kind: "service",
      name: service.name,
      priceText:
        draft?.usePackages && owned.data?.some((item) => item.serviceId === service.id)
          ? "Pakai paket"
          : `${formatRupiah(service.price)} per ${unitLabel(service.unit)}`,
      quantity,
      quantityText: service.unit === "kg" ? formatQuantity(quantity, "kg") : formatNumber(quantity),
    };
  };
  const packageTiles = packages.data.map(
    (item): Tile => ({
      id: item.id,
      kind: "package",
      name: item.name,
      priceText: formatRupiah(item.price),
      quantity: quantityOf(item.id),
      quantityText: formatNumber(quantityOf(item.id)),
    }),
  );
  const prices = new Map([...active, ...packages.data].map((item) => [item.id, item.price]));
  const chosen = (draft?.items ?? []).filter((item) => prices.has(item.id));
  // The server knows the packages. Until it answers, the sum of the prices is shown.
  const priced = customerId && chosen.length > 0 && !quote.isPlaceholderData ? quote.data : null;
  const byPackage = priced?.packages.reduce((sum, plan) => sum + plan.used * 10, 0) ?? 0;
  const sum = chosen.reduce(
    (total, item) => total + lineTotal(prices.get(item.id) ?? 0, item.quantity),
    0,
  );
  const customer = draft?.customer;

  return (
    <>
      <Card flush className="overflow-hidden">
        <Link
          href={path("/orders/new/customer")}
          className="flex min-h-[72px] items-center gap-3 py-3"
        >
          <User aria-hidden size={20} className="shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-[15px]">
              {customer?.name ?? "Pilih pelanggan"}
            </span>
            <span className="block font-medium text-[13px] text-text-muted">
              {customer ? formatPhone(customer.whatsapp) : "Cari atau tambah baru"}
            </span>
          </span>
          <span className="font-medium text-[13px] text-primary-pressed">
            {customer ? "Ganti" : "Pilih"}
          </span>
        </Link>
        {customer &&
          owned.data?.map((item) => (
            <p
              key={item.id}
              className="-mx-3.5 flex min-h-11 items-center gap-2.5 border-border border-t bg-surface-blue px-3.5 py-2"
            >
              <Package aria-hidden size={20} className="shrink-0 text-primary" />
              <span className="min-w-0 flex-1 font-semibold text-[15px]">
                {item.name}, sisa {formatQuantity(item.remaining, "kg")}
              </span>
              <span className="shrink-0 font-medium text-[13px]">
                sampai {formatShortDate(item.expiresOn)}
              </span>
            </p>
          ))}
      </Card>
      {active.length === 0 && (
        <p className="text-[15px]">Belum ada layanan. Pemilik menambahkannya di Pengaturan.</p>
      )}
      <Tiles
        title="Kiloan"
        tiles={[...active.filter((item) => item.unit === "kg").map(toTile), ...packageTiles]}
      />
      <Tiles title="Satuan" tiles={active.filter((item) => item.unit !== "kg").map(toTile)} />
      {draft && (draft.items.length > 0 || customer) && (
        <ConfirmButton
          question="Kosongkan nota ini dan mulai dari awal?"
          confirm="Kosongkan"
          onConfirm={() => clearDraft(shop)}
        >
          Kosongkan nota
        </ConfirmButton>
      )}
      <ActionBar>
        <div className="flex items-center justify-between gap-3">
          <div className="font-medium text-[13px]">
            <p className="text-text-muted">{chosen.length} layanan</p>
            {byPackage > 0 && (
              <p className="text-primary-pressed">
                {formatQuantity(Math.round(byPackage) / 10, "kg")} dari paket
              </p>
            )}
          </div>
          <p className="font-bold text-[34px] tabular-nums leading-10">
            {formatRupiah(priced ? priced.total : sum)}
          </p>
        </div>
        {chosen.length === 0 ? (
          <Button disabled>Periksa nota</Button>
        ) : (
          <ButtonLink
            href={customer ? path("/orders/new/review") : path("/orders/new/customer?next=review")}
          >
            {customer ? "Periksa nota" : "Pilih pelanggan"}
          </ButtonLink>
        )}
      </ActionBar>
    </>
  );
}
