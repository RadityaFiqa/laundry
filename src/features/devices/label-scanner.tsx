"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/shared/ui/button";
import { readQrFromCamera } from "./qr-reader";

type Props = {
  onRead: (value: string) => void;
  onError: (error: unknown) => void;
  onClose: () => void;
};

/** Pass stable callbacks: a new one restarts the camera. */
export function LabelScanner({ onRead, onError, onClose }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!video.current) return;
    const controller = new AbortController();
    readQrFromCamera(video.current, controller.signal).then(
      (value) => value !== null && onRead(value),
      onError,
    );
    return () => controller.abort();
  }, [onRead, onError]);
  return (
    <div className="flex flex-col gap-3">
      <video
        ref={video}
        muted
        playsInline
        aria-label="Gambar kamera"
        className="aspect-square w-full rounded-lg bg-text object-cover"
      />
      <p className="text-center text-[15px]">Arahkan kamera ke kode QR di label kantong.</p>
      <Button size="md" variant="outline" onClick={onClose}>
        Tutup kamera
      </Button>
    </div>
  );
}
