"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC, useTRPCClient } from "@/shared/api/trpc";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { CodeInput } from "@/shared/ui/code-input";
import { CopyButton } from "@/shared/ui/copy-button";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ActionBar, Card } from "@/shared/ui/screen";

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[28px_1fr] gap-3 border-border border-b py-3 last:border-b-0">
      <span className="grid size-7 place-items-center rounded-full bg-surface-blue font-bold text-primary-pressed">
        {number}
      </span>
      <div className="flex min-w-0 flex-col gap-2.5">
        <p className="font-semibold text-[15px] leading-7">{title}</p>
        {children}
      </div>
    </li>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <h2 className="font-bold text-2xl">Simpan 10 kode cadangan</h2>
      <p>
        Pakai salah satunya kalau HP Anda hilang. Tiap kode hanya bisa dipakai sekali, dan daftar
        ini tidak tampil lagi.
      </p>
      <Card>
        <ul aria-label="Kode cadangan" className="grid grid-cols-2 gap-x-4 gap-y-3 py-1">
          {codes.map((code) => (
            <li key={code} className="text-center font-mono text-base">
              {code.slice(0, 5)}-{code.slice(5)}
            </li>
          ))}
        </ul>
      </Card>
      <CopyButton text={codes.join("\n")}>Salin semua kode</CopyButton>
      <Notice>Tulis di kertas atau simpan di luar HP ini.</Notice>
      <ActionBar>
        <Button onClick={onDone}>Sudah saya simpan</Button>
      </ActionBar>
    </div>
  );
}

export function TwoFactorSetup() {
  const { path } = useShop();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const queryClient = useQueryClient();
  const router = useRouter();
  // The secret stays the same while this page is open, and is forgotten when it closes.
  const setup = useQuery({
    queryKey: ["two-factor-setup"],
    queryFn: () => client.auth.startTwoFactor.mutate(),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
  });
  const enable = useMutation(trpc.auth.enableTwoFactor.mutationOptions({ gcTime: 0 }));

  if (enable.data)
    return (
      <RecoveryCodes
        codes={enable.data.recoveryCodes}
        onDone={() => {
          queryClient.invalidateQueries({ queryKey: trpc.auth.account.queryKey() });
          router.replace(path("/settings/security"));
        }}
      />
    );
  if (!setup.data) return <LoadState query={setup} loading="Menyiapkan kode QR..." />;
  return (
    <form
      className="flex flex-1 flex-col gap-3"
      action={(form) => enable.mutate({ code: String(form.get("code")) })}
    >
      <h2 className="font-bold text-2xl">Pasang Google Authenticator</h2>
      <Card flush>
        <ol>
          <Step number={1} title="Pasang aplikasi Google Authenticator">
            <p className="font-medium text-[13px] text-text-muted">Gratis di Play Store.</p>
          </Step>
          <Step number={2} title="Tambahkan akun LaundryKu">
            <a
              href={setup.data.uri}
              className="flex min-h-12 items-center justify-center gap-2 rounded-md bg-surface-blue px-3 font-semibold text-[15px] text-primary-pressed"
            >
              <Smartphone aria-hidden size={20} />
              Buka Google Authenticator
            </a>
            <div className="flex items-center gap-3">
              {/* biome-ignore lint/performance/noImgElement: a data URL has nothing to optimize */}
              <img src={setup.data.qr} alt="Kode QR Authenticator" className="size-36" />
              <p className="font-medium text-[13px] text-text-muted">
                Aplikasinya di HP lain? Pindai kode QR ini.
              </p>
            </div>
            <details className="font-medium text-[13px] text-text-muted">
              <summary className="min-h-8 cursor-pointer">
                Tidak bisa memindai? Ketik kunci ini
              </summary>
              <code className="break-all text-text">{setup.data.secret}</code>
            </details>
          </Step>
          <Step number={3} title="Masukkan enam angka yang muncul">
            <CodeInput />
          </Step>
        </ol>
      </Card>
      <FormError message={errorMessage(enable.error)} />
      <p className="font-medium text-[13px] text-text-muted">
        Setelah aktif, Anda mendapat 10 kode cadangan. Simpan di luar HP ini.
      </p>
      <ActionBar>
        <Button type="submit" disabled={enable.isPending}>
          Aktifkan
        </Button>
      </ActionBar>
    </form>
  );
}
