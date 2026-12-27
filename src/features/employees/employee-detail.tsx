"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { EmployeeItem, EmployeeRole } from "@/modules/identity/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { LoadState, Notice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ActionBar, Card } from "@/shared/ui/screen";
import { StatusChip } from "@/shared/ui/status-chip";
import { RolePicker } from "./role-picker";
import { TemporaryPassword } from "./temporary-password";

function EmployeeActions({ employee }: { employee: EmployeeItem }) {
  const { id, name, isActive } = employee;
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: trpc.employees.pathKey() });
  const changeRole = useMutation(trpc.employees.changeRole.mutationOptions({ onSuccess }));
  const setActive = useMutation(trpc.employees.setActive.mutationOptions({ onSuccess }));
  const resetPassword = useMutation(
    trpc.employees.resetPassword.mutationOptions({ onSuccess, gcTime: 0 }),
  );
  const resetTwoFactor = useMutation(trpc.employees.resetTwoFactor.mutationOptions({ onSuccess }));
  const all = [changeRole, setActive, resetPassword, resetTwoFactor];
  const busy = all.some((mutation) => mutation.isPending);
  const latest = all.reduce((a, b) => (b.submittedAt > a.submittedAt ? b : a));

  return (
    <form
      className="flex flex-1 flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const role = new FormData(event.currentTarget).get("role") as EmployeeRole;
        changeRole.mutate({ id, role });
      }}
    >
      <RolePicker defaultValue={employee.role} />
      {resetPassword.data && (
        <TemporaryPassword name={name} password={resetPassword.data.temporaryPassword} />
      )}
      <ConfirmButton
        disabled={busy}
        question={`${name} langsung keluar dari semua HP dan harus memakai kata sandi sementara.`}
        confirm="Atur ulang"
        onConfirm={() => resetPassword.mutate({ id })}
      >
        Atur ulang kata sandi
      </ConfirmButton>
      {employee.twoFactorEnabled && (
        <ConfirmButton
          disabled={busy}
          question={`${name} langsung keluar dan harus memasang Google Authenticator lagi. Kode cadangan lama tidak berlaku.`}
          confirm="Atur ulang"
          onConfirm={() => resetTwoFactor.mutate({ id })}
        >
          Atur ulang verifikasi 2 langkah
        </ConfirmButton>
      )}
      {isActive ? (
        <ConfirmButton
          danger
          disabled={busy}
          question={`${name} langsung keluar dan tidak bisa masuk lagi. Catatan kerjanya tetap ada.`}
          confirm="Nonaktifkan"
          onConfirm={() => setActive.mutate({ id, isActive: false })}
        >
          Nonaktifkan akun
        </ConfirmButton>
      ) : (
        <Button
          size="md"
          variant="outline"
          disabled={busy}
          onClick={() => setActive.mutate({ id, isActive: true })}
        >
          Aktifkan akun lagi
        </Button>
      )}
      <p role="status" className="text-[15px] empty:hidden">
        {latest.isSuccess && "Perubahan tersimpan."}
      </p>
      <FormError message={errorMessage(latest.error)} />
      <ActionBar>
        <Button type="submit" disabled={busy}>
          Simpan peran
        </Button>
      </ActionBar>
    </form>
  );
}

export function EmployeeDetail({ id }: { id: string }) {
  const trpc = useTRPC();
  const employees = useQuery(trpc.employees.list.queryOptions());
  if (!employees.data) return <LoadState query={employees} loading="Memuat karyawan..." />;
  const employee = employees.data.find((item) => item.id === id);
  if (!employee) return <p>Karyawan ini tidak ditemukan.</p>;
  return (
    <>
      <Card>
        <h2 className="font-bold text-lg">{employee.name}</h2>
        <p className="break-all text-text-muted">{employee.email}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <StatusChip tone={employee.isActive ? "completed" : "received"}>
            {employee.isActive ? "Aktif" : "Nonaktif"}
          </StatusChip>
          <StatusChip tone={employee.twoFactorEnabled ? "completed" : "received"}>
            {employee.twoFactorEnabled ? "Verifikasi 2 langkah aktif" : "Verifikasi belum dipasang"}
          </StatusChip>
        </div>
      </Card>
      {employee.isSelf ? (
        <Notice>Akun Anda sendiri hanya bisa diubah Pemilik lain.</Notice>
      ) : (
        <EmployeeActions key={employee.role} employee={employee} />
      )}
    </>
  );
}
