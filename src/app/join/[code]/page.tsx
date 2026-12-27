import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackToLogin } from "@/features/auth/auth-footer";
import { JoinForm } from "@/features/auth/join-form";
import { News } from "@/features/auth/news";
import { getJoinPage } from "@/modules/identity";
import { ActionBar, Screen, ScreenHeader } from "@/shared/ui/screen";

export const metadata: Metadata = { robots: { index: false } };

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const page = await getJoinPage(code);
  if (!page) notFound();
  return (
    <Screen>
      <ScreenHeader title="Bergabung" back="/login" />
      {page.open ? (
        <JoinForm joinCode={code} businessName={page.businessName} />
      ) : (
        <>
          <News pose="sleepy" title="Pendaftaran sedang ditutup">
            Hubungi Pemilik {page.businessName} untuk membukanya lagi.
          </News>
          <ActionBar>
            <BackToLogin />
          </ActionBar>
        </>
      )}
    </Screen>
  );
}
