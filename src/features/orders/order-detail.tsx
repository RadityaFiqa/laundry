"use client";
import { useMutation } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { METHOD_LABEL } from "@/features/payments/labels";
import { PrintStatus } from "@/features/printing/print-status";
import { usePrinter } from "@/features/printing/use-printer";
import type { EmployeeRole } from "@/modules/identity/contract";
import type { OrderDetail as Order } from "@/modules/orders/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import {
  formatDateTime,
  formatQuantity,
  formatRelativeLower,
  formatRupiah,
} from "@/shared/lib/format";
import { formatPhone } from "@/shared/lib/phone";
import { useShop } from "@/shared/lib/use-shop";
import { AmountRow } from "@/shared/ui/amount-row";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ReasonButton } from "@/shared/ui/reason-button";
import { ActionBar, Card, ScreenHeader } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { laterStages, nextStage, STATUS_LABEL } from "./labels";
import { LateChip, PaymentChip } from "./order-chips";
import { OrderTimeline } from "./order-timeline";
import { labelsOf, receiptOf } from "./print";
import { useChangeStatus, useOrder, useRefreshOrders } from "./use-order";

function Summary({ order, now }: { order: Order; now: number }) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-border border-b pb-3">
        <div className="min-w-0">
          <p className="font-semibold text-base">{order.customer.name}</p>
          <p className="font-medium text-[13px] text-text-muted">
            {formatPhone(order.customer.whatsapp)}
          </p>
        </div>
        {order.customer.whatsapp && (
          <ButtonLink
            size="md"
            variant="secondary"
            href={`https://wa.me/${order.customer.whatsapp}`}
            target="_blank"
          >
            <MessageCircle aria-hidden size={20} />
            Chat
          </ButtonLink>
        )}
      </div>
      <div className="flex flex-col gap-1.5 pt-2">
        {order.items.map((item) => (
          <AmountRow
            key={item.name}
            muted
            label={`${item.name}, ${item.unit === "kg" ? "" : "x"}${item.quantity.toLocaleString("id-ID")}${item.unit === "kg" ? " kg" : ""}`}
          >
            {formatRupiah(item.subtotal)}
          </AmountRow>
        ))}
        {order.packageUse && (
          <AmountRow
            muted
            label={`Dibayar paket, ${formatQuantity(order.packageUse.kilos, "kg")}`}
            detail={order.packageUse.label}
          >
            -{formatRupiah(order.packageUse.amount)}
          </AmountRow>
        )}
        {order.benefit && (
          <AmountRow muted label={order.benefit.label}>
            -{formatRupiah(order.benefit.amount)}
          </AmountRow>
        )}
        {(order.items.length > 1 || order.benefit || order.packageUse) && (
          <AmountRow label="Total">{formatRupiah(order.total)}</AmountRow>
        )}
        {order.balanceDue > 0 && order.paid > 0 && (
          <AmountRow label="Sisa">{formatRupiah(order.balanceDue)}</AmountRow>
        )}
        <div className="flex items-center justify-between gap-3">
          <p className="text-[15px] text-text-muted">
            {order.hasLaundry
              ? `Janji ${formatRelativeLower(order.dueAt, order.timeZone, now)}`
              : "Pembelian paket"}
          </p>
          <PaymentChip order={order} />
        </div>
        {order.notes && <p className="text-[15px]">Catatan: {order.notes}</p>}
      </div>
    </Card>
  );
}

