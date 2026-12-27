import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JoinForm } from "@/features/auth/join-form";
import { getJoinPage } from "@/modules/identity";

export const metadata: Metadata = { robots: { index: false } };

export default async function JoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const page = await getJoinPage(code);
  if (!page) notFound();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-4">
      <div className="text-center">
        <h1 className="font-bold text-2xl">Bergabung ke {page.businessName}</h1>
        <p className="text-text-muted">
          {page.open
            ? "Untuk karyawan. Pemilik akan memeriksa pendaftaran Anda."
            : "Pendaftaran sedang ditutup. Hubungi Pemilik."}
        </p>
      </div>
      {page.open && <JoinForm joinCode={code} />}
      <Link href="/login" className="text-center font-semibold text-[15px] text-primary">
        Kembali ke halaman masuk
      </Link>
    </main>
  );
}
