"use client";
import { type ReactNode, useState } from "react";
import { Button } from "./button";

/** Asks once more in place, for actions that are hard to take back. */
export function ConfirmButton({
  children,
  question,
  confirm,
  onConfirm,
  disabled,
  danger = false,
}: {
  children: ReactNode;
  question: string;
  confirm: string;
  onConfirm: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <Button
        size="md"
        variant={danger ? "danger" : "outline"}
        disabled={disabled}
        onClick={() => setAsking(true)}
      >
        {children}
      </Button>
    );
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border border-border-control bg-surface p-3.5">
      <legend className="sr-only">Konfirmasi</legend>
      <p className="text-[15px]">{question}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button size="md" variant="secondary" onClick={() => setAsking(false)}>
          Batal
        </Button>
        <Button
          size="md"
          variant="danger"
          disabled={disabled}
          onClick={() => {
            setAsking(false);
            onConfirm();
          }}
        >
          {confirm}
        </Button>
      </div>
    </fieldset>
  );
}
