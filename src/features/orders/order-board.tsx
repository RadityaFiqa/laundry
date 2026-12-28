"use client";
import { useQuery } from "@tanstack/react-query";
import { ScanLine, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import type { OrderCard } from "@/modules/orders/contract";
import { useTRPC } from "@/shared/api/trpc";
import { cn } from "@/shared/lib/cn";
import { useShop } from "@/shared/lib/use-shop";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { Link } from "@/shared/ui/link";
import { OrderListItem } from "./order-list-item";

const GROUPS = {
  all: { label: "Semua", has: () => true },
  received: { label: "Diterima", has: (o: OrderCard) => o.status === "received" },
  processing: {
    label: "Diproses",
    has: (o: OrderCard) => o.status !== "received" && o.status !== "ready",
  },
  ready: { label: "Siap", has: (o: OrderCard) => o.status === "ready" },
};
type Group = keyof typeof GROUPS;

function List({
  title,
  orders,
  timeZone,
  now,
}: {
  title: string;
  orders: OrderCard[];
  timeZone: string;
  now: number;
}) {
  if (orders.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-[15px] text-text-muted">{title}</h2>
      <ul className="flex flex-col gap-2.5">
        {orders.map((order) => (
          <OrderListItem key={order.id} order={order} timeZone={timeZone} now={now} />
        ))}
      </ul>
    </section>
  );
}

function SearchResults({ query, timeZone, now }: { query: string; timeZone: string; now: number }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const results = useQuery(
    trpc.orders.search.queryOptions({ shop, query }, { placeholderData: (previous) => previous }),
  );
  if (!results.data) return <LoadState query={results} loading="Mencari..." />;
  if (results.data.length === 0)
    return <p className="text-[15px]">Tidak ada nota yang cocok. Periksa nomor atau namanya.</p>;
  return <List title="Hasil pencarian" orders={results.data} timeZone={timeZone} now={now} />;
}

export function OrderBoard({ renderedAt, canCreate }: { renderedAt: number; canCreate: boolean }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const board = useQuery(trpc.orders.board.queryOptions({ shop }, { refetchInterval: 20_000 }));
  const [group, setGroup] = useState<Group>("all");
  const [text, setText] = useState("");
  const query = useDeferredValue(text.trim());
  // Late orders are judged against the last load, so server and browser render the same.
  const now = Math.max(renderedAt, board.dataUpdatedAt);

  if (!board.data) return <LoadState query={board} loading="Memuat pesanan..." />;
  const { orders, timeZone } = board.data;
  // The server sorts by due time, so late orders are already on top.
  const shown = orders.filter(GROUPS[group].has);

  return (
    <>
      <div className="flex min-h-12 items-center gap-2.5 rounded-md border border-border-control bg-surface pl-3.5 text-text-muted focus-within:border-primary focus-within:ring-2 focus-within:ring-primary">
        <Search aria-hidden size={20} className="shrink-0" />
        <input
          type="search"
          aria-label="Cari nomor nota atau nama"
          placeholder="Nomor nota atau nama"
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="h-[46px] w-full min-w-0 bg-transparent text-base text-text outline-none placeholder:text-text-muted"
        />
        <Link
          href={path("/scan")}
          aria-label="Pindai label"
          className="grid size-12 shrink-0 place-items-center rounded-md text-primary-pressed"
        >
          <ScanLine aria-hidden size={24} />
        </Link>
      </div>
      <StaleNotice query={board} />
      {query ? (
        <SearchResults query={query} timeZone={timeZone} now={now} />
      ) : (
        <>
          <fieldset className="grid grid-cols-4 gap-2">
            <legend className="sr-only">Saring menurut status</legend>
            {(Object.keys(GROUPS) as Group[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={group === id}
                onClick={() => setGroup(id)}
                className={cn(
                  "flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-md border",
                  group === id
                    ? "border-primary bg-primary text-on-primary"
                    : "border-border bg-surface",
                )}
              >
                <span className="font-semibold text-lg tabular-nums leading-5">
                  {orders.filter(GROUPS[id].has).length}
                </span>
                <span className="font-medium text-[13px]">{GROUPS[id].label}</span>
              </button>
            ))}
          </fieldset>
          {shown.length === 0 && (
            <p className="py-4 text-[15px]">
              {orders.length === 0
                ? "Belum ada pesanan. Nota baru akan muncul di sini."
                : "Tidak ada pesanan di tahap ini."}
            </p>
          )}
          <List
            title="Perlu ditangani"
            orders={shown.filter((order) => order.status !== "ready")}
            timeZone={timeZone}
            now={now}
          />
          <List
            title="Siap diambil"
            orders={shown.filter((order) => order.status === "ready")}
            timeZone={timeZone}
            now={now}
          />
        </>
      )}
      {canCreate && (
        <div className="sticky bottom-[88px] z-10 mt-auto">
          <ButtonLink href={path("/orders/new")}>Nota baru</ButtonLink>
        </div>
      )}
    </>
  );
}
