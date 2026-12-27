"use client";
import { useState } from "react";
import type { PaymentMethod } from "@/modules/payments/contract";
import { errorMessage } from "@/shared/api/errors";
import { formatRupiah } from "@/shared/lib/format";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/field";
import { Keypad } from "@/shared/ui/keypad";
import { ActionBar, ScreenHeader } from "@/shared/ui/screen";
import { Segmented } from "@/shared/ui/segmented";
import { likelyCash, likelyDeposits } from "./cash";
import { METHOD_OPTIONS } from "./labels";

type Mode = "full" | "deposit";

export function PaymentPad({
  back,
  total,
  totalLabel = "Total",
  allowDeposit,
  isBusy,
  error,
  onPay,
}: {
  back: string;
  total: number;
  totalLabel?: string;
  allowDeposit: boolean;
  isBusy: boolean;
  error: unknown;
  onPay: (payment: { method: PaymentMethod; amount: number }) => void;
}) {
  const [mode, setMode] = useState<Mode>("full");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [text, setText] = useState("");
  const typed = Number(text);

  const isDeposit = mode === "deposit";
  const countsCash = !isDeposit && method === "cash";
  // Nothing typed means the customer paid the exact amount.
  const received = countsCash && typed > 0 ? typed : total;
  const amount = isDeposit ? typed : total;
  const problem =
    isDeposit && typed > total
      ? `DP melebihi total. Pilih Lunas bila dibayar penuh.`
      : countsCash && received < total
        ? `Uangnya kurang ${formatRupiah(total - received)}. Pilih DP bila belum lunas.`
        : null;
  const quick = isDeposit ? likelyDeposits(total) : [total, ...likelyCash(total)].slice(0, 3);

  return (
    <>
      <ScreenHeader title="Bayar" back={back}>
        <span className="font-medium text-[13px] text-text-muted">
          {totalLabel} {formatRupiah(total)}
        </span>
      </ScreenHeader>
      {allowDeposit && (
        <Segmented<Mode>
          label="Dibayar"
          value={mode}
          options={[
            { value: "full", label: "Lunas" },
            { value: "deposit", label: "DP" },
          ]}
          onChange={(next) => {
            setMode(next);
            setText("");
          }}
        />
      )}
      <Segmented
        label="Cara bayar"
        value={method}
        options={METHOD_OPTIONS}
        onChange={(next) => {
          setMethod(next);
          if (!isDeposit) setText("");
        }}
      />
      <div className="flex items-end justify-between gap-3" aria-live="polite">
        <div>
          <p className="font-medium text-[13px] text-text-muted">
            {isDeposit ? "DP diterima" : countsCash ? "Uang diterima" : "Dibayar"}
          </p>
          <p className="font-bold text-[34px] tabular-nums leading-10">
            {formatRupiah(isDeposit ? typed : received)}
          </p>
        </div>
        {(isDeposit || countsCash) && (
          <div className="text-right">
            <p className="font-medium text-[13px] text-text-muted">
              {isDeposit ? "Sisa" : "Kembalian"}
            </p>
            <p className="font-semibold text-base tabular-nums">
              {formatRupiah(Math.max(0, isDeposit ? total - typed : received - total))}
            </p>
          </div>
        )}
      </div>
      {isDeposit || countsCash ? (
        <>
          {quick.length > 0 && (
            <div className="flex gap-2">
              {quick.map((value) => (
                <Button
                  key={value}
                  size="md"
                  variant="secondary"
                  className="flex-1 px-1"
                  onClick={() => setText(String(value))}
                >
                  {countsCash && value === total ? "Uang pas" : formatRupiah(value)}
                </Button>
              ))}
            </div>
          )}
          <Keypad value={text} onChange={setText} extra="000" />
        </>
      ) : (
        <p className="text-[15px]">
          Periksa dulu uangnya sudah masuk ke rekening toko, lalu tekan tombol di bawah.
        </p>
      )}
      <FormError message={problem ?? errorMessage(error)} />
      <ActionBar>
        <Button
          disabled={isBusy || problem !== null || amount <= 0}
          onClick={() => onPay({ method, amount })}
        >
          {isDeposit ? `Terima DP ${formatRupiah(typed)}` : `Terima ${formatRupiah(total)}`}
        </Button>
      </ActionBar>
    </>
  );
}
