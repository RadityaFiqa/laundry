"use client";
import { Minus, Pencil, Plus } from "lucide-react";
import { useEffect } from "react";
import { ItemRows } from "@/features/orders/item-rows";
import { errorMessage } from "@/shared/api/errors";
import { formatClock } from "@/shared/lib/clock";
import { addDays, type Day, weekdayOf } from "@/shared/lib/dates";
import { formatDay, formatQuantity, formatRupiah } from "@/shared/lib/format";
import { formatPhone } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { AmountRow } from "@/shared/ui/amount-row";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { ActionBar, Card } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { BenefitPicker } from "./benefit-picker";
import { updateDraft, useDraft } from "./draft";
import { PackagePlanCard } from "./package-plan";
import { useSaveOrder } from "./save-order";
import { useQuote } from "./use-quote";

const nameOfDay = (day: Day, today: Day) =>
  day === today ? "Hari ini" : day === addDays(today, 1) ? "Besok" : formatDay(day);

export function EmptyDraft() {
  const { path } = useShop();
  return (
    <div className="flex flex-col gap-3">
      <p>Nota masih kosong. Pilih pelanggan dan layanan dulu.</p>
      <ButtonLink href={path("/orders/new")}>Isi nota</ButtonLink>
    </div>
  );
}

