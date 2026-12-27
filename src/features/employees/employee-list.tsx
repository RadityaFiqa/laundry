"use client";
import { useQuery } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import type { Team } from "@/modules/identity/contract";
import { useTRPC } from "@/shared/api/trpc";
import { formatRelative } from "@/shared/lib/format";
import { useShop } from "@/shared/lib/use-shop";
import { ButtonLink } from "@/shared/ui/button";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { LinkRow } from "@/shared/ui/link-row";
import { ActionBar, Card } from "@/shared/ui/screen";
import { describeActivity, ROLE_LABEL } from "./labels";
import { useTeam } from "./use-team";

const placesOf = (member: Team["members"][number], shops: Team["shops"]) =>
  member.role === "owner"
    ? "Semua cabang"
    : shops
        .filter((shop) => member.shopIds.includes(shop.id))
        .map((shop) => shop.name)
        .join(", ") || "Belum punya cabang";

function RecentChanges({ timeZone, now }: { timeZone: string; now: number }) {
  const trpc = useTRPC();
  const recent = useQuery(trpc.employees.recentChanges.queryOptions());
  if (!recent.data) return <LoadState query={recent} loading="Memuat perubahan..." />;
  return (
    <>
      <StaleNotice query={recent} />
      <Card flush>
        <ul>
          {recent.data.length === 0 && (
            <li className="py-3 text-[15px] text-text-muted">Belum ada perubahan.</li>
          )}
          {recent.data.map((item) => (
            <li
              key={item.id}
              className="flex min-h-[58px] items-center justify-between gap-3 border-border border-b py-2 last:border-b-0"
            >
              <span className="min-w-0">
                <span className="block font-semibold text-[15px]">{describeActivity(item)}</span>
                <span className="block font-medium text-[13px] text-text-muted">
                  {[item.orderNumber && `Nota ${item.orderNumber}`, item.shopName]
                    .filter(Boolean)
                    .join(", ") || "Seluruh laundry"}
                </span>
              </span>
              <span className="shrink-0 text-right font-semibold text-[13px] tabular-nums">
                {formatRelative(item.occurredAt, timeZone, now).replace("Hari ini, ", "")}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

export function EmployeeList({ timeZone, renderedAt }: { timeZone: string; renderedAt: number }) {
  const { path } = useShop();
  const team = useTeam();
  if (!team.data) return <LoadState query={team} loading="Memuat karyawan..." />;
  const { pending, members, shops } = team.data;
  return (
    <>
      <StaleNotice query={team} />
      {pending.length > 0 && (
        <section>
          <h2 className="mb-2 font-semibold text-lg">Menunggu persetujuan</h2>
          <Card flush className="border-primary">
            <ul>
              {pending.map((person) => (
                <LinkRow
                  key={person.id}
                  href={path(`/settings/employees/${person.id}`)}
                  title={person.name}
                  detail={person.email}
                >
                  <span className="shrink-0 font-semibold text-[15px] text-primary-pressed">
                    Periksa
                  </span>
                </LinkRow>
              ))}
            </ul>
          </Card>
        </section>
      )}
      <Card flush>
        <ul>
          {members.map((member) => (
            <LinkRow
              key={member.id}
              href={path(member.isSelf ? "/settings/security" : `/settings/employees/${member.id}`)}
              title={member.isSelf ? `${member.name} (Anda)` : member.name}
              detail={
                <>
                  {member.email}
                  <br />
                  {placesOf(member, shops)}
                </>
              }
            >
              <span className="shrink-0 font-semibold text-[15px]">
                {member.isActive ? ROLE_LABEL[member.role] : "Nonaktif"}
              </span>
            </LinkRow>
          ))}
        </ul>
      </Card>
      <h2 className="font-semibold text-lg">Perubahan terakhir</h2>
      <RecentChanges timeZone={timeZone} now={renderedAt} />
      <Notice>Setiap karyawan mendaftar sendiri dengan email dan kata sandinya.</Notice>
      <ActionBar>
        <ButtonLink href={path("/settings/employees/invite")}>
          <UserPlus aria-hidden size={22} />
          Tambah karyawan
        </ButtonLink>
      </ActionBar>
    </>
  );
}
