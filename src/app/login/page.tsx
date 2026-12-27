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
      <p className="text-center font-medium text-[13px] text-text-muted">
        Lupa kata sandi? Minta Pemilik mengatur ulang.
      </p>
    </Screen>
  );
}
