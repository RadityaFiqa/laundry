import { TwoFactorSetup } from "@/features/auth/two-factor-setup";
import { requirePageStep } from "@/server/http/session";
import { Screen, ScreenHeader } from "@/shared/ui/screen";

export default async function Page() {
  await requirePageStep("setup");
  return (
    <Screen>
      <ScreenHeader title="Verifikasi 2 langkah" back="/login" />
      <TwoFactorSetup />
    </Screen>
  );
}
