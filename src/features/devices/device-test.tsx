"use client";
import { useMutation } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import type { PrintBlock } from "@/printing/documents";
import { encodeEscPos } from "@/printing/escpos";
import { parseLabelCode } from "@/printing/label-code";
import { sampleLabel, sampleReceipt } from "@/printing/samples";
import {
  PrintError,
  type PrintTransport,
  rawBtTransport,
  webSerialTransport,
} from "@/printing/transports";
import { AppError } from "@/shared/lib/app-error";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/field";
import { LabelScanner } from "./label-scanner";

const TRANSPORTS = {
  serial: { label: "Langsung", send: webSerialTransport() },
  rawbt: { label: "Lewat RawBT", send: rawBtTransport },
} satisfies Record<string, { label: string; send: PrintTransport }>;
type TransportId = keyof typeof TRANSPORTS;

const messageOf = (error: unknown) => {
  if (!error) return undefined;
  return error instanceof PrintError || error instanceof AppError
    ? error.message
    : "Perangkat belum bisa dipakai. Coba lagi.";
};

function Preview({ title, blocks }: { title: string; blocks: PrintBlock[] }) {
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="font-semibold text-[15px]">{title}</figcaption>
      <div className="mx-auto w-fit whitespace-pre rounded-md border border-border bg-surface p-3 font-mono text-[13px]">
        {blocks.map((block, index) => (
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: the sample never changes order
            key={index}
            className={cn(
              block.kind !== "line" && "text-center",
              block.kind === "title" && "font-bold text-2xl",
            )}
          >
            {block.kind === "qr" ? "[ Kode QR ]" : block.text}
          </p>
        ))}
      </div>
    </figure>
  );
}

/** Development only: proves the shop's own printer and phone work before other screens rely on them. */
export function DeviceTest({ sampleQr }: { sampleQr: string }) {
  const [transport, setTransport] = useState<TransportId>("serial");
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState<string>();
  const [scanError, setScanError] = useState<unknown>();
  const print = useMutation({
    networkMode: "always", // Printing does not need the internet.
    mutationFn: ({ blocks, send }: { blocks: PrintBlock[]; send: PrintTransport }) =>
      send(encodeEscPos(blocks)),
  });
  const onRead = useCallback((value: string) => {
    setScanned(value);
    setScanning(false);
  }, []);
  const onScanError = useCallback((error: unknown) => {
    setScanError(error);
    setScanning(false);
  }, []);

  const { send } = TRANSPORTS[transport];
  const label = scanned === undefined ? null : parseLabelCode(scanned);

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="font-bold text-lg">Cetak</h2>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="mb-1.5 font-semibold text-[15px]">Cara mengirim</legend>
          {(Object.keys(TRANSPORTS) as TransportId[]).map((id) => (
            <label
              key={id}
              className="flex min-h-12 items-center gap-2 rounded-md border border-border-control bg-surface px-3 text-[15px]"
            >
              <input
                type="radio"
                name="transport"
                checked={transport === id}
                onChange={() => setTransport(id)}
              />
              {TRANSPORTS[id].label}
            </label>
          ))}
        </fieldset>
        <Button
          disabled={print.isPending}
          onClick={() => print.mutate({ blocks: sampleReceipt(), send })}
        >
          Cetak struk contoh
        </Button>
        <Button
          variant="secondary"
          disabled={print.isPending}
          onClick={() => print.mutate({ blocks: sampleLabel(), send })}
        >
          Cetak label contoh
        </Button>
        {transport === "serial" && (
          <Button
            size="md"
            variant="outline"
            disabled={print.isPending}
            onClick={() =>
              print.mutate({ blocks: sampleLabel(), send: webSerialTransport({ choose: true }) })
            }
          >
            Pilih printer lain, lalu cetak label
          </Button>
        )}
        <p role="status" className="text-[15px] empty:hidden">
          {print.isPending && "Mengirim ke printer..."}
          {print.isSuccess && "Sudah dikirim. Periksa hasilnya di kertas."}
        </p>
        <FormError message={messageOf(print.error)} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-bold text-lg">Pindai</h2>
        {scanning ? (
          <LabelScanner onRead={onRead} onError={onScanError} onClose={() => setScanning(false)} />
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              setScanned(undefined);
              setScanError(undefined);
              setScanning(true);
            }}
          >
            Pindai label
          </Button>
        )}
        <div role="status" className="break-all text-[15px] empty:hidden">
          {label && (
            <p>
              Label terbaca: kantong {label.bag}, ID pesanan {label.orderId}
            </p>
          )}
          {scanned !== undefined && !label && <p>Ini bukan label LaundryKu. Isinya: {scanned}</p>}
        </div>
        <FormError message={messageOf(scanError)} />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-bold text-lg">Contoh isi</h2>
        <Preview title="Struk pelanggan" blocks={sampleReceipt()} />
        <Preview title="Label kantong" blocks={sampleLabel()} />
        <figure className="flex flex-col items-center gap-2">
          <figcaption className="self-start font-semibold text-[15px]">
            QR label, untuk mencoba pemindai tanpa printer
          </figcaption>
          {/* biome-ignore lint/performance/noImgElement: a data URL has nothing to optimize */}
          <img src={sampleQr} alt="Kode QR label contoh" width={220} height={220} />
        </figure>
      </section>
    </>
  );
}
