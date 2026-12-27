"use client";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/field";
import { setPrintRoute, type usePrinter } from "./use-printer";

/** The order is already stored, so a failed print only offers other ways to print. */
export function PrintStatus({ printer }: { printer: ReturnType<typeof usePrinter> }) {
  const { lastJob, print } = printer;
  return (
    <>
      <p role="status" className="text-[15px] empty:hidden">
        {printer.isPending && "Mengirim ke printer..."}
        {printer.isSuccess && "Sudah dikirim ke printer."}
      </p>
      <FormError message={printer.error} />
      {printer.error && lastJob && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="md"
            variant="outline"
            onClick={() => {
              setPrintRoute("serial");
              print({ ...lastJob, choose: true });
            }}
          >
            Pilih printer lain
          </Button>
          <Button
            size="md"
            variant="outline"
            onClick={() => {
              setPrintRoute("rawbt");
              print(lastJob);
            }}
          >
            Lewat RawBT
          </Button>
        </div>
      )}
    </>
  );
}
