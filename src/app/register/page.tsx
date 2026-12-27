import Link from "next/link";
import { RegisterBusinessForm } from "@/features/auth/register-business-form";

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-4">
      <div className="text-center">
        <h1 className="font-bold text-2xl">Daftarkan laundry Anda</h1>
        <p className="text-text-muted">
          Anda menjadi Pemilik. Karyawan bergabung lewat tautan yang Anda bagikan.
        </p>
      </div>
      <RegisterBusinessForm />
      <Link href="/login" className="text-center font-semibold text-[15px] text-primary">
        Kembali ke halaman masuk
      </Link>
    </main>
  );
}
