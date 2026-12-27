"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock, ShieldCheck } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { Account } from "@/modules/identity/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { dayOf } from "@/shared/lib/dates";
import { formatLongDate, formatRelative } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button, ButtonLink } from "@/shared/ui/button";
import { LoadState, StaleNotice } from "@/shared/ui/feedback";
import { Field, FormError, PasswordField } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { Card } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { NewPasswordField } from "./new-password-field";

function useAccountRefresh() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: trpc.auth.account.queryKey() });
}

const CurrentPassword = ({ name }: { name: string }) => (
  <PasswordField
    label="Kata sandi sekarang"
    name={name}
    placeholder="Kata sandi Anda"
    icon={Lock}
    autoComplete="current-password"
    required
  />
);

function FormButtons({
  confirm,
  isBusy,
  onCancel,
}: {
  confirm: string;
  isBusy: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button size="md" variant="secondary" onClick={onCancel}>
        Batal
      </Button>
      <Button size="md" type="submit" disabled={isBusy}>
        {confirm}
      </Button>
    </div>
  );
}

function DisableForm({ onDone }: { onDone: () => void }) {
  const trpc = useTRPC();
  const refresh = useAccountRefresh();
  const disable = useMutation(
    trpc.auth.disableTwoFactor.mutationOptions({
      onSuccess: () => {
        refresh();
        onDone();
      },
    }),
  );
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={onSubmit((data) =>
        disable.mutate({ password: String(data.get("current")), code: String(data.get("code")) }),
      )}
    >
      <CurrentPassword name="current" />
      <Field
        label="Kode dari Google Authenticator"
        name="code"
        placeholder="Contoh: 481 902"
        autoComplete="one-time-code"
        autoCapitalize="characters"
        required
        help="HP hilang? Isi salah satu kode cadangan."
      />
      <FormError message={errorMessage(disable.error)} />
      <FormButtons confirm="Matikan" isBusy={disable.isPending} onCancel={onDone} />
    </form>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const trpc = useTRPC();
  const refresh = useAccountRefresh();
  const change = useMutation(
    trpc.auth.changeOwnPassword.mutationOptions({
      onSuccess: () => {
        refresh();
        onDone();
      },
    }),
  );
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={onSubmit((data) =>
        change.mutate({
          current: String(data.get("current")),
          password: String(data.get("password")),
        }),
      )}
    >
      <CurrentPassword name="current" />
      <NewPasswordField label="Kata sandi baru" />
      <p className="font-medium text-[13px] text-text-muted">HP lain akan keluar dari akun ini.</p>
      <FormError message={errorMessage(change.error)} />
      <FormButtons confirm="Simpan" isBusy={change.isPending} onCancel={onDone} />
    </form>
  );
}

function TwoFactorCard({ account }: { account: Account }) {
  const { path } = useShop();
  const [closing, setClosing] = useState(false);
  const isOn = account.twoFactorEnabled;
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-[15px]">Verifikasi 2 langkah</h2>
          <p className="font-medium text-[13px] text-text-muted">
            {isOn
              ? `Sisa ${account.recoveryCodesLeft} kode cadangan`
              : "Opsional, tambahan setelah kata sandi"}
          </p>
        </div>
        <StatusChip tone={isOn ? "completed" : "received"}>
          {isOn ? "Aktif" : "Tidak aktif"}
        </StatusChip>
      </div>
      {!isOn && (
        <>
          <p className="font-medium text-[13px]">
            Orang yang tahu kata sandi Anda tetap tidak bisa masuk tanpa kode dari HP Anda.
            {account.role === "owner" && " Disarankan untuk Pemilik."}
          </p>
          <ButtonLink size="md" variant="secondary" href={path("/settings/security/two-factor")}>
            <ShieldCheck aria-hidden size={20} />
            Aktifkan
          </ButtonLink>
        </>
      )}
      {isOn &&
        (closing ? (
          <DisableForm onDone={() => setClosing(false)} />
        ) : (
          <Button size="md" variant="danger" onClick={() => setClosing(true)}>
            Matikan
          </Button>
        ))}
    </Card>
  );
}

function PasswordCard({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-[15px]">Kata sandi</h2>
          <p className="font-medium text-[13px] text-text-muted">{children}</p>
        </div>
        {!open && (
          <button
            type="button"
            className="-my-2 min-h-12 cursor-pointer px-2 font-semibold text-[15px] text-primary-pressed"
            onClick={() => setOpen(true)}
          >
            Ganti
          </button>
        )}
      </div>
      {open && <PasswordForm onDone={() => setOpen(false)} />}
    </Card>
  );
}

export function AccountSecurity({
  timeZone,
  renderedAt,
}: {
  timeZone: string;
  renderedAt: number;
}) {
  const trpc = useTRPC();
  const onSettled = useAccountRefresh();
  const query = useQuery(trpc.auth.account.queryOptions());
  const end = useMutation(trpc.auth.endSession.mutationOptions({ onSettled }));
  if (!query.data) return <LoadState query={query} loading="Memuat akun..." />;
  const account = query.data;
  return (
    <>
      <StaleNotice query={query} />
      <p className="break-words text-[15px] text-text-muted">
        {account.name}, {account.email}
      </p>
      <TwoFactorCard account={account} />
      <PasswordCard>
        Diganti {formatLongDate(dayOf(new Date(account.passwordChangedAt), timeZone))}
      </PasswordCard>
      <h2 className="font-semibold text-lg">HP yang sedang masuk</h2>
      <Card flush>
        <ul>
          {account.sessions.map((session) => (
            <li
              key={session.id}
              className="flex min-h-[62px] items-center justify-between gap-3 border-border border-b py-2 last:border-b-0"
            >
              <div className="min-w-0">
                <p className="font-semibold text-[15px]">
                  {session.isCurrent ? "HP ini" : session.device}
                </p>
                <p className="font-medium text-[13px] text-text-muted">
                  {session.isCurrent && `${session.device}, `}
                  {session.isCurrent ? "sejak " : "Sejak "}
                  {formatRelative(session.signedInAt, timeZone, renderedAt).replace(/^./, (c) =>
                    c.toLowerCase(),
                  )}
                </p>
              </div>
              {session.isCurrent ? (
                <StatusChip tone="completed">Dipakai</StatusChip>
              ) : (
                <button
                  type="button"
                  disabled={end.isPending}
                  className="-my-2 min-h-12 shrink-0 cursor-pointer px-2 font-semibold text-[15px] text-status-alert"
                  onClick={() => end.mutate({ id: session.id })}
                >
                  Keluarkan
                </button>
              )}
            </li>
          ))}
        </ul>
      </Card>
      <FormError message={errorMessage(end.error)} />
    </>
  );
}
