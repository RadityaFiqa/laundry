import type { Metadata } from "next";
import { SetPasswordForm } from "@/features/auth/set-password-form";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default function SetPasswordPage() {
  return (
    <Screen>
      <ScreenHeader title="Kata sandi baru" back="/login" />
      <SetPasswordForm />
    </Screen>
  );
}
