"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/shared/ui/button";

const HOUR = 3_600_000;

/** Offers a new version. It never reloads by itself, and stays quiet while an order is being made. */
export function AppUpdates() {
  const path = usePathname();
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let registration: ServiceWorkerRegistration | undefined;
    const check = () => {
      if (document.visibilityState === "visible") registration?.update().catch(() => {});
    };
    navigator.serviceWorker
      .register("/sw.js")
      .then((found) => {
        registration = found;
        // Without a controller this is the first visit, not an update.
        const offer = () => {
          if (found.waiting && navigator.serviceWorker.controller) setWaiting(found.waiting);
        };
        offer();
        found.addEventListener("updatefound", () =>
          found.installing?.addEventListener("statechange", offer),
        );
      })
      .catch(() => {}); // The app works without it.
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, HOUR);
    return () => {
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
    };
  }, []);

  const isBusy = path.startsWith("/orders/new") || /\/(payment|handover)$/.test(path);
  if (!waiting || isBusy) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-30 mx-auto flex max-w-md items-center justify-between gap-3 border-border border-b bg-surface-blue px-4 py-2"
    >
      <p className="font-semibold text-[15px]">Versi baru tersedia</p>
      <Button
        size="md"
        variant="outline"
        onClick={() => {
          navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), {
            once: true,
          });
          waiting.postMessage("activate");
        }}
      >
        Muat ulang
      </Button>
    </div>
  );
}
