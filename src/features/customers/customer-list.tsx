"use client";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import type { z } from "zod";
import {
  type CustomerFilter,
  type customerListSchema,
  LAPSED_DAYS,
} from "@/modules/customers/contract";
import { useTRPC } from "@/shared/api/trpc";
import { dayOf } from "@/shared/lib/dates";
import { formatQuantity, formatShortDate } from "@/shared/lib/format";
import { formatPhone } from "@/shared/lib/phone";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { Field } from "@/shared/ui/field";
import { LinkRow } from "@/shared/ui/link-row";
import { Card } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { awayText } from "./labels";

type Days = "30" | "60" | "90";
const EMPTY: Record<CustomerFilter, string> = {
  all: "Belum ada pelanggan.",
  package: "Belum ada pelanggan dengan paket aktif.",
  lapsed: "Tidak ada. Semua pelanggan mencuci dalam waktu ini, atau cuciannya masih di toko.",
};

function Row({
  customer: { id, name, whatsapp, orderCount, quota, daysAway, remindedAt },
  lapsed,
  timeZone,
}: {
  customer: z.infer<typeof customerListSchema>["items"][number];
  lapsed: boolean;
  timeZone: string;
}) {
  const dateOf = (instant: string) => formatShortDate(dayOf(new Date(instant), timeZone));
  if (lapsed)
    return (
      <LinkRow href={`/customers/${id}/remind`} title={name} detail={awayText(daysAway)}>
        <span className="shrink-0 text-right">
          <span className="block font-semibold text-[15px] text-primary-pressed">Ingatkan</span>
          {remindedAt && (
            <span className="block font-medium text-[13px] text-text-muted">
              terakhir {dateOf(remindedAt)}
            </span>
          )}
        </span>
      </LinkRow>
    );
  return (
    <LinkRow
      href={`/customers/${id}`}
      title={name}
      detail={`${formatPhone(whatsapp)}, ${orderCount} nota`}
    >
      {quota && (
        <span className="shrink-0 text-right">
          <span className="block font-semibold text-[15px] tabular-nums">
            Sisa {formatQuantity(quota.remaining, "kg")}
          </span>
          <span className="block font-medium text-[13px] text-text-muted">
            sampai {dateOf(quota.expiresAt)}
          </span>
        </span>
      )}
    </LinkRow>
  );
}

export function CustomerList({ initialShow }: { initialShow: CustomerFilter }) {
  const trpc = useTRPC();
  const [show, setShow] = useState(initialShow);
  const [days, setDays] = useState<Days>("30");
  const [text, setText] = useState("");
  const query = useDeferredValue(text.trim());
  const list = useQuery(
    trpc.customers.list.queryOptions(
      { query, show, lapsedDays: show === "lapsed" ? Number(days) : LAPSED_DAYS },
      { placeholderData: (previous) => previous },
    ),
  );
  return (
    <>
      <Segmented<CustomerFilter>
        label="Tampilkan"
        value={show}
        options={[
          { value: "all", label: "Semua" },
          { value: "package", label: "Punya paket" },
          { value: "lapsed", label: "Lama tidak cuci" },
        ]}
        onChange={(next) => {
          setShow(next);
          // So that going back returns to the same list.
          window.history.replaceState(null, "", next === "all" ? "/customers" : `?show=${next}`);
        }}
      />
      {show === "lapsed" && (
        <Segmented<Days>
          showLabel
          label="Tidak mencuci selama"
          value={days}
          options={[
            { value: "30", label: "30 hari" },
            { value: "60", label: "60 hari" },
            { value: "90", label: "90 hari" },
          ]}
          onChange={setDays}
        />
      )}
      <Field
        label="Cari pelanggan"
        type="search"
        icon={Search}
        placeholder="Nama atau nomor"
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {!list.data ? (
        <LoadState query={list} loading="Memuat pelanggan..." />
      ) : (
        <>
          <StaleNotice query={list} />
          {list.data.items.length === 0 ? (
            <p className="text-[15px] text-text-muted">
              {query ? "Tidak ada yang cocok." : EMPTY[show]}
            </p>
          ) : (
            <Card flush>
              <ul aria-label="Pelanggan">
                {list.data.items.map((customer) => (
                  <Row
                    key={customer.id}
                    customer={customer}
                    lapsed={show === "lapsed"}
                    timeZone={list.data.timeZone}
                  />
                ))}
              </ul>
            </Card>
          )}
          {list.data.hasMore && (
            <p className="font-medium text-[13px] text-text-muted">
              Baru 100 pelanggan pertama yang tampil. Cari nama atau nomornya.
            </p>
          )}
        </>
      )}
      <div className="sticky bottom-[88px] z-10 mt-auto">
        <ButtonLink href="/customers/packages/new">Tambah pelanggan paket</ButtonLink>
      </div>
    </>
  );
}
