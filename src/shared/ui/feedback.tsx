"use client";
import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { errorMessage } from "@/shared/api/errors";
import { cn } from "@/shared/lib/cn";
import { Button } from "./button";

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "alert";
  children: ReactNode;
}) {
  const isAlert = tone === "alert";
  return (
    <div
      role={isAlert ? "alert" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3.5 py-2.5 font-medium text-[13px]",
        isAlert ? "bg-status-alert text-status-alert-text" : "bg-surface-blue",
      )}
    >
      <Info aria-hidden size={20} className={cn("shrink-0", !isAlert && "text-primary")} />
      <div>{children}</div>
    </div>
  );
}

/** For a query without data yet: loading, or failed with a way to try again. */
export function LoadState({
  query,
  loading = "Memuat...",
}: {
  query: { isError: boolean; error: unknown; refetch: () => unknown };
  loading?: string;
}) {
  if (!query.isError) return <p className="text-text-muted">{loading}</p>;
  return (
    <div className="flex flex-col gap-3">
      <p role="alert">{errorMessage(query.error)}</p>
      <Button variant="secondary" onClick={() => query.refetch()}>
        Coba lagi
      </Button>
    </div>
  );
}

/** For a query that still shows older data after a failed refresh. */
export function StaleNotice({ query }: { query: { isError: boolean } }) {
  if (!query.isError) return null;
  return (
    <p role="status" className="rounded-md bg-surface-blue p-3 text-[15px]">
      Belum bisa memuat data terbaru. Yang tampil adalah data terakhir.
    </p>
  );
}
