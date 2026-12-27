import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { toDataURL } from "qrcode";
import { DeviceTest } from "@/features/devices/device-test";
import { sampleLabel } from "@/printing/samples";

export const metadata: Metadata = { title: "Uji printer dan kamera" };

/** Exists only under `next dev`. */
export default async function DevicesPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const code = sampleLabel().find((block) => block.kind === "qr");
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-4">
      <h1 className="font-bold text-2xl">Uji printer dan kamera</h1>
      <DeviceTest sampleQr={await toDataURL(code?.value ?? "", { margin: 4, width: 440 })} />
    </main>
  );
}
