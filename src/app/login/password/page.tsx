import { ChangePasswordForm } from "@/features/auth/change-password-form";
import { requirePageStep } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageStep("password");
  return (
    <Screen>
      <ScreenHeader title="Ganti kata sandi" back="/login" />
      <ChangePasswordForm />
    </Screen>
  );
}
