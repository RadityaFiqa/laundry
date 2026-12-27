"use client";
import { MessageCircle, Printer } from "lucide-react";
import { PrintStatus } from "@/features/printing/print-status";
import { usePrinter } from "@/features/printing/use-printer";
import { whatsappUrl } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { Mascot } from "@/shared/ui/mascot";
import { ActionBar, Card } from "@/shared/ui/screen";
import { receiptOf } from "./print";
import { useOrder } from "./use-order";

export function OrderCompleted({ id }: { id: string }) {
  const { path } = useShop();
  const query = useOrder(id);
  const printer = usePrinter();
  if (!query.data) return <LoadState query={query} />;
  const order = query.data;
  if (order.status !== "completed" || order.cancelled)
    return (
      <div className="flex flex-col gap-3">
        <p>Cucian ini belum diserahkan.</p>
        <ButtonLink href={path(`/orders/${id}`)}>Buka nota</ButtonLink>
      </div>
    );
  return (
    <>
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-bold text-2xl">Cucian sudah diserahkan</h1>
          <p className="font-medium text-[13px] text-text-muted">
            Nota {order.number}, {order.customer.name},{" "}
            {order.balanceDue > 0 ? "belum lunas" : "lunas"}
          </p>
        </div>
        <Mascot pose="celebrating" className="mx-0 -mt-4 h-36 shrink-0" />
      </header>
      <section className="flex flex-col gap-1.5">
        <h2 className="font-semibold text-[15px]">Pesan selesai untuk pelanggan</h2>
        <Card>
          <p className="whitespace-pre-line break-words text-[15px]">{order.messages.completed}</p>
        </Card>
        <p className="font-medium text-[13px] text-text-muted">
          Pesan dibuka di WhatsApp. Anda yang menekan kirim.
        </p>
      </section>
      <Button
        size="md"
        variant="outline"
        disabled={printer.isPending}
        onClick={() => printer.print({ documents: [receiptOf(order)] })}
      >
        <Printer aria-hidden size={20} />
        Cetak bukti lunas
      </Button>
      <PrintStatus printer={printer} />
      <ActionBar>
        <ButtonLink
          href={whatsappUrl(order.customer.whatsapp, order.messages.completed)}
          target="_blank"
        >
          <MessageCircle aria-hidden size={20} />
          Kirim pesan selesai
        </ButtonLink>
        <ButtonLink size="md" variant="secondary" href={path("/orders")}>
          Kembali ke pesanan
        </ButtonLink>
      </ActionBar>
    </>
  );
}
