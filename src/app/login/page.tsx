import Link from "next/link";
import { LoginForm } from "@/features/auth/login-form";
import { Mascot } from "@/shared/ui/mascot";
import { Screen } from "@/shared/ui/screen";

export default function LoginPage() {
  return (
    <Screen className="pt-12">
      <div className="text-center">
        <h1 className="font-bold text-[40px] leading-[48px] tracking-tight">LaundryKu</h1>
        <p className="mt-4 text-text-muted">Nota cepat, cucian jelas.</p>
      </div>
      <div>
        <Mascot pose="peeking" className="relative z-10 -mb-3 w-52" />
        <LoginForm />
      </div>
      <Link
        href="/forgot-password"
        className="mx-auto flex min-h-12 items-center font-semibold text-[15px] text-primary-pressed"
      >
        Lupa kata sandi?
      </Link>
      <p className="mt-auto text-center text-[15px] text-text-muted">
        Punya laundry?{" "}
        <Link
          href="/register"
          className="inline-flex min-h-12 items-center font-semibold text-primary-pressed"
        >
          Daftarkan di sini
        </Link>
      </p>
    </Screen>
  );
}
