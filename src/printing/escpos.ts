import ReceiptPrinterEncoder from "@point-of-sale/receipt-printer-encoder";
import { LINE_WIDTH, type PrintBlock } from "./documents";

/** Turns blocks into ESC/POS bytes. */
export function encodeEscPos(blocks: PrintBlock[]): Uint8Array<ArrayBuffer> {
  const encoder = new ReceiptPrinterEncoder({
    language: "esc-pos",
    columns: LINE_WIDTH,
    newline: "\n",
  }).initialize();
  for (const block of blocks) {
    if (block.kind === "line") encoder.align("left").line(block.text.trimEnd());
    else if (block.kind === "center") encoder.align("center").line(block.text);
    else if (block.kind === "title")
      encoder.align("center").bold(true).size(2, 2).line(block.text).size(1, 1).bold(false);
    else encoder.align("center").qrcode(block.value, { model: 2, size: 6, errorlevel: "m" });
  }
  // Moves the end of the paper past the tear bar.
  return new Uint8Array(encoder.align("left").newline(4).encode());
}
