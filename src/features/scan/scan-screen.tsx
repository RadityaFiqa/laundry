"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Flashlight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { readQrFromCamera } from "@/features/devices/qr-reader";
import { nextStage, STATUS_LABEL } from "@/features/orders/labels";
import { PaymentChip, StageChip } from "@/features/orders/order-chips";
import { useChangeStatus, useOrder } from "@/features/orders/use-order";
import type { OrderCard } from "@/modules/orders/contract";
import { parseLabelCode } from "@/printing/label-code";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { AppError } from "@/shared/lib/app-error";
import { useShop } from "@/shared/lib/use-shop";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState } from "@/shared/ui/feedback";
import { Field, FormError } from "@/shared/ui/field";
import { Link } from "@/shared/ui/link";

type Found = { orderId: string; bag: number | null };

function Camera({
  onRead,
  onError,
}: {
  onRead: (value: string) => void;
  onError: (error: unknown) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [torch, setTorch] = useState<boolean | null>(null);
  useEffect(() => {
    if (!video.current) return;
    const controller = new AbortController();
    readQrFromCamera(video.current, controller.signal).then(
      (value) => value !== null && onRead(value),
      onError,
    );
    return () => controller.abort();
  }, [onRead, onError]);
  const track = () => (video.current?.srcObject as MediaStream | null)?.getVideoTracks()[0];
  return (
    <>
      <video
        ref={video}
        muted
        playsInline
        aria-label="Gambar kamera"
        className="mx-auto aspect-square w-64 rounded-lg border-4 border-on-primary object-cover"
        onPlaying={() => {
          const abilities = track()?.getCapabilities?.() as { torch?: boolean } | undefined;
          setTorch(abilities?.torch ? false : null);
        }}
      />
      {torch !== null && (
        <button
          type="button"
          aria-label="Lampu"
          aria-pressed={torch}
          className="mx-auto grid size-12 cursor-pointer place-items-center rounded-md"
          onClick={() => {
            const constraint = { torch: !torch } as MediaTrackConstraintSet;
            track()
              ?.applyConstraints({ advanced: [constraint] })
              .then(() => setTorch(!torch))
              .catch(() => setTorch(null));
          }}
        >
          <Flashlight aria-hidden size={24} />
        </button>
      )}
    </>
  );
}

function FoundOrder({
  found,
  canPay,
  onAgain,
}: {
  found: Found;
  canPay: boolean;
  onAgain: () => void;
}) {
  const { shop, path } = useShop();
  const query = useOrder(found.orderId);
  const change = useChangeStatus(found.orderId);
  const order = query.data;
  if (!order)
    return (
      <>
        <LoadState query={query} />
        <Button size="md" variant="secondary" onClick={onAgain}>
          Pindai lagi
        </Button>
      </>
    );
  const next = nextStage(order.status);
  const blocked = order.cancelled || order.holdReason !== null;
  const primary = () => {
    if (change.isSuccess) return <Button onClick={onAgain}>Pindai berikutnya</Button>;
    if (blocked || order.status === "completed") return null;
    if (order.status === "ready")
      return canPay ? (
        <ButtonLink href={path(`/orders/${order.id}/handover`)}>Serahkan cucian</ButtonLink>
      ) : null;
    if (next === "ready")
      return <ButtonLink href={path(`/orders/${order.id}/ready`)}>Tandai siap</ButtonLink>;
    return (
      next && (
        <Button
          disabled={change.isPending}
          onClick={() => change.mutate({ shop, id: order.id, from: order.status, to: next })}
        >
          Lanjut ke {STATUS_LABEL[next]}
        </Button>
      )
    );
  };
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-lg tabular-nums">{order.number}</h2>
          <p className="font-medium text-[13px] text-text-muted">
            {order.customer.name},{" "}
            {found.bag
              ? `kantong ${found.bag} dari ${order.bagCount}`
              : `${order.bagCount} kantong`}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <StageChip order={order} />
          {order.status === "ready" && <PaymentChip order={order} />}
        </div>
      </div>
      {order.holdReason && <p className="text-[15px]">Ditahan: {order.holdReason}</p>}
      {change.isSuccess && (
        <p role="status" className="text-[15px]">
          Sudah dipindahkan ke {STATUS_LABEL[order.status]}.
        </p>
      )}
      <FormError message={errorMessage(change.error)} />
      {primary()}
      <div className="grid grid-cols-2 gap-2">
        <ButtonLink size="md" variant="secondary" href={path(`/orders/${order.id}`)}>
          Buka pesanan
        </ButtonLink>
        <Button size="md" variant="secondary" onClick={onAgain}>
          Pindai lagi
        </Button>
      </div>
    </>
  );
}

