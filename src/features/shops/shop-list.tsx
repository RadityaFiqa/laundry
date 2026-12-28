"use client";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { useTRPC } from "@/shared/api/trpc";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { Link } from "@/shared/ui/link";
import { workloadText } from "./labels";

export function ShopList() {
  const trpc = useTRPC();
  const shops = useQuery(trpc.orders.shops.queryOptions());
  if (!shops.data) return <LoadState query={shops} loading="Memuat cabang..." />;
  if (shops.data.length === 0)
    return <p>Anda belum ditempatkan di cabang mana pun. Hubungi Pemilik.</p>;
  return (
    <>
      <StaleNotice query={shops} />
      <ul className="flex flex-col gap-2.5">
        {shops.data.map((shop) => (
          <li key={shop.code}>
            <Link
              href={`/s/${shop.code}/orders`}
              className="flex min-h-[68px] items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3.5 py-2"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold text-[15px]">{shop.name}</span>
                <span className="block font-medium text-[13px] text-text-muted">
                  {workloadText(shop)}
                </span>
              </span>
              <ChevronRight aria-hidden size={20} className="shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
      <Notice>Pelanggan, paket, stok, dan uang tiap cabang terpisah.</Notice>
    </>
  );
}
