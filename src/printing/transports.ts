/** Ways to hand finished printer commands to a printer. None of them knows what is printed. */
export type PrintTransport = (bytes: Uint8Array<ArrayBuffer>) => Promise<void>;

/** The message is written for shop staff. */
export class PrintError extends Error {
  override name = "PrintError";
}

type SerialPort = {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readonly writable: WritableStream<Uint8Array> | null;
};
type Serial = { getPorts(): Promise<SerialPort[]>; requestPort(): Promise<SerialPort> };

const serial = () => (navigator as Navigator & { serial?: Serial }).serial;

const nameOf = (error: unknown) => (error instanceof Error ? error.name : "");

async function pickPort(api: Serial, choose: boolean) {
  const [known] = choose ? [] : await api.getPorts();
  if (known) return known;
  try {
    return await api.requestPort();
  } catch (error) {
    if (nameOf(error) === "NotFoundError")
      throw new PrintError("Printer belum dipilih. Pilih printer dari daftar, lalu cetak lagi.");
    throw error;
  }
}

/**
 * Bluetooth Classic printers in Chrome. The port is opened for each print, because Android does
 * not reliably report a lost connection. Call it from a tap, or the printer list will not open.
 */
export const webSerialTransport =
  ({ choose = false } = {}): PrintTransport =>
  async (bytes) => {
    const api = serial();
    if (!api)
      throw new PrintError("Browser ini belum bisa mencetak langsung. Pakai Chrome atau RawBT.");
    const port = await pickPort(api, choose);
    try {
      await port.open({ baudRate: 9600 });
    } catch (error) {
      throw new PrintError(
        nameOf(error) === "InvalidStateError"
          ? "Printer masih mencetak. Tunggu sebentar, lalu coba lagi."
          : "Printer tidak tersambung. Nyalakan printer dan Bluetooth, lalu coba lagi.",
      );
    }
    try {
      if (!port.writable) throw new Error("Port is not writable");
      const writer = port.writable.getWriter();
      try {
        await writer.write(bytes);
        await writer.close();
      } finally {
        writer.releaseLock();
      }
    } catch {
      throw new PrintError("Cetakan terputus. Periksa kertas dan printer, lalu cetak ulang.");
    } finally {
      await port.close().catch(() => {});
    }
  };

export function rawBtUrl(bytes: Uint8Array) {
  const base64 = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  return `intent:base64,${base64}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}

/** Backup: the RawBT app prints. The browser never learns whether that worked. */
export const rawBtTransport: PrintTransport = async (bytes) => {
  if (!/Android/i.test(navigator.userAgent)) throw new PrintError("RawBT hanya ada di HP Android.");
  window.location.href = rawBtUrl(bytes);
};
