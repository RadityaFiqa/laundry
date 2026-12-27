"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Pencil, Phone, User } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Customer } from "@/modules/customers/contract";
import type { PackagePurchase } from "@/modules/promotions/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { dayOf } from "@/shared/lib/dates";
import { formatDay, formatLongDate, formatNumber, formatQuantity } from "@/shared/lib/format";
import { formatPhone } from "@/shared/lib/phone";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { ActionBar, Card } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { awayText, PURCHASE_STATE_LABEL } from "./labels";

function EditForm({ customer, onDone }: { customer: Customer; onDone: () => void }) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const save = useMutation(
    trpc.customers.update.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.customers.pathKey() });
        queryClient.invalidateQueries({ queryKey: trpc.orders.pathKey() });
        onDone();
      },
    }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        save.mutate({
          id: customer.id,
          name: String(form.get("name")),
          whatsapp: String(form.get("whatsapp")),
        });
      }}
    >
      <Field
        label="Nama"
        name="name"
        placeholder="Nama panggilan sudah cukup"
        icon={User}
        defaultValue={customer.name}
        autoComplete="off"
        maxLength={80}
        required
      />
      <Field
        label="Nomor WhatsApp"
        name="whatsapp"
        placeholder="0812-0000-0000"
        type="tel"
        icon={Phone}
        defaultValue={formatPhone(customer.whatsapp)}
        autoComplete="off"
        help="Nota, paket, dan promonya tetap milik pelanggan ini."
        required
      />
      <FormError message={errorMessage(save.error)} />
      <ActionBar>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onDone}>
            Batal
          </Button>
          <Button type="submit" disabled={save.isPending}>
            Simpan
          </Button>
        </div>
      </ActionBar>
    </form>
  );
}

function PurchaseCard({ purchase, timeZone }: { purchase: PackagePurchase; timeZone: string }) {
  const { name, serviceName, quantity, remaining, expiresAt, state, usages } = purchase;
  const until = formatLongDate(dayOf(new Date(expiresAt), timeZone));
  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-[15px]">{name}</h3>
          <p className="font-medium text-[13px] text-text-muted">
            {serviceName}, {state === "expired" ? "berakhir" : "berlaku sampai"} {until}
          </p>
        </div>
        <StatusChip tone={state === "active" ? "processing" : "received"}>
          {PURCHASE_STATE_LABEL[state]}
        </StatusChip>
      </div>
      <p className="text-[15px]">
        Sisa <span className="font-bold text-2xl tabular-nums">{formatNumber(remaining)}</span> dari{" "}
        {formatQuantity(quantity, "kg")}
      </p>
      <div aria-hidden className="h-1.5 overflow-hidden rounded-sm bg-status-received">
        <div
          className="h-full bg-primary"
          style={{ width: `${Math.max(0, Math.min(100, (remaining / quantity) * 100))}%` }}
        />
      </div>
      <ul className="-mb-3">
        {usages.map((usage) => (
          <li key={usage.orderId} className="border-border border-t">
            <Link
              href={`/orders/${usage.orderId}`}
              className="flex min-h-12 items-center justify-between gap-3 text-[15px]"
            >
              <span className="text-text-muted">
                Nota {usage.orderNumber}, {formatDay(dayOf(new Date(usage.usedAt), timeZone))}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                -{formatQuantity(usage.quantity, "kg")}
              </span>
            </Link>
          </li>
        ))}
        <li className="border-border border-t">
          <Link
            href={`/orders/${purchase.orderId}`}
            className="flex min-h-12 items-center text-[15px] text-primary-pressed"
          >
            Nota pembelian, {formatDay(dayOf(new Date(purchase.soldAt), timeZone))}
          </Link>
        </li>
      </ul>
    </Card>
  );
}

export function CustomerDetail({ id }: { id: string }) {
  const trpc = useTRPC();
  const query = useQuery(trpc.customers.detail.queryOptions({ id }));
  const [editing, setEditing] = useState(false);
  if (!query.data) return <LoadState query={query} loading="Memuat pelanggan..." />;
  const customer = query.data;
  if (editing) return <EditForm customer={customer} onDone={() => setEditing(false)} />;
  return (
    <>
      <StaleNotice query={query} />
      <Card className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold text-lg">{customer.name}</h2>
          <p className="font-medium text-[13px] text-text-muted">
            {formatPhone(customer.whatsapp)}
            <br />
            {awayText(customer.daysAway)}
          </p>
        </div>
        <Button size="md" variant="secondary" onClick={() => setEditing(true)}>
          <Pencil aria-hidden size={20} />
          Ubah
        </Button>
      </Card>
      {customer.canRemind && (
        <ButtonLink size="md" variant="secondary" href={`/customers/${id}/remind`}>
          <MessageCircle aria-hidden size={20} />
          Ingatkan lewat WhatsApp
        </ButtonLink>
      )}
      <h2 className="font-semibold text-lg">Paket prabayar</h2>
      {customer.packages.length === 0 ? (
        <p className="text-[15px] text-text-muted">Belum pernah membeli paket.</p>
      ) : (
        customer.packages.map((purchase) => (
          <PurchaseCard key={purchase.id} purchase={purchase} timeZone={customer.timeZone} />
        ))
      )}
      <ActionBar>
        <ButtonLink href={`/customers/packages/new?customer=${id}`}>Tambah paket</ButtonLink>
      </ActionBar>
    </>
  );
}
