import { AppError } from "@/shared/lib/app-error";

type Detector = { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> };
type NativeDetector = {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
};

/** Chrome on Android reads QR codes itself. Elsewhere a reader served by this app is loaded. */
async function createDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: NativeDetector }).BarcodeDetector;
  if (Native && (await Native.getSupportedFormats()).includes("qr_code"))
    return new Native({ formats: ["qr_code"] });
  const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
  const wasm = new URL("zxing-wasm/reader/zxing_reader.wasm", import.meta.url).href;
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? wasm : prefix + path),
    },
  });
  return new BarcodeDetector({ formats: ["qr_code"] });
}

function cameraError(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError")
    return new AppError(
      "FORBIDDEN",
      "Kamera belum diizinkan. Buka izin situs di Chrome, lalu izinkan Kamera.",
    );
  if (name === "NotFoundError") return new AppError("NOT_FOUND", "Kamera tidak ditemukan.");
  if (name === "NotReadableError")
    return new AppError("CONFLICT", "Kamera sedang dipakai aplikasi lain. Tutup dulu.");
  return error;
}

/** Shows the camera in `video` and resolves with the first QR code, or null once aborted. */
export async function readQrFromCamera(video: HTMLVideoElement, signal: AbortSignal) {
  if (!navigator.mediaDevices)
    throw new AppError("RULE_VIOLATION", "Kamera hanya bisa dibuka lewat HTTPS atau localhost.");
  let stream: MediaStream | undefined;
  try {
    stream = await navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .catch((error) => {
        throw cameraError(error);
      });
    if (signal.aborted) return null;
    video.srcObject = stream;
    const [detector] = await Promise.all([createDetector(), video.play()]);
    while (!signal.aborted) {
      const [code] = await detector.detect(video);
      if (code) return code.rawValue;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return null;
  } catch (error) {
    // Closing the scanner interrupts the video, which is not a failure.
    if (signal.aborted) return null;
    throw error;
  } finally {
    for (const track of stream?.getTracks() ?? []) track.stop();
    video.srcObject = null;
  }
}
