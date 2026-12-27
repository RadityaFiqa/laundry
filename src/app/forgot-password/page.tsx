import Link from "next/link";
import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-4">
      <div className="text-center">
        <h1 className="font-bold text-2xl">Lupa kata sandi?</h1>
        <p className="text-text-muted">
          Kami kirim tautan ke email Anda. Tidak bisa membuka email? Minta tautannya kepada Pemilik.
        </p>
      </div>
      <ForgotPasswordForm />
      <Link href="/login" className="text-center font-semibold text-[15px] text-primary">
        Kembali ke halaman masuk
      </Link>
    </main>
  );
}
