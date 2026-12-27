"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Calendar, Clock } from "lucide-react";
import { useState } from "react";
import { SavedNote } from "@/features/settings/saved-note";
import type { ShopSettings } from "@/modules/shops/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { ToggleCard } from "@/shared/ui/choices";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { NumberField } from "@/shared/ui/number-field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ActionBar } from "@/shared/ui/screen";

function Form({ settings }: { settings: ShopSettings }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [inactive, setInactive] = useState<number | null>(settings.inactiveAfterDays);
  const [cooldown, setCooldown] = useState<number | null>(settings.reminderCooldownDays);
  const [enabled, setEnabled] = useState(settings.reminderVoucherEnabled);
  const [amount, setAmount] = useState(settings.reminderVoucherAmount);
  const [days, setDays] = useState(settings.reminderVoucherValidDays);
  const save = useMutation(
    trpc.shops.updateReminders.mutationOptions({
      onSettled: () => {
        for (const queryKey of [
          trpc.shops.pathKey(),
          trpc.reminders.pathKey(),
          trpc.customers.pathKey(),
        ])
          queryClient.invalidateQueries({ queryKey });
      },
    }),
  );
  return (
    <form
      className="flex flex-1 flex-col gap-3.5"
      onSubmit={onSubmit((data) =>
        save.mutate({
          shop,
          reminders: {
            inactiveAfterDays: inactive ?? 0,
            reminderCooldownDays: cooldown ?? 0,
            reminderVoucherEnabled: enabled,
            reminderVoucherAmount: amount || null,
            reminderVoucherValidDays: days || null,
            reminderMessage: String(data.get("message")),
          },
        }),
      )}
    >
      <NumberField
        label="Lama tidak mencuci setelah"
        placeholder="60"
        icon={Calendar}
        suffix="hari"
        required
        value={inactive}
        onChange={setInactive}
      />
      <NumberField
        label="Jarak antar pengingat"
        placeholder="30"
        icon={Clock}
        suffix="hari"
        help="Satu pelanggan paling banyak diingatkan sekali dalam jarak ini."
        required
        value={cooldown}
        onChange={setCooldown}
      />
      <ToggleCard
        title="Sertakan diskon"
        detail="Diskon dibuat saat WhatsApp dibuka"
        checked={enabled}
        onChange={setEnabled}
      />
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Nilai diskon"
          placeholder="Rp10.000"
          icon={Banknote}
          prefix="Rp"
          required={enabled}
          value={amount}
          onChange={setAmount}
        />
        <NumberField
          label="Berlaku"
          placeholder="30"
          icon={Calendar}
          suffix="hari"
          required={enabled}
          value={days}
          onChange={setDays}
        />
      </div>
      <label className="flex flex-col gap-1.5 font-semibold text-[15px]">
        Teks pesan
        <textarea
          name="message"
          rows={8}
          maxLength={700}
          placeholder="Kosongkan untuk memakai teks bawaan"
          defaultValue={settings.reminderMessage}
          className="rounded-md border border-border-control bg-surface p-3.5 font-normal text-base"
        />
      </label>
      <p className="font-medium text-[13px] text-text-muted">
        Diganti otomatis: {"{nama}"}, {"{toko}"}, {"{nilai}"} diskon, dan {"{tanggal}"} berakhirnya.
        Kalimat diskon hilang sendiri bila dikirim tanpa promo.
      </p>
      <Notice>Pelanggan yang membalas STOP dimatikan di halaman Ubah pelanggan.</Notice>
      <FormError message={errorMessage(save.error)} />
      <SavedNote show={save.isSuccess} />
      <ActionBar>
        <Button type="submit" disabled={save.isPending}>
          Simpan
        </Button>
      </ActionBar>
    </form>
  );
}

export function ReminderSettings() {
  const { shop } = useShop();
  const trpc = useTRPC();
  const query = useQuery(trpc.shops.settings.queryOptions({ shop }));
  return query.data ? <Form settings={query.data} /> : <LoadState query={query} />;
}
