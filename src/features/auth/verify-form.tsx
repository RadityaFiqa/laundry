"use client";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { CodeInput } from "@/shared/ui/code-input";
import { Field, FormError } from "@/shared/ui/field";
import { Mascot } from "@/shared/ui/mascot";
import { ActionBar } from "@/shared/ui/screen";

const linkButton = "min-h-12 cursor-pointer font-semibold text-[15px] text-primary";

export function VerifyForm() {
  const [lostPhone, setLostPhone] = useState(false);
  const trpc = useTRPC();
  const router = useRouter();
  const verify = useMutation(
    trpc.auth.verify.mutationOptions({ onSuccess: () => router.replace("/orders") }),
  );
  const recover = useMutation(trpc.auth.recover.mutationOptions());

  if (recover.data)
    return (
      <div className="flex flex-1 flex-col gap-4">
        <Mascot pose="happy" className="h-52" />
        <div className="text-center">
          <h2 className="font-bold text-2xl">Anda sudah masuk</h2>
          <p className="text-text-muted">
            Sisa kode cadangan: {recover.data.remainingCodes}. Kalau HP lama hilang, pasang
            Authenticator di HP baru sekarang.
          </p>
        </div>
        <ActionBar>
          <Button onClick={() => router.replace("/login/setup")}>Pasang di HP baru</Button>
          <Button variant="secondary" onClick={() => router.replace("/orders")}>
            Nanti saja
          </Button>
        </ActionBar>
      </div>
    );

  const active = lostPhone ? recover : verify;
  return (
    <form
      className="flex flex-1 flex-col gap-3"
      action={(form) => active.mutate({ code: String(form.get("code")) })}
    >
      <Mascot pose="curious" className="h-52" />
      <div className="text-center">
        <h2 className="font-bold text-2xl">
          {lostPhone ? "Masukkan kode cadangan" : "Masukkan kode"}
        </h2>
        <p className="text-text-muted">
          {lostPhone
            ? "Isi salah satu dari 10 kode yang Anda simpan saat memasang verifikasi."
            : "Buka Google Authenticator, lalu salin enam angka untuk LaundryKu."}
        </p>
      </div>
      {lostPhone ? (
        <Field
          key="recovery"
          label="Kode cadangan"
          name="code"
          placeholder="XXXXX-XXXXX"
          autoCapitalize="characters"
          autoComplete="off"
          help="Tiap kode hanya bisa dipakai sekali."
          required
        />
      ) : (
        <>
          <CodeInput key="totp" />
          <p className="text-center font-medium text-[13px] text-text-muted">
            Kode berganti tiap 30 detik.
          </p>
        </>
      )}
      <FormError message={errorMessage(active.error)} />
      <button type="button" className={linkButton} onClick={() => setLostPhone(!lostPhone)}>
        {lostPhone ? "Pakai Google Authenticator" : "HP hilang? Pakai kode cadangan"}
      </button>
      <ActionBar>
        <Button type="submit" disabled={active.isPending}>
          Verifikasi
        </Button>
      </ActionBar>
    </form>
  );
}
