"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatRupiah } from "@/shared/lib/format";
import { openWhatsapp } from "@/shared/lib/open-whatsapp";
import { formatPhone } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { AmountRow } from "@/shared/ui/amount-row";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ActionBar, Card, ScreenHeader } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { StatusChip } from "@/shared/ui/status-chip";
import { clearQueue, goOn, type ReminderQueue, useQueue } from "./queue";

type Offer = "plain" | "discount";

function Reminder({ queue }: { queue: ReminderQueue }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { customerId = "", reminderId = "" } = queue.items[queue.position] ?? {};
  const preview = useQuery(trpc.reminders.preview.queryOptions({ shop, customerId }));
  const [choice, setChoice] = useState<Offer>("discount");
  const [text, setText] = useState<string | null>(null);
  const record = useMutation(
    trpc.reminders.record.mutationOptions({
      onSuccess: ({ whatsapp, message }) => {
        for (const queryKey of [trpc.reminders.pathKey(), trpc.promotions.pathKey()])
          queryClient.invalidateQueries({ queryKey });
        goOn(queue, true);
        openWhatsapp(whatsapp, message);
      },
    }),
  );
  const skip = (
    <Button
      variant="secondary"
      className="shrink-0"
      disabled={record.isPending}
      onClick={() => goOn(queue, false)}
    >
      Lewati
    </Button>
  );
  if (!preview.data)
    return (
      <>
        <LoadState query={preview} loading="Menyiapkan pesan..." />
        <ActionBar>{skip}</ActionBar>
      </>
    );
  const { customer, awayDays, orderCount, usualService, discount, messages } = preview.data;
  const offer: Offer = messages.discount === null ? "plain" : choice;
  const message = text ?? messages[offer] ?? messages.plain;
  return (
    <>
      <Card className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-[15px]">{customer.name}</p>
            <p className="font-medium text-[13px] text-text-muted">
              {formatPhone(customer.whatsapp)}
            </p>
          </div>
          <StatusChip tone="received">{awayDays} hari</StatusChip>
        </div>
        <div className="border-border border-t pt-2.5">
          <AmountRow muted label="Biasanya">
            {[usualService, `${orderCount} nota`].filter(Boolean).join(", ")}
          </AmountRow>
        </div>
      </Card>
      {discount !== null && (
        <Segmented<Offer>
          showLabel
          label="Ajakan"
          value={offer}
          options={[
            { value: "plain", label: "Tanpa promo" },
            { value: "discount", label: `Diskon ${formatRupiah(discount)}` },
          ]}
          onChange={(next) => {
            setChoice(next);
            setText(null);
          }}
        />
      )}
      <section className="flex flex-col gap-1.5">
        <div className="flex min-h-12 items-center justify-between gap-3">
          <h2 className="font-semibold text-[15px]">Pesan</h2>
          <button
            type="button"
            className="min-h-12 cursor-pointer px-2 font-semibold text-[13px] text-primary-pressed"
            onClick={() => setText(text === null ? message : null)}
          >
            {text === null ? "Ubah" : "Kembalikan"}
          </button>
        </div>
        {text === null ? (
          <p className="whitespace-pre-line break-words rounded-lg bg-status-completed px-3.5 py-3 text-[15px] text-text">
            {message}
          </p>
        ) : (
          <textarea
            aria-label="Pesan"
            rows={9}
            maxLength={1000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="rounded-md border border-border-control bg-surface p-3.5 text-base"
          />
        )}
        <p className="font-medium text-[13px] text-text-muted">
          WhatsApp terbuka dengan pesan ini. Tekan kirim di sana, lalu kembali untuk pelanggan
          berikutnya.
        </p>
      </section>
      <ActionBar>
        <FormError message={errorMessage(record.error)} />
        <div className="flex gap-2">
          {skip}
          <Button
            className="flex-1"
            disabled={record.isPending || record.isSuccess || message.trim() === ""}
            onClick={() =>
              record.mutate({
                shop,
                id: reminderId,
                customerId,
                withDiscount: offer === "discount",
                text,
              })
            }
          >
            <MessageCircle aria-hidden size={20} />
            Buka WhatsApp
          </Button>
        </div>
      </ActionBar>
    </>
  );
}

export function SendReminders() {
  const { shop, path } = useShop();
  const queue = useQueue(shop);
  const back = path("/customers?show=away");
  const isDone = queue && queue.position >= queue.items.length;
  return (
    <>
      <ScreenHeader title="Kirim pengingat" back={back}>
        {queue && !isDone && (
          <span className="font-medium text-[13px] text-text-muted">
            {queue.position + 1} dari {queue.items.length}
          </span>
        )}
      </ScreenHeader>
      {queue === undefined ? (
        <p className="text-text-muted">Menyiapkan pesan...</p>
      ) : queue && !isDone ? (
        <Reminder key={queue.position} queue={queue} />
      ) : (
        <>
          <h2 className="font-bold text-2xl">
            {queue ? `${queue.opened} pengingat dibuka` : "Belum ada yang dipilih"}
          </h2>
          <p className="text-[15px]">
            {queue
              ? "Pastikan setiap pesan sudah terkirim di WhatsApp. Bila ada yang membalas STOP, matikan pengingatnya di halaman Ubah pelanggan."
              : "Pilih pelanggan di daftar Lama absen."}
          </p>
          <ActionBar>
            <ButtonLink href={back} onClick={clearQueue}>
              Kembali ke daftar
            </ButtonLink>
          </ActionBar>
        </>
      )}
    </>
  );
}
