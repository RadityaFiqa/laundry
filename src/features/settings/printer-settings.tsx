"use client";
import { PrintStatus } from "@/features/printing/print-status";
import { setPrintRoute, usePrinter, usePrintRoute } from "@/features/printing/use-printer";
import { sampleLabel, sampleReceipt } from "@/printing/samples";
import { Button } from "@/shared/ui/button";
import { Segmented } from "@/shared/ui/segmented";

export function PrinterSettings() {
  const route = usePrintRoute();
  const printer = usePrinter();
  return (
    <>
      <Segmented
        label="Cara mencetak dari HP ini"
        showLabel
        value={route}
        options={[
          { value: "serial", label: "Langsung" },
          { value: "rawbt", label: "Lewat RawBT" },
        ]}
        onChange={setPrintRoute}
      />
      <p className="text-[15px]">
        {route === "serial"
          ? "Pasangkan printer dulu di pengaturan Bluetooth HP, lalu cetak contoh. Chrome akan meminta Anda memilih printernya."
          : "Pasang aplikasi RawBT dari Play Store, pilih printernya di sana, lalu cetak contoh."}
      </p>
      <Button
        disabled={printer.isPending}
        onClick={() => printer.print({ documents: [sampleReceipt()] })}
      >
        Cetak contoh struk
      </Button>
      <Button
        size="md"
        variant="outline"
        disabled={printer.isPending}
        onClick={() => printer.print({ documents: [sampleLabel()] })}
      >
        Cetak contoh label
      </Button>
      <PrintStatus printer={printer} />
    </>
  );
}
