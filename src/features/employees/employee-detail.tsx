"use client";
import { useMutation } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Team } from "@/modules/identity/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { formatRelativeLower } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { Button } from "@/shared/ui/button";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ActionBar, Card, ScreenHeader } from "@/shared/ui/screen";
import { ShareLink } from "@/shared/ui/share-link";
import { StatusChip } from "@/shared/ui/status-chip";
import { type Access, AccessPicker, isComplete } from "./access-picker";
import { useTeam, useTeamRefresh } from "./use-team";

type Clock = { timeZone: string; renderedAt: number };
type Shops = Team["shops"];

function PendingPerson({
  person,
  shops,
  clock,
}: {
  person: Team["pending"][number];
  shops: Shops;
  clock: Clock;
}) {
  const { path } = useShop();
  const trpc = useTRPC();
  const router = useRouter();
  const refresh = useTeamRefresh();
  const [access, setAccess] = useState<Access>({
    role: "cashier",
    shopIds: shops.length === 1 ? shops.map((shop) => shop.id) : [],
  });
  const options = {
    onSuccess: () => router.replace(path("/settings/employees")),
    onSettled: refresh,
  };
  const approve = useMutation(trpc.employees.approve.mutationOptions(options));
  const reject = useMutation(trpc.employees.reject.mutationOptions(options));
  const isBusy = approve.isPending || reject.isPending || approve.isSuccess || reject.isSuccess;
  return (
    <>
      <ScreenHeader title="Pendaftaran baru" back={path("/settings/employees")} />
      <Card>
        <h2 className="font-semibold text-lg">{person.name}</h2>
        <p className="break-words font-medium text-[13px] text-text-muted">
          {person.email}
          <br />
          Mendaftar {formatRelativeLower(person.requestedAt, clock.timeZone, clock.renderedAt)}
        </p>
      </Card>
      <AccessPicker title="Pilih peran" value={access} shops={shops} onChange={setAccess} />
      <Notice>Setujui hanya bila Anda mengenal orang ini.</Notice>
      <FormError message={errorMessage(approve.error ?? reject.error)} />
      <ActionBar>
        <div className="grid grid-cols-[2fr_3fr] gap-2">
          <Button
            variant="danger"
            disabled={isBusy}
            onClick={() => reject.mutate({ id: person.id })}
          >
            Tolak
          </Button>
          <Button
            disabled={isBusy || !isComplete(access)}
            onClick={() => approve.mutate({ id: person.id, ...access })}
          >
            Setujui
          </Button>
        </div>
      </ActionBar>
    </>
  );
}

