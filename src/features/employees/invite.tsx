"use client";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@/shared/api/errors";
import { useTRPC } from "@/shared/api/trpc";
import { ToggleCard } from "@/shared/ui/choices";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { LoadState, Notice, StaleNotice } from "@/shared/ui/feedback";
import { FormError } from "@/shared/ui/field";
import { ShareLink } from "@/shared/ui/share-link";
import { useTeam, useTeamRefresh } from "./use-team";

export function Invite() {
  const trpc = useTRPC();
  const team = useTeam();
  const refresh = useTeamRefresh();
  const toggle = useMutation(
    trpc.employees.setRegistrationOpen.mutationOptions({ onSettled: refresh }),
  );
  const replace = useMutation(
    trpc.employees.replaceJoinLink.mutationOptions({ onSettled: refresh }),
  );
  if (!team.data) return <LoadState query={team} loading="Memuat tautan..." />;
  const { businessName, joinLink, registrationOpen } = team.data;
  return (
    <>
      <StaleNotice query={team} />
      <p className="text-[15px]">
        Bagikan tautan ini kepada karyawan. Mereka mengisi nama, email, dan kata sandi, lalu Anda
        menyetujuinya di halaman Karyawan.
      </p>
      <ToggleCard
        title="Terima pendaftaran karyawan"
        detail={registrationOpen ? "Tautan bisa dipakai" : "Tautan sedang ditutup"}
        checked={toggle.isPending ? toggle.variables.open : registrationOpen}
        onChange={(open) => toggle.mutate({ open })}
      />
      {registrationOpen && (
        <>
          <ShareLink link={joinLink} text={`Daftar sebagai karyawan ${businessName}`} />
          <ConfirmButton
            question="Ganti tautannya? Tautan lama langsung tidak berlaku. Yang sudah mendaftar tetap ada di daftar."
            confirm="Ganti tautan"
            disabled={replace.isPending}
            onConfirm={() => replace.mutate()}
          >
            Ganti tautan
          </ConfirmButton>
        </>
      )}
      <FormError message={errorMessage(toggle.error ?? replace.error)} />
      <Notice>Tutup pendaftaran bila tidak ada karyawan baru yang ditunggu.</Notice>
    </>
  );
}
