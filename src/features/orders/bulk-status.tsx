"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { OrderStatus } from "@/modules/orders/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { cn } from "@/shared/lib/cn";
import { formatQuantity } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ActionBar } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { nextStage, STAGES, STATUS_LABEL } from "./labels";
import { ShelfPicker } from "./shelf-picker";
import { useRefreshOrders } from "./use-order";

export function BulkStatus() {
  const { shop } = useShop();
  const trpc = useTRPC();
  const refresh = useRefreshOrders();
  const board = useQuery(trpc.orders.board.queryOptions({ shop }, { refetchInterval: 20_000 }));
  const shelves = useQuery(trpc.orders.shelves.queryOptions({ shop }));
  const [stage, setStage] = useState<OrderStatus>("received");
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [shelf, setShelf] = useState<string | null>(null);
  const change = useMutation(
    trpc.orders.changeStatuses.mutationOptions({
      onSettled: refresh,
      onSuccess: () => setPicked(new Set()),
    }),
  );
  if (!board.data) return <LoadState query={board} loading="Memuat pesanan..." />;
  const orders = board.data.orders.filter((order) => order.status === stage);
  const chosen = orders.filter((order) => picked.has(order.id) && !order.holdReason);
  const next = nextStage(stage) ?? "ready";
  const needsShelf = next === "ready";
  const kilos = Math.round(chosen.reduce((sum, order) => sum + order.kilos, 0) * 10) / 10;
  const toggle = (id: string) => {
    const copy = new Set(picked);
    if (!copy.delete(id)) copy.add(id);
    setPicked(copy);
  };
  return (
    <>
      <Notice>Hanya pesanan di tahap yang sama yang bisa diubah bersama.</Notice>
      <StaleNotice query={board} />
      <Segmented
        label="Tahap sekarang"
        value={stage}
        options={STAGES.filter((status) => status !== "ready").map((status) => ({
          value: status,
          label: STATUS_LABEL[status],
        }))}
        onChange={(status) => {
          setStage(status);
          setPicked(new Set());
          change.reset();
        }}
      />
      {change.data && (
        <div role="status" className="rounded-md bg-surface-blue p-3 text-[15px]">
          <p>{change.data.moved} pesanan dipindahkan.</p>
          {change.data.failed.map((row) => (
            <p key={row.id}>
              <strong>{row.number}</strong> belum: {row.message}
            </p>
          ))}
        </div>
      )}
      {orders.length === 0 && <p className="text-[15px]">Tidak ada pesanan di tahap ini.</p>}
      <ul className="flex flex-col gap-3">
        {orders.map((order) => (
          <li key={order.id}>
            <label
              className={cn(
                "flex min-h-16 items-center gap-3 rounded-lg border px-3.5 py-2.5",
                picked.has(order.id) && !order.holdReason
                  ? "border-primary bg-surface-blue"
                  : "border-border bg-surface",
              )}
            >
              <input
                type="checkbox"
                className="size-6 shrink-0 accent-primary"
                disabled={order.holdReason !== null}
                checked={picked.has(order.id) && !order.holdReason}
                onChange={() => toggle(order.id)}
              />
              <span className="flex-1">
                <span className="block font-semibold text-base tabular-nums">{order.number}</span>
                <span className="block font-medium text-[13px] text-text-muted">
                  {order.customerName}
                  {order.holdReason && `, ditahan: ${order.holdReason}`}
                </span>
              </span>
              <span className="font-medium text-[13px] text-text-muted">{order.quantityText}</span>
            </label>
          </li>
        ))}
      </ul>
      {needsShelf && chosen.length > 0 && shelves.data && (
        <ShelfPicker shelves={shelves.data} value={shelf} onChange={setShelf} />
      )}
      <ActionBar>
        <FormError message={errorMessage(change.error)} />
        <div className="flex justify-between">
          <p className="font-semibold text-[15px]">{chosen.length} pesanan dipilih</p>
          {kilos > 0 && (
            <p className="font-medium text-[13px] text-text-muted">{formatQuantity(kilos, "kg")}</p>
          )}
        </div>
        <Button
          disabled={chosen.length === 0 || change.isPending || (needsShelf && !shelf)}
          onClick={() =>
            change.mutate({
              shop,
              ids: chosen.map((order) => order.id),
              from: stage,
              to: next,
              ...(needsShelf && shelf ? { shelf } : {}),
            })
          }
        >
          Pindahkan ke {STATUS_LABEL[next]}
        </Button>
      </ActionBar>
    </>
  );
}