function MemberDetail({
  member,
  shops,
  clock,
}: {
  member: Team["members"][number];
  shops: Shops;
  clock: Clock;
}) {
  const { path } = useShop();
  const trpc = useTRPC();
  const onSettled = useTeamRefresh();
  const [access, setAccess] = useState<Access>({ role: member.role, shopIds: member.shopIds });
  const change = useMutation(trpc.employees.changeAccess.mutationOptions({ onSettled }));
  const setActive = useMutation(trpc.employees.setActive.mutationOptions({ onSettled }));
  const resetTwoFactor = useMutation(trpc.employees.resetTwoFactor.mutationOptions({ onSettled }));
  // Shown once: the server keeps only its hash.
  const link = useMutation(
    trpc.employees.createPasswordLink.mutationOptions({ onSettled, gcTime: 0 }),
  );
  return (
    <>
      <ScreenHeader title={member.name} back={path("/settings/employees")} />
      <Card flush>
        <div className="flex items-center justify-between gap-3 border-border border-b py-3">
          <div className="min-w-0">
            <p className="break-words font-semibold text-[15px]">{member.email}</p>
            <p className="font-medium text-[13px] text-text-muted">
              {member.lastLoginAt
                ? `Terakhir masuk ${formatRelativeLower(member.lastLoginAt, clock.timeZone, clock.renderedAt)}`
                : "Belum pernah masuk"}
            </p>
          </div>
          <StatusChip tone={member.isActive ? "completed" : "received"}>
            {member.isActive ? "Aktif" : "Nonaktif"}
          </StatusChip>
        </div>
        <div className="flex min-h-11 items-center justify-between gap-3 text-[13px]">
          <span className="font-medium text-text-muted">Verifikasi 2 langkah</span>
          <span className="font-semibold text-[15px]">
            {member.twoFactorEnabled ? "Aktif" : "Tidak dipakai"}
          </span>
        </div>
      </Card>
      {member.isActive ? (
        <>
          <AccessPicker title="Peran" value={access} shops={shops} onChange={setAccess} />
          <section className="flex flex-col gap-2.5">
            <h2 className="font-semibold text-lg">Tidak bisa masuk?</h2>
            {link.data ? (
              <ShareLink
                link={link.data.link}
                text={`Tautan kata sandi baru untuk ${member.name}`}
              />
            ) : (
              <Button
                size="md"
                variant="secondary"
                disabled={link.isPending}
                onClick={() => link.mutate({ id: member.id })}
              >
                <KeyRound aria-hidden size={20} />
                Bagikan tautan kata sandi baru
              </Button>
            )}
            <p className="font-medium text-[13px] text-text-muted">
              Berlaku 30 menit dan sekali pakai. Kirim langsung kepada orangnya.
            </p>
            {member.twoFactorEnabled && (
              <ConfirmButton
                question={`Matikan verifikasi 2 langkah ${member.name}? Lakukan hanya bila HP-nya hilang. Semua HP di akun ini akan keluar.`}
                confirm="Matikan"
                disabled={resetTwoFactor.isPending}
                onConfirm={() => resetTwoFactor.mutate({ id: member.id })}
              >
                HP hilang? Matikan verifikasi
              </ConfirmButton>
            )}
          </section>
          <ConfirmButton
            danger
            question={`Nonaktifkan akun ${member.name}? Ia langsung keluar dari semua HP.`}
            confirm="Nonaktifkan"
            disabled={setActive.isPending}
            onConfirm={() => setActive.mutate({ id: member.id, isActive: false })}
          >
            Nonaktifkan akun
          </ConfirmButton>
        </>
      ) : (
        <Button
          size="md"
          variant="outline"
          disabled={setActive.isPending}
          onClick={() => setActive.mutate({ id: member.id, isActive: true })}
        >
          Aktifkan lagi
        </Button>
      )}
      <FormError
        message={errorMessage(
          change.error ?? setActive.error ?? resetTwoFactor.error ?? link.error,
        )}
      />
      {member.isActive && (
        <ActionBar>
          <p role="status" className="text-center text-[15px] empty:hidden">
            {change.isSuccess && "Sudah disimpan. Berlaku sekarang juga."}
          </p>
          <Button
            disabled={change.isPending || !isComplete(access)}
            onClick={() => change.mutate({ id: member.id, ...access })}
          >
            Simpan
          </Button>
        </ActionBar>
      )}
    </>
  );
}

export function EmployeeDetail({ id, ...clock }: { id: string } & Clock) {
  const { path } = useShop();
  const team = useTeam();
  const pending = team.data?.pending.find((person) => person.id === id);
  const member = team.data?.members.find((person) => person.id === id && !person.isSelf);
  const shops = team.data?.shops ?? [];
  if (pending) return <PendingPerson person={pending} shops={shops} clock={clock} />;
  if (member)
    return (
      <>
        <MemberDetail
          key={`${member.role}${member.isActive}`}
          member={member}
          shops={shops}
          clock={clock}
        />
        <StaleNotice query={team} />
      </>
    );
  return (
    <>
      <ScreenHeader title="Karyawan" back={path("/settings/employees")} />
      {team.data ? (
        <p>Karyawan ini tidak ada, atau pendaftarannya sudah ditangani.</p>
      ) : (
        <LoadState query={team} loading="Memuat karyawan..." />
      )}
    </>
  );
}
