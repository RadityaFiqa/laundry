"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import type { z } from "zod";
import type { customerListSchema } from "@/modules/customers/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatNumber, formatQuantity } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { LinkRow } from "@/shared/ui/link-row";
import { Card } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { visitText } from "./labels";

type Page = z.infer<typeof customerListSchema>;

function Row({ customer, today }: { customer: Page["items"][number]; today: string }) {
  const { path } = useShop();
  const { id, name, quota, awayDays } = customer;
  return (
    <LinkRow href={path(`/customers/${id}`)} title={name} detail={visitText(customer, today)}>
      {quota !== null ? (
        <StatusChip tone="processing">Paket {formatQuantity(quota, "kg")}</StatusChip>
      ) : (
        awayDays !== null && <StatusChip tone="received">{awayDays} hari</StatusChip>
      )}
    </LinkRow>
  );
}

export function CustomerList() {
  const { shop } = useShop();
  const trpc = useTRPC();
  const [text, setText] = useState("");
  const query = useDeferredValue(text.trim());
  const list = useInfiniteQuery(
    trpc.customers.list.infiniteQueryOptions(
      { shop, query },
      {
        getNextPageParam: (page) => page.nextCursor,
        placeholderData: (previous) => previous,
      },
    ),
  );
  const first = list.data?.pages[0];
  return (
    <>
      <Field
        label="Cari pelanggan"
        type="search"
        icon={Search}
        placeholder="Nama atau nomor HP"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {!list.data || !first ? (
        <LoadState query={list} loading="Memuat pelanggan..." />
      ) : (
        <>
          <StaleNotice query={list} />
          <p className="font-medium text-[13px] text-text-muted" role="status">
            {first.total > 0
              ? `${formatNumber(first.total)} pelanggan, yang terakhir datang di atas`
              : query
                ? "Tidak ada yang cocok."
                : "Belum ada pelanggan. Pelanggan baru bisa ditambahkan di sini atau saat membuat nota."}
          </p>
          {first.total > 0 && (
            <Card flush>
              <ul aria-label="Pelanggan">
                {list.data.pages.flatMap((page) =>
                  page.items.map((customer) => (
                    <Row key={customer.id} customer={customer} today={page.today} />
                  )),
                )}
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
        </>
      )}
    </>
  );
}
