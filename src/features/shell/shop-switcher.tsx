"use client";
import { useQuery } from "@tanstack/react-query";
import { ChartColumn, Check, ChevronsUpDown, Plus } from "lucide-react";
import { useRef } from "react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { cn } from "@/shared/lib/cn";
import { Link } from "@/shared/ui/link";

const ROW = "flex min-h-14 items-center gap-3 rounded-md px-3 font-semibold text-base";

/** The branch that is open. Choosing another one opens the same screen over there. */
export function ShopSwitcher({
  shop,
  name,
  section,
  isOwner,
}: {
  shop: string;
  name: string;
  section: "orders" | "customers" | "dashboard" | "settings";
  isOwner: boolean;
}) {
  const trpc = useTRPC();
  const sheet = useRef<HTMLDialogElement>(null);
  const shops = useQuery(trpc.shops.list.queryOptions());
  const close = () => sheet.current?.close();
  // Nothing to choose from: just the name.
  if (!isOwner && shops.data?.length === 1)
    return <p className="font-semibold text-[15px] text-text-muted">{name}</p>;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => sheet.current?.showModal()}
        className="-my-2 flex min-h-12 max-w-full cursor-pointer items-center gap-1 self-start font-semibold text-[15px] text-primary-pressed"
      >
        <span className="truncate">{name}</span>
        <ChevronsUpDown aria-hidden size={18} className="shrink-0" />
        <span className="sr-only">, ganti cabang</span>
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes a dialog by itself. */}
      <dialog
        ref={sheet}
        aria-label="Pilih cabang"
        onClick={(event) => event.target === event.currentTarget && close()}
        className="mx-auto mt-auto mb-0 max-h-[80dvh] w-full max-w-md rounded-t-lg border-0 bg-surface p-0 text-text backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-1 p-4">
          <h2 className="px-3 pb-1 font-bold text-lg">Pilih cabang</h2>
          {shops.error && (
            <p role="alert" className="px-3 text-status-alert">
              {errorMessage(shops.error)}
            </p>
          )}
          {shops.isPending && <p className="px-3 text-text-muted">Memuat cabang...</p>}
          {shops.data?.map((item) => (
            <Link
              key={item.code}
              href={`/s/${item.code}/${section}`}
              onClick={close}
              aria-current={item.code === shop ? "true" : undefined}
              className={cn(ROW, item.code === shop && "bg-surface-blue text-primary-pressed")}
            >
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              {item.code === shop && <Check aria-hidden size={22} />}
            </Link>
          ))}
          {isOwner && (
            <div className="mt-2 border-border border-t pt-2">
              <Link href="/dashboard" onClick={close} className={ROW}>
                <ChartColumn aria-hidden size={22} /> Ringkasan semua cabang
              </Link>
              <Link href="/shops/new" onClick={close} className={ROW}>
                <Plus aria-hidden size={22} /> Tambah cabang
              </Link>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
