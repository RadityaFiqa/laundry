"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useTRPC } from "@/shared/api/trpc";
import { formatDateTime } from "@/shared/lib/format";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { ActionBar, Card } from "@/shared/ui/screen";
import { describeActivity, ROLE_LABEL } from "./labels";

export function EmployeeList() {
  const trpc = useTRPC();
  const employees = useQuery(trpc.employees.list.queryOptions());
  const recent = useQuery(trpc.employees.recentChanges.queryOptions());
  return (
    <>
      <StaleNotice query={{ isError: Boolean(employees.data) && employees.isError }} />
      {employees.data ? (
        <Card flush>
          <ul>
            {employees.data.map((employee) => (
              <li key={employee.id} className="border-border border-b last:border-b-0">
                <Link
                  href={`/settings/employees/${employee.id}`}
                  className="flex min-h-14 items-center justify-between gap-3 py-2"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold text-[15px]">
                      {employee.name}
                      {employee.isSelf && " (Anda)"}
                    </span>
                    <span className="block truncate font-medium text-[13px] text-text-muted">
                      {employee.email}
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-semibold text-[15px]">
                    {employee.isActive ? ROLE_LABEL[employee.role] : "Nonaktif"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <LoadState query={employees} loading="Memuat karyawan..." />
      )}
      <h2 className="font-semibold text-lg">Perubahan terakhir</h2>
      {recent.data ? (
        <Card flush>
          {recent.data.changes.length === 0 && <p className="py-3">Belum ada perubahan.</p>}
          <ul>
            {recent.data.changes.map((change) => (
              <li
                key={change.id}
                className="flex items-center justify-between gap-3 border-border border-b py-2.5 last:border-b-0"
              >
                <div>
                  <p className="font-semibold text-[15px]">{describeActivity(change)}</p>
                  {change.orderNumber && (
                    <p className="font-medium text-[13px] text-text-muted">
                      Nota {change.orderNumber}
                    </p>
                  )}
                </div>
                <p className="shrink-0 text-right font-medium text-[13px] text-text-muted">
                  {formatDateTime(change.occurredAt, recent.data.timeZone)}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <LoadState query={recent} loading="Memuat perubahan..." />
      )}
      <Notice>Setiap karyawan punya email, kata sandi, dan verifikasi 2 langkah sendiri.</Notice>
      <ActionBar>
        <ButtonLink href="/settings/employees/new">Tambah karyawan</ButtonLink>
      </ActionBar>
    </>
  );
}
