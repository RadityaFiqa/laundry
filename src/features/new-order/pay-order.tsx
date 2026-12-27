"use client";
import { PaymentPad } from "@/features/payments/payment-pad";
import { useShop } from "@/shared/lib/use-shop";
import { LoadState } from "@/shared/ui/feedback";
import { useDraft } from "./draft";
import { EmptyDraft } from "./review-order";
import { useSaveOrder } from "./save-order";
import { useQuote } from "./use-quote";

export function PayOrder() {
  const { path } = useShop();
  const draft = useDraft();
  const quote = useQuote(draft);
  const { save, isBusy, error } = useSaveOrder();
  if (draft === undefined) return <p className="text-text-muted">Memuat nota...</p>;
  if (!draft?.customer || draft.items.length === 0) return <EmptyDraft />;
  if (!quote.data || quote.isPlaceholderData)
    return <LoadState query={quote} loading="Menghitung nota..." />;
  const { total, sellsPackage } = quote.data;
  return (
    <PaymentPad
      back={path("/orders/new/review")}
      total={total}
      allowDeposit={!sellsPackage}
      isBusy={isBusy}
      error={error}
      onPay={(payment) => save(draft, quote.data, payment)}
    />
  );
}