function Payments({ order, isOwner }: { order: Order; isOwner: boolean }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const refresh = useRefreshOrders();
  const voidPayment = useMutation(trpc.payments.void.mutationOptions({ onSettled: refresh }));
  if (order.payments.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold text-[15px]">Pembayaran</h2>
      <Card flush>
        <ul>
          {order.payments.map((payment) => (
            <li
              key={payment.id}
              className="flex flex-col gap-2 border-border border-b py-2.5 last:border-b-0"
            >
              <AmountRow
                label={METHOD_LABEL[payment.method]}
                detail={`${formatDateTime(payment.paidAt, order.timeZone)}, ${payment.receivedBy}`}
              >
                <span className={payment.voidReason === null ? "" : "text-text-muted line-through"}>
                  {formatRupiah(payment.amount)}
                </span>
              </AmountRow>
              {payment.voidReason !== null && (
                <p className="text-[13px]">Dibatalkan. {payment.voidReason}</p>
              )}
              {isOwner && payment.voidReason === null && !order.cancelled && order.hasLaundry && (
                <ReasonButton
                  danger
                  question={`Batalkan pembayaran ${formatRupiah(payment.amount)}? Sisa tagihan naik lagi.`}
                  confirm="Batalkan"
                  disabled={voidPayment.isPending}
                  onConfirm={(reason) => voidPayment.mutate({ shop, id: payment.id, reason })}
                >
                  Batalkan pembayaran
                </ReasonButton>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <FormError message={errorMessage(voidPayment.error)} />
    </section>
  );
}

function NextStep({ order, canPay }: { order: Order; canPay: boolean }) {
  const { shop, path } = useShop();
  const change = useChangeStatus(order.id);
  if (order.cancelled) return null;
  if (order.status === "completed")
    return canPay && order.hasLaundry ? (
      <ActionBar>
        <ButtonLink href={path(`/orders/${order.id}/completed`)}>Pesan selesai</ButtonLink>
      </ActionBar>
    ) : null;
  if (order.holdReason) return null;
  if (order.status === "ready")
    return canPay ? (
      <ActionBar>
        <ButtonLink href={path(`/orders/${order.id}/handover`)}>Serahkan cucian</ButtonLink>
      </ActionBar>
    ) : null;
  const next = nextStage(order.status);
  const later = laterStages(order.status);
  const readyLink = path(`/orders/${order.id}/ready`);
  return (
    <ActionBar>
      <FormError message={errorMessage(change.error)} />
      {(later.length > 0 || order.status !== "packing") && (
        <details>
          <summary className="flex min-h-12 cursor-pointer items-center justify-center font-semibold text-[15px] text-primary-pressed">
            Lewati tahap
          </summary>
          <div className="flex flex-wrap gap-2">
            {later.map((stage) => (
              <Button
                key={stage}
                size="md"
                variant="secondary"
                className="flex-1"
                disabled={change.isPending}
                onClick={() => change.mutate({ shop, id: order.id, from: order.status, to: stage })}
              >
                {STATUS_LABEL[stage]}
              </Button>
            ))}
            <ButtonLink size="md" variant="secondary" className="flex-1" href={readyLink}>
              Siap
            </ButtonLink>
          </div>
        </details>
      )}
      {next === "ready" || !next ? (
        <ButtonLink href={readyLink}>Tandai siap</ButtonLink>
      ) : (
        <Button
          disabled={change.isPending}
          onClick={() => change.mutate({ shop, id: order.id, from: order.status, to: next })}
        >
          Lanjut ke {STATUS_LABEL[next]}
        </Button>
      )}
    </ActionBar>
  );
}

export function OrderDetail({
  id,
  role,
  renderedAt,
}: {
  id: string;
  role: EmployeeRole;
  renderedAt: number;
}) {
  const { shop, path } = useShop();
  const trpc = useTRPC();
  const query = useOrder(id);
  const refresh = useRefreshOrders();
  const printer = usePrinter();
  const hold = useMutation(trpc.orders.hold.mutationOptions({ onSettled: refresh }));
  const release = useMutation(trpc.orders.release.mutationOptions({ onSettled: refresh }));
  const cancel = useMutation(trpc.orders.cancel.mutationOptions({ onSettled: refresh }));
  const now = Math.max(renderedAt, query.dataUpdatedAt);
  const order = query.data;
  if (!order)
    return (
      <>
        <ScreenHeader title="Nota" back={path("/orders")} />
        <LoadState query={query} />
      </>
    );
  const isOwner = role === "owner";
  const canPay = role !== "operator";
  const open = !order.cancelled && order.status !== "completed";
  return (
    <>
      <ScreenHeader title={`Nota ${order.number}`} back={path("/orders")}>
        {order.cancelled ? (
          <StatusChip tone="received">Dibatalkan</StatusChip>
        ) : order.holdReason ? (
          <StatusChip tone="alert">Ditahan</StatusChip>
        ) : (
          <LateChip order={order} now={now} />
        )}
      </ScreenHeader>
      <StaleNotice query={query} />
      {order.cancellation && (
        <Card>
          <p className="font-semibold text-[15px]">
            Dibatalkan {order.cancellation.by && `oleh ${order.cancellation.by}, `}
            {formatDateTime(order.cancellation.at, order.timeZone)}
          </p>
          <p className="text-[15px]">{order.cancellation.reason}</p>
        </Card>
      )}
      {order.holdReason && open && (
        <Card className="flex flex-col gap-3">
          <div>
            <p className="font-semibold text-[15px]">Ditahan: {order.holdReason}</p>
            <p className="text-[13px] text-text-muted">
              Hubungi pelanggan, lalu lepas supaya bisa dilanjutkan.
            </p>
          </div>
          <Button disabled={release.isPending} onClick={() => release.mutate({ shop, id })}>
            Lepas, lanjutkan pesanan
          </Button>
        </Card>
      )}
      <Summary order={order} now={now} />
      {order.hasLaundry && <OrderTimeline order={order} />}
      {order.status === "ready" && !order.cancelled && (
        <p className="text-[15px]">
          Disimpan di <strong>rak {order.shelf}</strong>, {order.bagCount} kantong.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        {open && !order.holdReason && (
          <ReasonButton
            question="Tahan pesanan ini? Statusnya berhenti sampai dilepas lagi."
            confirm="Tahan"
            disabled={hold.isPending}
            onConfirm={(reason) => hold.mutate({ shop, id, reason })}
          >
            Tahan pesanan
          </ReasonButton>
        )}
        <Button
          size="md"
          variant="outline"
          disabled={printer.isPending}
          onClick={() => printer.print({ documents: [receiptOf(order)] })}
        >
          Cetak ulang struk
        </Button>
        {open && (
          <Button
            size="md"
            variant="outline"
            disabled={printer.isPending}
            onClick={() => printer.print({ documents: labelsOf(order) })}
          >
            Cetak ulang label
          </Button>
        )}
        {open && canPay && order.balanceDue > 0 && (
          <ButtonLink size="md" variant="outline" href={path(`/orders/${id}/payment`)}>
            Terima bayar
          </ButtonLink>
        )}
      </div>
      <PrintStatus printer={printer} />
      <FormError message={errorMessage(hold.error ?? release.error)} />
      <Payments order={order} isOwner={isOwner} />
      {isOwner && !order.cancelled && (
        <ReasonButton
          danger
          question={
            order.paid > 0
              ? `Batalkan nota ini? Pembayaran ${formatRupiah(order.paid)} ikut dibatalkan, jadi kembalikan uangnya.`
              : "Batalkan nota ini? Nota tetap tersimpan sebagai catatan."
          }
          confirm="Batalkan nota"
          disabled={cancel.isPending}
          onConfirm={(reason) => cancel.mutate({ shop, id, reason })}
        >
          Batalkan nota
        </ReasonButton>
      )}
      <FormError message={errorMessage(cancel.error)} />
      <NextStep order={order} canPay={canPay} />
    </>
  );
}
