import Link from "next/link";
import { ButtonLink } from "@/shared/ui/button";

export const SignInHint = () => (
  <p className="text-center text-[15px] text-text-muted">
    Sudah punya akun?{" "}
    <Link
      href="/login"
      className="inline-flex min-h-12 items-center font-semibold text-primary-pressed"
    >
      Masuk
    </Link>
  </p>
);

export const BackToLogin = () => (
  <ButtonLink variant="secondary" href="/login">
    Kembali ke halaman masuk
  </ButtonLink>
);
