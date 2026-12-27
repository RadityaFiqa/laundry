"use client";
import { MessageCircle, Printer, Tag } from "lucide-react";
import { useEffect } from "react";
import { clearDraftOf } from "@/features/new-order/draft";
import { METHOD_IN_TEXT } from "@/features/payments/labels";
import { PrintStatus } from "@/features/printing/print-status";
import { usePrinter } from "@/features/printing/use-printer";
import { formatDateTime, formatRupiah } from "@/shared/lib/format";
import { whatsappUrl } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { AmountRow } from "@/shared/ui/amount-row";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { Mascot } from "@/shared/ui/mascot";
import { ActionBar, Card } from "@/shared/ui/screen";
import { labelsOf, receiptOf } from "./print";
import { useOrder } from "./use-order";

export function OrderSaved({ id }: { id: string }) {
  const { shop, path } = useShop();
  const query = useOrder(id);
  const printer = usePrinter();
  useEffect(() => clearDraftOf(shop, id), [shop, id]);
  if (!query.data) return <LoadState query={query} />;
  const order = query.data;
  const payments = order.payments.filter((payment) => payment.voidReason === null);
  return (
    <>
      <div className="text-center">
        <Mascot pose="celebrating" className="-mt-2 h-52" />
        <h1 className="mt-1 font-bold text-2xl">Nota {order.number} tersimpan</h1>
        <p className="font-medium text-[13px] text-text-muted">
          {order.customer.name}
          {order.hasLaundry && `, siap ${formatDateTime(order.dueAt, order.timeZone)}`}
        </p>
      </div>
      <Card className="flex flex-col gap-1.5">
        <AmountRow label="Total" muted>
          {formatRupiah(order.total)}
        </AmountRow>
        {payments.map((payment) => (
          <AmountRow
            key={payment.id}
            label={`${payment.amount < order.total ? "DP" : "Bayar"} ${METHOD_IN_TEXT[payment.method]}`}
            muted
          >
            {formatRupiah(payment.amount)}
          </AmountRow>
        ))}
        <div className="border-border border-t pt-1.5">
          <AmountRow label={order.balanceDue > 0 ? "Sisa" : "Lunas"} size="strong">
            {formatRupiah(order.balanceDue)}
          </AmountRow>
        </div>
      </Card>
      <Button
        variant="secondary"
        disabled={printer.isPending}
        onClick={() => printer.print({ documents: [receiptOf(order)] })}
      >
        <Printer aria-hidden size={20} />
        Cetak struk
      </Button>
      {order.hasLaundry && (
        <Button
          variant="secondary"
          disabled={printer.isPending}
          onClick={() => printer.print({ documents: labelsOf(order) })}
        >
          <Tag aria-hidden size={20} />
          Cetak {order.bagCount} label kantong
        </Button>
      )}
      <PrintStatus printer={printer} />
      <ButtonLink
        variant="secondary"
        href={whatsappUrl(order.customer.whatsapp, order.messages.saved)}
        target="_blank"
      >
        <MessageCircle aria-hidden size={20} />
        Kirim nota lewat WhatsApp
      </ButtonLink>
      <p className="font-medium text-[13px] text-text-muted">
        WhatsApp terbuka dengan pesan yang sudah terisi. Tekan kirim di sana.
      </p>
      <ActionBar>
        <ButtonLink href={order.hasLaundry ? path("/orders") : path("/customers")}>
          Selesai
        </ButtonLink>
      </ActionBar>
    </>
  );
}
