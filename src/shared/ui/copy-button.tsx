"use client";
import { Check, Copy } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "./button";

export function CopyButton({ text, children }: { text: string; children: ReactNode }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const Icon = state === "copied" ? Check : Copy;
  return (
    <Button
      size="md"
      variant="secondary"
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => setState("copied"),
          () => setState("failed"),
        )
      }
    >
      <Icon aria-hidden size={20} />
      <span role="status">
        {state === "copied"
          ? "Tersalin"
          : state === "failed"
            ? "Belum tersalin. Tekan lama teksnya."
            : children}
      </span>
    </Button>
  );
}
