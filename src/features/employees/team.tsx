"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { employeeRoleSchema, type Team as TeamData } from "@/modules/identity/contract";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/field";
import { onSubmit } from "@/shared/ui/on-submit";
import { ROLE_LABEL } from "./labels";

/** Reloads the list, also after a refusal: another owner may have acted first. */
function useRefresh() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return { onSettled: () => queryClient.invalidateQueries({ queryKey: trpc.employees.pathKey() }) };
}

export function Team() {
  const trpc = useTRPC();
  const team = useQuery(trpc.employees.team.queryOptions());
  const toggle = useMutation(trpc.employees.setRegistrationOpen.mutationOptions(useRefresh()));

  if (!team.data)
    return team.isError ? (
      <p role="alert">{errorMessage(team.error)}</p>
    ) : (
      <p className="text-text-muted">Memuat karyawan...</p>
    );
  const { pending, members, shops, joinLink, registrationOpen } = team.data;
  return (
    <>
      {pending.map((person) => (
        <PendingCard key={person.id} person={person} shops={shops} />
      ))}
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface px-3.5">
        {members.map((member) => (
          <MemberRow key={member.id} member={member} shops={shops} />
        ))}
      </ul>
      <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3.5">
        <label className="flex cursor-pointer items-center justify-between gap-3 font-semibold">
          Terima pendaftaran karyawan
          <input
            type="checkbox"
            className="size-7 accent-primary"
            checked={toggle.isPending ? toggle.variables.open : registrationOpen}
            onChange={(event) => toggle.mutate({ open: event.target.checked })}
          />
        </label>
        {registrationOpen && <CopyLink link={joinLink} label="Salin tautan daftar" />}
        <FormError message={errorMessage(toggle.error)} />
      </section>
    </>
  );
}

function CopyLink({ link, label }: { link: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <p className="break-all text-[13px] text-text-muted">{link}</p>
      <Button
        size="md"
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(link);
          setCopied(true);
        }}
      >
        {copied ? "Tersalin" : label}
      </Button>
    </>
  );
}

type Shops = TeamData["shops"];

function PendingCard({ person, shops }: { person: TeamData["pending"][number]; shops: Shops }) {
  const trpc = useTRPC();
  const refresh = useRefresh();
  const [role, setRole] = useState<TeamData["members"][number]["role"]>("operator");
  const approve = useMutation(trpc.employees.approve.mutationOptions(refresh));
  const reject = useMutation(trpc.employees.reject.mutationOptions(refresh));
  const busy = approve.isPending || reject.isPending;
  return (
    <form
      className="flex flex-col gap-3 rounded-lg bg-highlight p-3.5"
      onSubmit={onSubmit((data) =>
        approve.mutate({ id: person.id, role, shopIds: data.getAll("shop").map(String) }),
      )}
    >
      <div>
        <h2 className="font-bold">{person.name} ingin bergabung</h2>
        <p className="text-[15px]">{person.email}</p>
      </div>
      <label className="flex items-center justify-between gap-3 font-semibold text-[15px]">
        Peran
        <select
          value={role}
          onChange={(event) => setRole(employeeRoleSchema.parse(event.target.value))}
          className="h-12 rounded-md border border-border-control bg-surface px-3 font-normal"
        >
          {employeeRoleSchema.options.toReversed().map((option) => (
            <option key={option} value={option}>
              {ROLE_LABEL[option]}
            </option>
          ))}
        </select>
      </label>
      {role === "owner" ? (
        <p className="text-[15px]">Pemilik bisa membuka semua cabang.</p>
      ) : (
        <fieldset className="flex flex-col">
          <legend className="font-semibold text-[15px]">Cabang</legend>
          {shops.map((shop) => (
            <label key={shop.id} className="flex h-12 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                name="shop"
                value={shop.id}
                defaultChecked={shops.length === 1}
                className="size-6 accent-primary"
              />
              {shop.name}
            </label>
          ))}
        </fieldset>
      )}
      <FormError message={errorMessage(approve.error ?? reject.error)} />
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="md"
          variant="outline"
          disabled={busy}
          onClick={() => reject.mutate({ id: person.id })}
        >
          Tolak
        </Button>
        <Button type="submit" size="md" disabled={busy}>
          Setujui
        </Button>
      </div>
    </form>
  );
}

function MemberRow({ member, shops }: { member: TeamData["members"][number]; shops: Shops }) {
  const trpc = useTRPC();
  const link = useMutation(trpc.employees.createPasswordLink.mutationOptions());
  const places =
    member.role === "owner"
      ? "Semua cabang"
      : shops
          .filter((shop) => member.shopIds.includes(shop.id))
          .map((shop) => shop.name)
          .join(", ");
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-[15px]">{member.name}</p>
          <p className="text-[13px] text-text-muted">{member.email}</p>
          <p className="text-[13px] text-text-muted">{places}</p>
        </div>
        <p className="font-semibold text-[15px]">
          {member.isActive ? ROLE_LABEL[member.role] : "Nonaktif"}
        </p>
      </div>
      {member.isActive && !link.data && (
        <Button
          size="md"
          variant="secondary"
          disabled={link.isPending}
          onClick={() => link.mutate({ id: member.id })}
        >
          Buat tautan kata sandi baru
        </Button>
      )}
      {link.data && (
        <>
          <p className="text-[13px]">
            Berlaku 30 menit dan sekali pakai. Kirim langsung kepada {member.name}.
          </p>
          <CopyLink link={link.data.link} label="Salin tautan" />
        </>
      )}
      <FormError message={errorMessage(link.error)} />
    </li>
  );
}