function TypeNumber({ onFound }: { onFound: (found: Found) => void }) {
  const { shop } = useShop();
  const trpc = useTRPC();
  const [query, setQuery] = useState("");
  const results = useQuery(
    trpc.orders.search.queryOptions({ shop, query }, { enabled: query !== "" }),
  );
  return (
    <>
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(String(new FormData(event.currentTarget).get("number")).trim());
        }}
      >
        <div className="flex-1">
          <Field
            label="Nomor nota"
            name="number"
            placeholder="2712-018"
            autoComplete="off"
            required
          />
        </div>
        <Button size="md" type="submit" disabled={results.isFetching}>
          Cari
        </Button>
      </form>
      {results.isError && <FormError message={errorMessage(results.error)} />}
      {results.data?.length === 0 && <p>Nota tidak ditemukan. Periksa nomornya.</p>}
      <ul className="max-h-60 overflow-y-auto">
        {results.data?.map((order: OrderCard) => (
          <li key={order.id} className="border-border border-b last:border-b-0">
            <button
              type="button"
              className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 text-left"
              onClick={() => onFound({ orderId: order.id, bag: null })}
            >
              <span className="font-semibold text-[15px]">
                {order.number}, {order.customerName}
              </span>
              <StageChip order={order} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ScanScreen({ canPay }: { canPay: boolean }) {
  const { path } = useShop();
  const [found, setFound] = useState<Found | null>(null);
  const [typing, setTyping] = useState(false);
  const read = useMutation({
    networkMode: "always",
    mutationFn: async (value: string) => {
      const label = parseLabelCode(value);
      if (!label) throw new AppError("VALIDATION", "Ini bukan label LaundryKu. Coba label lain.");
      return label;
    },
    onSuccess: ({ orderId, bag }) => setFound({ orderId, bag }),
  });
  const [cameraError, setCameraError] = useState<unknown>();
  const { mutate, reset } = read;
  const onRead = useCallback((value: string) => mutate(value), [mutate]);
  const onError = useCallback((error: unknown) => setCameraError(error), []);
  const again = () => {
    reset();
    setCameraError(undefined);
    setFound(null);
  };
  const problem = read.error ?? cameraError;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 bg-camera text-on-primary">
      <header className="flex items-center px-3 pt-2">
        <Link
          href={path("/orders")}
          aria-label="Tutup"
          className="grid size-12 place-items-center rounded-md"
        >
          <X aria-hidden size={24} />
        </Link>
        <h1 className="flex-1 pr-12 text-center font-semibold text-lg">Pindai label</h1>
      </header>
      {!typing && !found && !problem && <Camera onRead={onRead} onError={onError} />}
      {!typing && !found && (
        <div className="flex flex-col items-center gap-3 px-4 text-center">
          <p role={problem ? "alert" : undefined} className="text-[15px]">
            {problem
              ? problem instanceof AppError
                ? problem.message
                : "Kamera belum bisa dipakai. Ketik nomor notanya."
              : "Arahkan kamera ke kode QR di label kantong."}
          </p>
          {problem ? (
            <Button size="md" variant="secondary" onClick={again}>
              Coba lagi
            </Button>
          ) : null}
          <button
            type="button"
            className="min-h-12 cursor-pointer px-4 font-semibold text-[15px] text-on-primary underline"
            onClick={() => setTyping(true)}
          >
            Ketik nomor nota
          </button>
        </div>
      )}
      {(typing || found) && (
        <section className="mt-auto flex flex-col gap-3 rounded-t-lg bg-surface px-4 pt-5 pb-4 text-text">
          {found ? (
            <FoundOrder
              key={found.orderId}
              found={found}
              canPay={canPay}
              onAgain={() => {
                setTyping(false);
                again();
              }}
            />
          ) : (
            <>
              <TypeNumber onFound={setFound} />
              <Button size="md" variant="outline" onClick={() => setTyping(false)}>
                Pakai kamera
              </Button>
            </>
          )}
        </section>
      )}
    </main>
  );
}
