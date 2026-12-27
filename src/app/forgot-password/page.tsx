import { ForgotPasswordForm } from "@/features/auth/forgot-password-form";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default function ForgotPasswordPage() {
  return (
    <Screen>
      <ScreenHeader title="Lupa kata sandi" back="/login" />
      <ForgotPasswordForm />
    </Screen>
  );
}
