"use client";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { type AwayCustomer, DAILY_LIMIT } from "@/modules/reminders/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { cn } from "@/shared/lib/cn";
import { formatNumber, formatRupiah, formatShortDate } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { Card } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { StatusChip } from "@/shared/ui/status-chip";
import { startQueue } from "./queue";

function Results() {
  const { shop } = useShop();
  const trpc = useTRPC();
  const query = useQuery(trpc.reminders.results.queryOptions({ shop }));
  if (!query.data) return <LoadState query={query} loading="Menghitung hasil..." />;
  const { reminded, returned, income } = query.data;
  return (
    <div className="mt-2.5 border-border border-t pt-2.5">
      <dl className="grid grid-cols-3 gap-2">
        {[
          ["Diingatkan", formatNumber(reminded)],
          ["Kembali", formatNumber(returned)],
          ["Uang masuk", formatRupiah(income)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="font-medium text-[13px] text-text-muted">{label}</dt>
            <dd className="font-semibold text-[15px] tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 font-medium text-[13px] text-text-muted">Hasil pengingat bulan ini</p>
    </div>
  );
}

function Row({
  customer,
  checked,
  isFull,
  onChange,
}: {
  customer: AwayCustomer;
  checked: boolean;
  isFull: boolean;
  onChange: (checked: boolean) => void;
}) {
  const { waiting } = customer;
  const disabled = waiting !== null || (isFull && !checked);
  return (
    <li className="border-border border-b last:border-b-0">
      <label
        className={cn(
          "flex min-h-[62px] items-center gap-3 py-2",
          disabled ? "text-text-muted" : "cursor-pointer",
        )}
      >
        <input
          type="checkbox"
          className="size-6 shrink-0 accent-primary"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-[15px]">{customer.name}</span>
          <span className="block font-medium text-[13px] text-text-muted">
            {customer.orderCount} nota,{" "}
            {waiting
              ? `diingatkan ${formatShortDate(waiting.remindedOn)}`
              : `terakhir ${formatShortDate(customer.lastVisitOn)}`}
          </span>
        </span>
        {waiting ? (
          <span className="shrink-0 font-medium text-[13px]">
            Tunggu {formatShortDate(waiting.until)}
          </span>
        ) : (
          <StatusChip tone="received">{customer.awayDays} hari</StatusChip>
        )}
      </label>
    </li>
  );
}

export function AwayList({ isOwner }: { isOwner: boolean }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const [days, setDays] = useState<number | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const list = useInfiniteQuery(
    trpc.reminders.away.infiniteQueryOptions(
      { shop, days },
      { getNextPageParam: (page) => page.nextCursor, placeholderData: (previous) => previous },
    ),
  );
  const first = list.data?.pages[0];
  if (!list.data || !first) return <LoadState query={list} loading="Memuat pelanggan..." />;
  const customers = list.data.pages.flatMap((page) => page.items);
  // Someone who came back in the meantime drops out of the choice as well.
  const selected = customers
    .filter((row) => row.waiting === null && chosen.includes(row.id))
    .map((row) => row.id);
  const isFull = selected.length >= first.leftToday;
  return (
    <>
      <StaleNotice query={list} />
      <Segmented
        label="Lama tidak mencuci"
        value={String(days ?? first.days)}
        options={first.choices.map((value) => ({ value: String(value), label: `${value} hari` }))}
        onChange={(value) => {
          setDays(Number(value));
          setChosen([]);
        }}
      />
      <Card>
        <p className="font-medium text-[13px] text-text-muted">
          Tidak mencuci lebih dari {first.days} hari
        </p>
        <p className="font-bold text-2xl tabular-nums">{formatNumber(first.total)} pelanggan</p>
        {isOwner && <Results />}
      </Card>
      {customers.length === 0 ? (
        <p className="text-[15px]">
          Tidak ada. Pelanggan yang cucian atau paketnya masih berjalan tidak dihitung.
        </p>
      ) : (
        <Card flush>
          <ul aria-label="Pelanggan yang lama tidak mencuci">
            {customers.map((customer) => (
              <Row
                key={customer.id}
                customer={customer}
                checked={selected.includes(customer.id)}
                isFull={isFull}
                onChange={(checked) =>
                  setChosen(
                    checked
                      ? [...selected, customer.id]
                      : selected.filter((id) => id !== customer.id),
                  )
                }
              />
            ))}
          </ul>
        </Card>
      )}
      {list.isFetchNextPageError && <FormError message={errorMessage(list.error)} />}
      {list.hasNextPage && (
        <Button
          size="md"
          variant="outline"
          disabled={list.isFetchingNextPage}
          onClick={() => list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? "Memuat..." : "Tampilkan lagi"}
        </Button>
      )}
      {customers.length > 0 && (
        <div className="sticky bottom-[76px] z-10 -mx-4 mt-auto -mb-5 flex flex-col gap-2 bg-background px-4 py-3">
          {isFull && (
            <p role="status" className="font-medium text-[13px] text-text-muted">
              {first.leftToday === 0
                ? `Sudah ${DAILY_LIMIT} pengingat hari ini. Lanjutkan besok supaya nomor toko aman.`
                : `Paling banyak ${DAILY_LIMIT} pengingat sehari. Sisa hari ini ${first.leftToday}.`}
            </p>
          )}
          <Button
            disabled={selected.length === 0}
            onClick={() => {
              startQueue(shop, selected);
              router.push(path("/customers/remind"));
            }}
          >
            {selected.length === 0
              ? "Pilih pelanggan dulu"
              : `Ingatkan ${selected.length} pelanggan`}
          </Button>
        </div>
      )}
    </>
  );
}
