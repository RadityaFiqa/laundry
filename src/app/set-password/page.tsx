import type { Metadata } from "next";
import { SetPasswordForm } from "@/features/auth/set-password-form";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default function SetPasswordPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 p-4">
      <div className="text-center">
        <h1 className="font-bold text-2xl">Buat kata sandi</h1>
        <p className="text-text-muted">
          Kalimat pendek lebih mudah diingat dan lebih sulit ditebak.
        </p>
      </div>
      <SetPasswordForm />
    </main>
  );
}
