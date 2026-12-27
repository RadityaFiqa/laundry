import { VerifyForm } from "@/features/auth/verify-form";
import { requirePageStep } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageStep("verify");
  return (
    <Screen>
      <ScreenHeader title="Verifikasi 2 langkah" back="/login" />
      <VerifyForm />
    </Screen>
  );
}
