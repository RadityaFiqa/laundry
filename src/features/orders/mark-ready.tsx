"use client";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { openWhatsapp } from "@/shared/lib/open-whatsapp";
import { useShop } from "@/shared/lib/use-shop";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ActionBar, Card, ScreenHeader } from "@/shared/ui/screen";
import { ShelfPicker } from "./shelf-picker";
import { useChangeStatus, useOrder } from "./use-order";

export function MarkReady({ id, canMessage }: { id: string; canMessage: boolean }) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const order = useOrder(id);
  const shelves = useQuery(trpc.orders.shelves.queryOptions({ shop }));
  const change = useChangeStatus(id);
  const [shelf, setShelf] = useState<string | null>(null);
  const back = path(`/orders/${id}`);
  if (!order.data || !shelves.data)
    return (
      <>
        <ScreenHeader title="Tandai siap" back={back} />
        <LoadState query={order.data ? shelves : order} />
      </>
    );
  const { number, customer, status, messages } = order.data;
  const done = status === "ready" || status === "completed";
  const save = (message: boolean) => {
    if (!shelf) return;
    change.mutate(
      { shop, id, from: status, to: "ready", shelf },
      {
        onSuccess: () => {
          router.replace(path("/orders"));
          if (message) openWhatsapp(customer.whatsapp, messages.ready);
        },
      },
    );
  };
  return (
    <>
      <ScreenHeader title={`Nota ${number}`} back={back} />
      <h2 className="font-bold text-2xl">Cucian {customer.name} sudah dikemas</h2>
      <ShelfPicker shelves={shelves.data} value={shelf} onChange={setShelf} />
      {canMessage && (
        <section className="flex flex-col gap-1.5">
          <h3 className="font-semibold text-[15px]">Pesan untuk pelanggan</h3>
          <Card>
            <p className="whitespace-pre-line break-words text-[15px]">{messages.ready}</p>
          </Card>
          <p className="font-medium text-[13px] text-text-muted">
            Pesan dibuka di WhatsApp. Anda yang menekan kirim.
          </p>
        </section>
      )}
      <ActionBar>
        <FormError message={errorMessage(change.error)} />
        {done && !change.isPending ? (
          <ButtonLink href={back}>Sudah ditandai siap. Buka pesanan</ButtonLink>
        ) : (
          <>
            {canMessage && (
              <Button disabled={!shelf || change.isPending} onClick={() => save(true)}>
                <MessageCircle aria-hidden size={20} />
                Tandai siap, buka WhatsApp
              </Button>
            )}
            <Button
              size={canMessage ? "md" : "lg"}
              variant={canMessage ? "secondary" : "primary"}
              disabled={!shelf || change.isPending}
              onClick={() => save(false)}
            >
              Tandai siap saja
            </Button>
          </>
        )}
      </ActionBar>
    </>
  );
}
