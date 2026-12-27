"use client";
import { useMutation } from "@tanstack/react-query";
import type { PrintBlock } from "@/printing/documents";
import { encodeEscPos } from "@/printing/escpos";
import { PrintError, rawBtTransport, webSerialTransport } from "@/printing/transports";
import { createStoredValue, useStoredValue } from "@/shared/lib/stored-value";

export type PrintRoute = "serial" | "rawbt";

/** How this phone reaches the printer. Remembered per phone. */
const route = createStoredValue<PrintRoute>("laundryku.print-route", (value) =>
  value === "rawbt" ? "rawbt" : "serial",
);
export const usePrintRoute = () => useStoredValue(route) ?? "serial";
export const setPrintRoute = (value: PrintRoute) => route.write(value);

type Job = { documents: PrintBlock[][]; choose?: boolean };

export function usePrinter() {
  const print = useMutation({
    networkMode: "always", // Printing does not need the internet.
    mutationFn: async ({ documents, choose }: Job) => {
      const parts = documents.map(encodeEscPos);
      const bytes = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
      let offset = 0;
      for (const part of parts) {
        bytes.set(part, offset);
        offset += part.length;
      }
      const send = route.read() === "rawbt" ? rawBtTransport : webSerialTransport({ choose });
      await send(bytes);
    },
  });
  return {
    print: print.mutate,
    isPending: print.isPending,
    isSuccess: print.isSuccess,
    lastJob: print.variables,
    error: print.error
      ? print.error instanceof PrintError
        ? print.error.message
        : "Printer belum bisa dipakai. Coba lagi."
      : undefined,
  };
}