export function ReviewOrder() {
  const { shop, path } = useShop();
  const draft = useDraft();
  const quote = useQuote(draft);
  const { save, isBusy, error } = useSaveOrder();
  // The tracking page promises that the feedback discount appears by itself.
  const voucher =
    draft?.customer && !draft.benefitChosen && !draft.benefit && !quote.isPlaceholderData
      ? quote.data?.options.find((option) => option.kind === "voucher" && !option.blocked)
      : undefined;
  const voucherId = voucher?.id;
  useEffect(() => {
    if (voucherId)
      updateDraft(shop, { benefit: { kind: "voucher", id: voucherId }, benefitChosen: true });
  }, [voucherId, shop]);
  if (draft === undefined) return <p className="text-text-muted">Memuat nota...</p>;
  if (!draft?.customer || draft.items.length === 0) return <EmptyDraft />;
  if (!quote.data)
    return (
      <>
        <LoadState query={quote} loading="Menghitung nota..." />
        {quote.isError && draft.benefit && (
          <Button
            size="md"
            variant="outline"
            onClick={() => updateDraft(shop, { benefit: null, benefitChosen: true })}
          >
            Lepas diskon
          </Button>
        )}
      </>
    );

  const { data } = quote;
  const fresh = !quote.isPlaceholderData && !quote.isError;
  const dueOn = draft.dueOn ?? data.suggestedDueOn;
  const readyTimeOf = (day: Day) => data.readyTimes[weekdayOf(day) - 1];
  // One open day earlier and one later than suggested.
  const nextOpen = (step: 1 | -1) =>
    [1, 2, 3, 4, 5, 6, 7]
      .map((count) => addDays(data.suggestedDueOn, count * step))
      .find((day) => readyTimeOf(day));
  const dates = [nextOpen(-1), data.suggestedDueOn, nextOpen(1)].filter(
    (day): day is Day => day !== undefined && (day > data.today || day === data.suggestedDueOn),
  );
  const readyTime = readyTimeOf(dueOn);
  if (!dates.includes(dueOn)) dates.push(dueOn);

  return (
    <>
      <Card>
        <p className="font-semibold text-[15px]">{draft.customer.name}</p>
        <p className="font-medium text-[13px] text-text-muted">
          {formatPhone(draft.customer.whatsapp)}
        </p>
      </Card>
      {data.packages.map((plan) => (
        <PackagePlanCard
          key={plan.serviceId}
          plan={plan}
          draft={draft}
          line={data.items.find((item) => item.name === plan.serviceName)}
        />
      ))}
      <Card flush>
        <ItemRows items={data.items} />
      </Card>
      {(data.packageCovered > 0 || data.benefit) && (
        <Card className="flex flex-col gap-1.5">
          <AmountRow label="Jumlah" muted>
            {formatRupiah(data.subtotal)}
          </AmountRow>
          {data.packages
            .filter((plan) => plan.covered > 0)
            .map((plan) => (
              <AmountRow
                key={plan.serviceId}
                muted
                label={`Dibayar paket, ${formatQuantity(plan.used, "kg")}`}
              >
                <span className="text-status-completed-text">-{formatRupiah(plan.covered)}</span>
              </AmountRow>
            ))}
          {data.packages
            .filter((plan) => plan.shortage && plan.used > 0)
            .map((plan) => (
              <AmountRow key={plan.serviceId} muted label="Kuota setelah nota ini">
                {plan.after > 0 ? formatQuantity(plan.after, "kg") : "0 kg, paket habis"}
              </AmountRow>
            ))}
          {data.benefit && (
            <AmountRow label={data.benefit.label} muted>
              <span className="text-status-completed-text">
                -{formatRupiah(data.benefit.amount)}
              </span>
            </AmountRow>
          )}
        </Card>
      )}
      {data.hasLaundry && (
        <>
          <div className="flex flex-col gap-1.5">
            <Segmented
              label="Siap diambil"
              showLabel
              value={dueOn}
              options={dates
                .sort()
                .map((day) => ({ value: day, label: nameOfDay(day, data.today) }))}
              onChange={(day) => updateDraft(shop, { dueOn: day })}
            />
            <div className="flex min-h-12 items-center justify-between gap-3">
              <p className="font-medium text-[13px] text-text-muted">
                {readyTime && `Pukul ${formatClock(readyTime)}, `}layanan terlama {data.longestDays}{" "}
                hari.
              </p>
              <label className="relative flex min-h-12 shrink-0 items-center font-semibold text-[13px] text-primary-pressed">
                Tanggal lain
                <input
                  type="date"
                  min={data.today}
                  value={dueOn}
                  className="absolute inset-0 cursor-pointer opacity-0"
                  onClick={(event) => event.currentTarget.showPicker?.()}
                  onChange={(event) =>
                    event.target.value && updateDraft(shop, { dueOn: event.target.value })
                  }
                />
              </label>
            </div>
          </div>
          {!readyTime && (
            <Notice tone="alert">
              Cabang tutup pada {formatDay(dueOn)}. Pelanggan tidak bisa mengambil cucian hari itu.
            </Notice>
          )}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-[15px]">Jumlah kantong</p>
              <p className="font-medium text-[13px] text-text-muted">
                Satu label untuk tiap kantong
              </p>
            </div>
            <div className="flex items-center">
              <button
                type="button"
                aria-label="Kurangi kantong"
                disabled={draft.bagCount <= 1}
                className="grid size-12 cursor-pointer place-items-center rounded-md bg-surface-blue text-primary-pressed disabled:bg-status-received disabled:text-text-muted"
                onClick={() => updateDraft(shop, { bagCount: draft.bagCount - 1 })}
              >
                <Minus aria-hidden size={20} />
              </button>
              <output className="w-10 text-center font-semibold tabular-nums">
                {draft.bagCount}
              </output>
              <button
                type="button"
                aria-label="Tambah kantong"
                disabled={draft.bagCount >= 50}
                className="grid size-12 cursor-pointer place-items-center rounded-md bg-surface-blue text-primary-pressed disabled:bg-status-received disabled:text-text-muted"
                onClick={() => updateDraft(shop, { bagCount: draft.bagCount + 1 })}
              >
                <Plus aria-hidden size={20} />
              </button>
            </div>
          </div>
          <BenefitPicker
            options={data.options}
            value={draft.benefit}
            onChange={(benefit) => updateDraft(shop, { benefit, benefitChosen: true })}
          />
        </>
      )}
      <Field
        label="Catatan"
        icon={Pencil}
        placeholder="Noda, luntur, parfum"
        autoComplete="off"
        maxLength={200}
        value={draft.notes}
        onChange={(event) => updateDraft(shop, { notes: event.target.value })}
      />
      <FormError message={errorMessage(error ?? quote.error)} />
      <ActionBar>
        <AmountRow label="Yang dibayar" size="large">
          {formatRupiah(data.total)}
        </AmountRow>
        {data.total === 0 ? (
          <Button disabled={isBusy || !fresh} onClick={() => save(draft, data, null)}>
            Simpan nota
          </Button>
        ) : (
          <div className="flex gap-2">
            {!data.sellsPackage && (
              <Button
                variant="secondary"
                className="shrink-0"
                disabled={isBusy || !fresh}
                onClick={() => save(draft, data, null)}
              >
                Bayar nanti
              </Button>
            )}
            <ButtonLink href={path("/orders/new/payment")} className="flex-1">
              Bayar
            </ButtonLink>
          </div>
        )}
      </ActionBar>
    </>
  );
}
