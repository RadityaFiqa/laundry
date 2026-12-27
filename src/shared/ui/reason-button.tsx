"use client";
import { type ReactNode, useState } from "react";
import { Button } from "./button";
import { Field } from "./field";

/** For actions that must leave a reason behind. */
export function ReasonButton({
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
  onConfirm: (reason: string) => void;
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
    <form
      className="col-span-full flex flex-col gap-3 rounded-lg border border-border-control bg-surface p-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        setAsking(false);
        onConfirm(String(new FormData(event.currentTarget).get("reason")));
      }}
    >
      <p className="text-[15px]">{question}</p>
      <Field
        label="Alasan"
        name="reason"
        placeholder="Misalnya salah timbang"
        required
        minLength={3}
        maxLength={200}
        autoFocus
      />
      <div className="grid grid-cols-2 gap-2">
        <Button size="md" variant="secondary" onClick={() => setAsking(false)}>
          Batal
        </Button>
        <Button size="md" type="submit" variant="danger" disabled={disabled}>
          {confirm}
        </Button>
      </div>
    </form>
  );
}
